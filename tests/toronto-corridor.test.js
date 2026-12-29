import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround,setActiveGround} from '../src/toronto-ground.js';
import {buildCorridorSector,corridorWorld} from '../src/toronto-corridor.js';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {ttcRoute} from '../src/ttc-network.js';

// docs/specs/0019: the V4 corridor sectors, Dundas West to Union Station.
// The builders paint textures on canvases; a do-nothing 2D context stands in for them here.
if(typeof globalThis.document==='undefined'){
  const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:10}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}});
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx,style:{}})};
}
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
let cached=null;
async function load(){
  if(cached)return cached;
  const data=await read('public/data/toronto-city.osm.json');
  const world=prepareTorontoCity(data);
  const ground=torontoGround(await read('public/data/toronto-terrain.json'),world.city.terrainBox);
  setActiveGround(ground);
  cached={data,world,ground};
  return cached;
}
const sectorFile=async(world,id)=>read('public/'+world.city.sectors.find(s=>s.id===id).context);

test('the station registry: 13 V4 stations in line order, then the V11 Midtown stations, each arriving outside its main entrance',async()=>{
  const {data}=await load();
  const ids=data.corridorStations.map(s=>s.id);
  assert.deepEqual(ids,['lansdowne-station','dufferin-station','ossington-station','christie-station','bathurst-station','spadina-station',
    'st-george-station','museum-station','queens-park-station','st-patrick-station','osgoode-station','st-andrew-station','union-station',
    'eglinton-station','st-clair-west-station', // spec 0077
    'sheppard-yonge-station','north-york-centre-station', // spec 0109
    'king-station','queen-station','dundas-station','college-station','wellesley-station','bloor-yonge-station','rosedale-station','bay-station','sherbourne-station','castle-frank-station', // Spec 0119
    'broadview-station']); // spec 0114
  for(const s of data.corridorStations){
    const main=s.entrances.find(e=>e.main);assert.ok(main,s.id);
    const d=Math.hypot(s.destination[0]-main.position[0],s.destination[1]-main.position[1]);
    assert.ok(Math.abs(d-2.4)<.05,s.id+' arrival 2.4 m out');
    assert.equal(data.sectors.find(x=>x.id===`toronto:${Math.floor(s.destination[0]/200)}:${Math.floor(s.destination[1]/200)}`)?.status,'playable',s.id);
  }
  // Union's portal is a TTC subway stair on Front St, east of the terminal's west wing.
  const union=data.corridorStations.find(s=>s.id==='union-station');
  assert.equal(union.main,3694497652);
});

test('St George is the only Line 2 → Line 1 transfer between Dufferin and Union',()=>{
  const route=ttcRoute('dufferin-station','union-station');
  assert.deepEqual(route.map(l=>[l.line,l.from,l.to]),[[2,'dufferin-station','st-george-station'],[1,'st-george-station','union-station']]);
});

test('a corridor sector builds streets, buildings and solid obstacles, and gives them back',async()=>{
  const {world}=await load();
  for(const id of ['toronto:26:-9','toronto:34:3']){
    const data=await sectorFile(world,id);
    assert.equal(data.playable,true,id);
    const built=buildCorridorSector(world,data,'high',{stations:world.city.corridorStations,unionBuilding:world.city.corridor.unionBuilding});
    assert.ok(built.stats.buildings+built.stats.houses>3,id+' buildings');
    assert.ok(built.stats.kerbRuns>0,id+' kerbs');
    const grid=createObstacleGrid();
    for(const o of built.obstacles)grid.add(o);
    const ids=new Set(built.obstacles.map(o=>o.id));
    assert.equal(ids.size,built.obstacles.length,id+' unique obstacle ids');
    // Every building outline is solid inside (sampled on a 2 m grid).
    const inside=([x,z],r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
    let checked=0;
    // Spec 0083 (revisão 4): a street-facing facade may stand back from its OSM line (the setback lawn): the outline
    // drawn and solid is the moved one.
    const outline=new Map(corridorWorld(world,data).features.filter(f=>f.kind==='building').map(f=>[f.osmId,f.points]));
    for(const source of data.buildings.slice(0,40)){
      const b={...source,points:outline.get(source.osmId)??source.points};
      if(b.tags?.building==='roof')continue; // spec 0073: a canopy is walked under (its posts are solid)
      if(Number(b.tags?.['building:min_level'])>0||Number(b.tags?.min_height)>0)continue; // spec 0043: elevated (a skywalk): she walks under it
      const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]);
      let probe=null;
      for(let x=Math.min(...xs)+1;x<Math.max(...xs)&&!probe;x+=2)for(let z=Math.min(...zs)+1;z<Math.max(...zs)&&!probe;z+=2)if(inside([x,z],b.points))probe=[x,z];
      if(!probe)continue;
      assert.ok(grid.query(probe[0],probe[1],.3),id+' building solid '+b.osmId);checked++;
    }
    assert.ok(checked>3,id+' buildings checked');
    for(const o of built.obstacles)grid.remove(o.id);
    built.dispose();
  }
});

test('Union Station is built from its OSM outline and colonnade parts',async()=>{
  const {world}=await load();
  const data=await sectorFile(world,'toronto:34:4');
  const built=buildCorridorSector(world,data,'high',{stations:world.city.corridorStations,unionBuilding:world.city.corridor.unionBuilding});
  const union=built.root.getObjectByName('toronto:union-station');
  assert.ok(union,'landmark built');
  assert.ok(built.cameraObstacles.some(o=>o.id===14744491));
  built.dispose();
});

test('metro: every built station by default, only those reached on foot with the flag off; the portal is in front of the entrance',async()=>{
  const {metroRegistry,metroDestinations,metroPortalAt,portalAura,routeText}=await import('../src/metro.js');
  const {world}=await load();
  const stations=metroRegistry(world.city);
  assert.equal(stations.length,31); // Spec 0119: + the ten stations east of University Ave; spec 0077: + Eglinton and St Clair West; spec 0109: + Sheppard–Yonge and North York Centre; spec 0114: + Broadview
  assert.ok(stations.every(s=>s.ready),'every station of this world is built');
  const reached=new Set(['st-george-station','union-station']);
  const gated=metroDestinations(stations,'st-george-station',id=>reached.has(id),{requireDiscovery:true});
  // Spec 0077: the Midtown stations cannot be walked to, so the flag never hides them.
  assert.deepEqual(gated.filter(s=>s.available).map(s=>s.id),['union-station','eglinton-station','st-clair-west-station','sheppard-yonge-station','north-york-centre-station','broadview-station']);
  const open=metroDestinations(stations,'st-george-station',id=>reached.has(id));
  assert.equal(open.filter(s=>s.available).length,30,'all but the current one');
  assert.equal(routeText('dufferin-station','union-station'),'Line 2 to St George · Line 1 to Union');
  const union=stations.find(s=>s.id==='union-station');
  assert.equal(metroPortalAt(stations,portalAura(union).center)?.id,'union-station');
  assert.equal(metroPortalAt(stations,union.destination),null,'the arrival point is outside the aura');
});

test('settings: flags default, survive a reload and ignore bad values',async()=>{
  const {createSettings,SETTINGS_KEY}=await import('../src/settings.js');
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const a=createSettings(storage);
  assert.equal(a.get('metroAllStations'),undefined);
  assert.equal(a.set('metroAllStations',false),false);
  assert.ok(a.set('sounds',false));
  assert.equal(a.set('sounds','yes'),false);
  assert.equal(createSettings(storage).get('sounds'),false);
  store.set(SETTINGS_KEY,'{broken');
  assert.equal(createSettings(storage).get('sounds'),true);
});

test('metro arrivals require an active sector, finite floor, walking room and camera clearance',async()=>{
  const {findMetroExit}=await import('../src/metro.js');
  const station={entrance:[0,0],destination:[0,4]};
  const checks={sectorReady:()=>true,canWalk:()=>true,height:()=>2,visible:()=>true};
  assert.deepEqual(findMetroExit(station,checks),[0,2,4]);
  for(const [key,value] of Object.entries({sectorReady:false,canWalk:false,height:NaN,visible:false}))
    assert.equal(findMetroExit(station,{...checks,[key]:()=>value}),null,key);
  const fallback=findMetroExit(station,{...checks,canWalk:(x,z,r)=>r>=1&&x>=1});
  assert.ok(fallback&&fallback[0]>=1);
});
