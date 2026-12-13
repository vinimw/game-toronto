import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {createWalkTest} from '../src/movement.js';
import {createGameState} from '../src/game-state.js';
import {streetPlan,streetObstacles} from '../src/city-streets.js';
import {latLonToLocal} from '../src/geo.js';
import {regionManifest,HIGH_PARK_GATE} from '../src/regions.js';
import {entranceGateBlocks} from '../src/north-entrance-art.js';
import {prepareTorontoCity,corridorPolyline,corridorRoute,entrancePosition,stationWays,validTorontoData,distanceToRoute}
  from '../src/toronto-city.js';

// docs/specs/0015 ("cena Toronto"): the real city around High Park Station is the
// Toronto scene; High Park is entered through the portal at its main gate.
const read=path=>readFile(new URL('../'+path,import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const length=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);

async function load(){
  const [data,park]=await Promise.all(['public/data/toronto-city.osm.json','public/data/high-park-expanded.osm.json'].map(path=>read(path).then(JSON.parse)));
  return {data,park,world:prepareTorontoCity(data)};
}
function walkTest(world){
  const piers=entranceGateBlocks({...world,terrain:{at:()=>0}});
  return createWalkTest([...world.features,...piers],world.bbox);
}

test('Toronto data shares the park origin and comes from the archived OSM response',async()=>{
  const {data,park}=await load();
  // Spec 0018: the scene merges three archived OSM responses; each is listed with its hash.
  const archives=['toronto-city','toronto-context','toronto-east'];
  assert.equal(data.sources.length,archives.length);
  for(const [i,name] of archives.entries())assert.equal(data.sources[i].sha256,hash(gunzipSync(await read(`tools/data/${name}.osm-source.json.gz`))));
  assert.deepEqual(data.origin,park.origin);
  assert.ok(validTorontoData(data));
  assert.equal(validTorontoData({...data,dataset:'downtown'}),false);
  assert.throws(()=>prepareTorontoCity({...data,origin:{lat:43.6,lon:-79.4}}),/Invalid Toronto/);
});

test('the Toronto region is the real city: start on Bloor at the gate, portal into High Park',async()=>{
  const {world}=await load();
  const toronto=regionManifest.toronto;
  assert.equal(toronto.loader,'toronto-city');
  const start=latLonToLocal(toronto.entries.start.geo.lat,toronto.entries.start.geo.lon,world.origin);
  const portal=latLonToLocal(HIGH_PARK_GATE.lat,HIGH_PARK_GATE.lon,world.origin);
  const walk=walkTest(world);
  assert.ok(walk(...start),'start is walkable');
  assert.ok(walk(...portal),'portal is reachable');
  // Start is outside the portal radius, on the Bloor side of the gate.
  assert.ok(Math.hypot(start[0]-portal[0],start[1]-portal[1])>toronto.portals[0].radius);
  assert.ok(start[1]<portal[1]);
  assert.equal(toronto.portals[0].target.region,'high-park');
  assert.deepEqual(regionManifest['high-park'].portals[0].target,{region:'toronto',entry:'high-park-gate'});
});

test('the High Park Avenue entrance sits where OSM and the TTC put it',async()=>{
  const {world,data}=await load();
  const [x,z]=entrancePosition(data);
  assert.ok(Math.hypot(x+132.84,z+175.67)<.05);
  // TTC: west side of High Park Ave 62 m north of Bloor, then 87 m along the bus platform.
  const sidewalk=world.features.find(f=>f.osmId===1447849675&&f.kind==='path');
  const platform=world.features.find(f=>f.osmId===stationWays.platform&&f.kind==='path');
  assert.ok(Math.abs(length(sidewalk.points)-62)<3,'west sidewalk '+length(sidewalk.points));
  assert.ok(Math.abs(length(platform.points)-87)<6,'bus platform '+length(platform.points));
  const station=world.city.station;
  assert.ok(Math.hypot(station.destination[0]-x,station.destination[1]-z)<2.5);
  const parts=world.features.filter(f=>f.visual==='station').map(f=>f.kind+':'+f.stationPart).sort();
  assert.deepEqual(parts,['building:east-body','building:head-house','canopy:canopy']);
});

test('the walk gate → station is walkable both ways; the door and the station are solid',async()=>{
  const {world}=await load();
  const line=corridorPolyline(world);
  assert.deepEqual(corridorRoute.map(r=>r.osmId),[1507795250,719506065,1447849675,stationWays.platform]);
  const walk=walkTest(world);
  // The mapped entrance node is on the door itself, a solid limit: the walk ends in front of it.
  const walked=[...line.slice(0,-1),world.city.station.destination],blocked=[];
  assert.equal(walk(...line.at(-1)),false,'door is solid');
  for(let i=1;i<walked.length;i++){
    const [a,b]=[walked[i-1],walked[i]],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.5);
    for(let j=0;j<=steps;j++){
      const p=[a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps];
      if(!walk(...p))blocked.push(p.map(v=>+v.toFixed(2)));
    }
  }
  assert.deepEqual(blocked,[]);
  const head=world.features.find(f=>f.stationPart==='head-house');
  const [cx,cz]=head.points.slice(0,-1).reduce(([x,z],p,_,all)=>[x+p[0]/all.length,z+p[1]/all.length],[0,0]);
  assert.equal(walk(cx,cz),false,'head-house interior is solid');
  assert.equal(walk(-60,world.bbox[1]-2),false,'nothing beyond the scene edge');
  assert.ok(distanceToRoute(world.city.station.destination,line)<2.5);
});

test('street furniture comes only from mapped data',async()=>{
  const {world}=await load();
  const plan=streetPlan(world);
  const nodes=new Map(world.city.points.map(p=>[p.osmId,p]));
  for(const crossing of plan.paint){
    const way=world.features.find(f=>f.osmId===crossing.osmId);
    assert.ok(way&&way.tags.footway==='crossing'&&way.tags['crossing:markings']);
  }
  assert.ok(plan.paint.some(c=>c.osmId===719506065&&c.signals),'signalised Bloor crossing');
  for(const pole of plan.poles)assert.equal(world.features.find(f=>f.osmId===pole.osmId).tags.crossing,'traffic_signals');
  for(const lamp of plan.lamps)assert.equal(nodes.get(lamp.osmId)?.type,'street_lamp');
  for(const dock of plan.docks)assert.equal(nodes.get(dock.osmId)?.type,'bicycle_rental');
  // Solid furniture stays thin: no collider wider than its pole or dock.
  for(const obstacle of streetObstacles(plan))
    assert.ok(obstacle.radius?obstacle.radius<=.15:obstacle.halfZ<=.3&&obstacle.halfX<=24*.36+.35);
});

test('arrival is saved apart from memories and survives a reload',()=>{
  const store=new Map();
  const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  const state=createGameState(storage);
  state.discoverMemory('memory-001');
  const before=JSON.stringify({d:state.state.discoveredMemories,u:state.state.unlockedMemories});
  assert.equal(state.hasArrived('high-park-station'),false);
  assert.equal(state.markArrival('high-park-station','2026-12-09T12:00:00.000Z'),true);
  assert.equal(state.markArrival('high-park-station'),false);
  const again=createGameState(storage);
  assert.ok(again.hasArrived('high-park-station'));
  assert.equal(again.state.progress.arrivals['high-park-station'].firstArrivedAt,'2026-12-09T12:00:00.000Z');
  assert.equal(JSON.stringify({d:again.state.discoveredMemories,u:again.state.unlockedMemories}),before);
});
