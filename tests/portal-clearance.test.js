import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround,setActiveGround} from '../src/toronto-ground.js';
import {buildCorridorSector} from '../src/toronto-corridor.js';
import {metroRegistry,portalSites} from '../src/metro.js';
import {portalZones,zoneHit} from '../src/portal-zones.js';

// Spec 0115: nothing solid may stand in the clear ground in front of a subway portal (a bus shelter hid the Christie door).
// The builders paint textures on canvases; a do-nothing 2D context stands in for them here.
if(typeof globalThis.document==='undefined'){
  const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:10}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}});
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx,style:{}})};
}
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));

test('every subway portal has clear ground in front of it: no shelter, bin, bench, post box, rack, lamp, pole or tree',async()=>{
  const data=await read('public/data/toronto-city.osm.json');
  const world=prepareTorontoCity(data);
  setActiveGround(torontoGround(await read('public/data/toronto-terrain.json'),world.city.terrainBox));
  const stations=metroRegistry(world.city).filter(s=>s.ready);
  const zones=portalZones(stations);
  assert.ok(zones.length>=20,'zones for every ready station');
  const sectors=new Map();
  for(const zone of zones){
    const id=`toronto:${Math.floor(zone.center[0]/200)}:${Math.floor(zone.center[1]/200)}`;
    if(!sectors.has(id))sectors.set(id,[]);sectors.get(id).push(zone);
  }
  const problems=[];
  for(const [id,here] of sectors){
    const file=world.city.sectors.find(s=>s.id===id)?.context;if(!file)continue;
    const built=buildCorridorSector(world,await read('public/'+file),'low',{stations:world.city.corridorStations,unionBuilding:world.city.corridor.unionBuilding});
    for(const o of built.obstacles){
      if(String(o.id).includes('ttc-entrance')||o.kind==='building')continue; // the station's own door and walls
      const r=o.radius??Math.max(o.halfX??0,o.halfZ??0);
      const hit=zoneHit(here,[o.x,o.z],r);
      if(hit)problems.push(`${hit.id}: ${o.id} (${o.kind}) at ${o.x.toFixed(1)},${o.z.toFixed(1)}`);
    }
    built.dispose?.();
  }
  assert.deepEqual(problems,[]);
});

test('the clear ground sits in front of the aura and is wider than the doorway',()=>{
  const station={id:'x',name:'X',ready:true,entrance:[0,0],destination:[0,2.4],heading:0};
  const [zone]=portalZones([station]);
  assert.ok(zone.halfAlong>=1.3+.7);
  assert.ok(zoneHit([zone],[0,1.1]),'the aura itself');
  assert.ok(zoneHit([zone],[0,4.0]),'the approach, 3 m out');
  assert.equal(zoneHit([zone],[0,9]),null);
  assert.equal(zoneHit([zone],[6,1.1]),null);
  assert.equal(portalSites(station).length,1);
});

test('a post on the clear ground slides sideways to just outside it, on the same side',async()=>{
  const {slideOut}=await import('../src/portal-zones.js');
  const [zone]=portalZones([{id:'x',name:'X',ready:true,entrance:[0,0],destination:[0,2.4],heading:0}]);
  const left=slideOut([zone],{x:-1.0,z:1.5}),right=slideOut([zone],{x:1.2,z:1.5});
  assert.equal(zoneHit([zone],[left.x,left.z],.3),null);assert.equal(zoneHit([zone],[right.x,right.z],.3),null);
  assert.ok(Math.sign(left.x)!==Math.sign(right.x),'each stays on its own side');
  assert.deepEqual(slideOut([zone],{x:9,z:9}),{x:9,z:9});
});

test('the same for the stations of the original scene (Keele and Dundas West have no sector file)',async()=>{
  const {corridorPolyline}=await import('../src/toronto-city.js');
  const {streetPlan,streetObstacles}=await import('../src/city-streets.js');
  const {furniturePlan,furnitureObstacles}=await import('../src/toronto-street-art.js');
  const world=prepareTorontoCity(await read('public/data/toronto-city.osm.json'));
  const zones=portalZones(metroRegistry(world.city).filter(s=>s.ready)).filter(z=>['keele-station','dundas-west-station'].includes(z.id));
  assert.equal(zones.length,2);
  const plan=streetPlan(world,world.city.area);
  const canopies=world.features.filter(f=>f.kind==='canopy'&&f.visual!=='ttc-station').map(f=>f.points);
  const furnishing={...furniturePlan(world,plan,canopies,corridorPolyline(world),portalZones(metroRegistry(world.city))),lamps:plan.lamps,docks:plan.docks};
  const problems=[...furnitureObstacles(furnishing)].filter(o=>zoneHit(zones,[o.x,o.z],o.radius??Math.max(o.halfX??0,o.halfZ??0))).map(o=>o.id);
  assert.deepEqual(problems,[]);
});
