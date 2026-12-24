import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {latLonToLocal} from '../src/geo.js';
import {expandTerrain,torontoGround} from '../src/toronto-ground.js';
import {ttcRoute,TTC_LINES} from '../src/ttc-network.js';
import {metroRegistry,metroDestinations,metroPortalAt,portalAura,REMOTE_STATIONS} from '../src/metro.js';
import {prepareTorontoCity} from '../src/toronto-city.js';

// Spec 0077 (V11): Midtown, Eglinton and St Clair West, on the same world and grid as the rest of Toronto.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const ORIGIN={lat:43.65235,lon:-79.465};
const local=(lat,lon)=>latLonToLocal(lat,lon,ORIGIN);
// Verified on OSM / Nominatim (2026-12-19), see the spec's table.
const TARGETS={
  'eglinton-station':{'The Parker':[43.7102676,-79.3940741],'122 Broadway Ave':[43.710991,-79.3923178],'124 Eglinton Ave W':[43.7061789,-79.4024378]},
  'st-clair-west-station':{'6 Parkwood Ave':[43.6852409,-79.40985]},
};
let cached=null;
async function load(){
  if(cached)return cached;
  const data=await read('public/data/toronto-city.osm.json'),terrain=await read('public/data/toronto-terrain.json');
  cached={data,terrain,world:prepareTorontoCity(data)};
  return cached;
}
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;

test('Midtown stations are on the real Line 1 and reached from the old network',async()=>{
  assert.equal(TTC_LINES[1].stations[0],'st-clair-west-station');
  assert.equal(TTC_LINES[1].stations.at(-1),'north-york-centre-station');
  assert.deepEqual(ttcRoute('union-station','eglinton-station').map(l=>[l.line,l.from,l.to]),[[1,'union-station','eglinton-station']]);
  assert.deepEqual(ttcRoute('high-park-station','st-clair-west-station').map(l=>[l.line,l.from,l.to]),
    [[2,'high-park-station','st-george-station'],[1,'st-george-station','st-clair-west-station']]);
  assert.deepEqual(ttcRoute('st-george-station','eglinton-station').map(l=>l.to),['bloor-yonge-station','eglinton-station']);
  // The approved transfer between Dufferin and Union is still St George.
  assert.deepEqual(ttcRoute('dufferin-station','union-station').map(l=>l.to),['st-george-station','union-station']);
  const {world}=await load();
  const stations=metroRegistry(world.city);
  for(const id of REMOTE_STATIONS){
    const s=stations.find(x=>x.id===id);assert.ok(s?.ready,id+' is a built destination');
  }
  // Stations on the line but not built stay out of the list (disabled on the map).
  assert.ok(!stations.some(s=>s.id==='davisville-station'||s.id==='dupont-station'));
  const list=metroDestinations(stations,'union-station',()=>false,{requireDiscovery:true});
  assert.ok(list.find(s=>s.id==='eglinton-station').available,'never hidden by the on-foot setting');
});

test('the terrain grows north on the same grid; Midtown stands on the real ground',async()=>{
  const {data,terrain}=await load();
  const full=expandTerrain(terrain);
  assert.equal(full.heightsCm.length,full.width*full.height);
  assert.equal(full.width,1411);
  assert.ok(terrain.northRows.rows>500);
  assert.deepEqual(data.terrainBox.bboxWgs84,terrain.bboxWgs84);
  const ground=torontoGround(terrain,data.terrainBox);
  const egl=data.corridorStations.find(s=>s.id==='eglinton-station');
  const scw=data.corridorStations.find(s=>s.id==='st-clair-west-station');
  // Yonge & Eglinton is ~160 m above sea level, St Clair West ~150 m; the zero is High Park's gate (~111 m).
  assert.ok(Math.abs(ground.at(...egl.destination)-(160-111))<8,'Eglinton height');
  assert.ok(Math.abs(ground.at(...scw.destination)-(150-111))<10,'St Clair West height');
  // The old grid did not move: the V10 cells are still the file's heightsCm, after the new rows.
  assert.deepEqual(full.heightsCm.slice(-terrain.heightsCm.length,-terrain.heightsCm.length+50),terrain.heightsCm.slice(0,50));
});

test('each station arrives in a playable sector and reaches its landmark areas by mapped streets and walks',async()=>{
  const {data}=await load();
  const playable=new Set(data.sectors.filter(s=>s.status==='playable').map(s=>s.id));
  const key=([x,z])=>`${Math.round(x*10)}:${Math.round(z*10)}`;
  // The walking network: car roads (drawn with their sidewalks) and walks of the playable sectors, joined at shared nodes.
  const nodes=new Map(),edges=new Map();
  const add=p=>{const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,new Set());}return k;};
  for(const id of playable){
    const sector=data.sectors.find(s=>s.id===id);if(!sector.context)continue;
    const body=await read('public/'+sector.context);
    for(const way of [...body.roads??[],...body.walks??[]]){
      if(way.highway==='motorway'||way.access==='private')continue;
      for(let i=1;i<way.points.length;i++){const a=add(way.points[i-1]),b=add(way.points[i]);edges.get(a).add(b);edges.get(b).add(a);}
    }
  }
  const nearest=p=>{let best=null,d=Infinity;for(const [k,q] of nodes){const e=Math.hypot(q[0]-p[0],q[1]-p[1]);if(e<d){d=e;best=k;}}return [best,d];};
  for(const [id,targets] of Object.entries(TARGETS)){
    const station=data.corridorStations.find(s=>s.id===id);
    assert.ok(playable.has(sectorOf(station.destination)),id+' arrival is playable');
    const [start,d0]=nearest(station.destination);assert.ok(d0<30,id+' arrival is next to a street');
    const seen=new Set([start]),queue=[start];
    while(queue.length){const k=queue.shift();for(const n of edges.get(k))if(!seen.has(n)){seen.add(n);queue.push(n);}}
    for(const [name,[lat,lon]] of Object.entries(targets)){
      const p=local(lat,lon);
      assert.ok(playable.has(sectorOf(p)),`${name} lies in a playable sector`);
      const [goal,d]=nearest(p);
      assert.ok(d<40,`${name} is within 40 m of a mapped street or walk (${d.toFixed(1)} m)`);
      assert.ok(seen.has(goal),`${name} is connected to ${id} on foot`);
    }
  }
});

test('Midtown looks like today: glass condos, the concrete station block, paved and bare ground (spec 0077 rev. 1)',async()=>{
  const {readdir}=await import('node:fs/promises');
  const {planBuilding}=await import('../src/toronto-buildings.js');
  const dir=new URL('../public/data/toronto-context/',import.meta.url),files=await readdir(dir);
  const all=[];for(const f of files)all.push(JSON.parse(await readFile(new URL(f,dir),'utf8')));
  const building=id=>{for(const d of all){const b=d.buildings?.find(b=>b.osmId===id);if(b)return {b,d};}return {};};
  // CityLights: glass (checked reference); their parts make them towers. The Parker (1024709999) is a
  // landmark since spec 0078 (tests/the-parker.test.js): it is no longer in the generic sectors.
  assert.ok(!building(1024709999).b,'The Parker is drawn by its landmark model');
  for(const id of [466948368,804493285]){
    const {b,d}=building(id);assert.equal(b?.tags['building:material'],'glass',`${id} glass`);
    const plan=planBuilding({...b,kind:'building'},{features:[],city:{buildingParts:d.parts}});
    assert.equal(plan.type,'tower',`${id} is a tower`);
  }
  // Canada Square: the block with the station entrance is 5 storeys of concrete.
  const part=all.flatMap(d=>d.parts??[]).find(p=>p.osmId===114719303);
  assert.equal(part.levels,5);assert.equal(part.material,'concrete');
  // Midtown: bare construction land and paved commercial land, under the lawns; nowhere else.
  const midtown=all.filter(d=>d.midtown);
  assert.ok(midtown.length>=40,'Midtown sectors are marked');
  assert.ok(all.every(d=>!d.midtown||d.bounds[1]<-2400||d.bounds[1]>=-600&&d.bounds[0]>=1200&&d.bounds[2]<=5400||d.bounds[0]>=5800&&d.bounds[2]<=9400&&d.bounds[1]>=-3000&&d.bounds[3]<=800||d.bounds[0]>=2600&&d.bounds[2]<=5800&&d.bounds[1]>=1600&&d.bounds[3]<=2800),'only Midtown is marked'); // spec 0102: and the box south of Bloor St W // spec 0085: down to Davenport Rd (Casa Loma); spec 0114: Riverdale; spec 0088 rev. 1: the Annex, down to z -2400
  const plazas=midtown.flatMap(d=>d.plazas??[]);
  assert.ok(plazas.some(p=>p.surface==='dirt'&&p.under),'construction land is bare earth');
  assert.ok(plazas.some(p=>p.surface==='concrete'&&p.under),'commercial land is paved');
  assert.ok(all.filter(d=>!d.midtown).every(d=>(d.plazas??[]).every(p=>!p.under)),'the older areas are unchanged');
});

test('the two Eglinton doors activate the same subway destination',async()=>{
  const {world}=await load();
  const registry=metroRegistry(world.city);
  const station=registry.find(item=>item.id==='eglinton-station');
  assert.deepEqual(station.portals.map(site=>site.osmEntrance),[392509132,13003549645]);
  for(const site of station.portals){
    const centre=portalAura(site).center;
    const portal=metroPortalAt(registry,centre);
    assert.equal(portal?.id,'eglinton-station');
    assert.equal(portal?.osmEntrance,site.osmEntrance);
  }
  assert.equal(registry.filter(item=>item.id==='eglinton-station').length,1);
});

test('Yonge and Soudan construction depression meets the bordering sidewalks',async()=>{
  const {data,terrain}=await load();
  const {roads}=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,data.terrainBox,{roads:roads.filter(road=>!road.walk)});
  const edge=ground.at(5414,-5804);
  for(const [x,z] of [[5432,-5816],[5456,-5832],[5464,-5824]]){
    assert.ok(Math.abs(ground.at(x,z)-edge)<1.25,`${x},${z} follows the sidewalk grade`);
  }
});
