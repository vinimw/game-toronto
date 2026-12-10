import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {createTerrain} from '../src/high-park-terrain.js';
import {prepareHighParkMap} from '../src/map-loader.js';
import {createWalkTest} from '../src/movement.js';
import {createGameState} from '../src/game-state.js';
import {streetPlan,streetObstacles} from '../src/city-streets.js';
import {mergeStationCorridor,corridorPolyline,corridorRoute,walkableAreas,entrancePosition,stationWays,
  cityArea,isUrban,validCorridorData,distanceToRoute} from '../src/station-corridor.js';

// docs/specs/0015: High Park → High Park Station on foot, one continuous world.
const read=path=>readFile(new URL('../'+path,import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const length=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);

async function load(){
  const [raw,terrainData,corridor,corridorTerrain]=await Promise.all(['public/data/high-park-expanded.osm.json',
    'public/data/high-park-terrain.json','public/data/high-park-station.osm.json','public/data/high-park-station-terrain.json']
    .map(path=>read(path).then(JSON.parse)));
  const world=prepareHighParkMap(raw);
  const park={...world,terrain:createTerrain(terrainData,world.bbox,world.bboxWgs84)};
  return {raw,terrainData,corridor,corridorTerrain,park,world:mergeStationCorridor(park,corridor,corridorTerrain)};
}

test('corridor data keeps the park origin and verified sources',async()=>{
  const {raw,corridor,corridorTerrain,terrainData}=await load();
  const [archive,raster]=await Promise.all([read('tools/data/high-park-station.osm-source.json.gz'),read('tools/data/high-park-station-hrdem.tif')]);
  assert.equal(corridor.sourceSha256,hash(gunzipSync(archive)));
  assert.equal(corridorTerrain.sourceSha256,hash(raster));
  assert.deepEqual(corridor.origin,raw.origin);
  assert.ok(validCorridorData(corridor,raw));
  // Sister grid: same zero, shares the main grid's northern edge exactly.
  assert.equal(corridorTerrain.zeroMeters,terrainData.zeroMeters);
  assert.ok(Math.abs(corridor.bbox[3]-raw.bbox[1])<.02);
  assert.equal(validCorridorData({...corridor,origin:{lat:43.6,lon:-79.4}},raw),false);
  assert.throws(()=>mergeStationCorridor({...raw,terrain:null},{...corridor,dataset:'downtown'},corridorTerrain),/inválido/);
});

test('the High Park Avenue entrance sits where OSM and the TTC put it',async()=>{
  const {world,corridor}=await load();
  const [x,z]=entrancePosition(corridor);
  assert.ok(Math.hypot(x+132.84,z+175.67)<.05);
  // TTC: west side of High Park Ave 62 m north of Bloor, then 87 m along the bus platform.
  const sidewalk=world.features.find(f=>f.osmId===1447849675&&f.kind==='path');
  const platform=world.features.find(f=>f.osmId===stationWays.platform&&f.kind==='path');
  assert.ok(Math.abs(length(sidewalk.points)-62)<3,'west sidewalk '+length(sidewalk.points));
  assert.ok(Math.abs(length(platform.points)-87)<6,'bus platform '+length(platform.points));
  const station=world.city.station;
  assert.ok(Math.hypot(station.destination[0]-x,station.destination[1]-z)<2.5);
  assert.ok(station.arrivalRadius>0&&station.arrivalRadius<4);
});

test('station footprints become a head-house, a canopy and the east body',async()=>{
  const {world,park}=await load();
  const parts=world.features.filter(f=>f.visual==='station').map(f=>f.kind+':'+f.stationPart).sort();
  assert.deepEqual(parts,['building:east-body','building:head-house','canopy:canopy']);
  // The park keeps every feature it had, in the same order.
  park.features.forEach((feature,i)=>assert.equal(world.features[i].osmId,feature.osmId));
  assert.ok(world.features.filter(f=>f.region==='city').every(f=>f.points.every(([,z])=>z<world.bbox[1]+.5)));
});

test('corridor terrain meets the park grid without a seam',async()=>{
  const {world,park}=await load();
  const edge=world.bbox[1];
  for(let x=-200;x<=100;x+=3.7){
    const north=world.terrain.at(x,edge-.05),south=park.terrain.at(x,edge+.05);
    assert.ok(Math.abs(north-south)<.08,`seam at x=${x}: ${north} vs ${south}`);
  }
  // Inside the park the terrain is untouched.
  for(const point of [[-14.5,-86],[0,0],[-173,1050]])assert.equal(world.terrain.at(...point),park.terrain.at(...point));
});

test('the route is continuous and walkable both ways; the city edge and the station are solid',async()=>{
  const {world}=await load();
  const line=corridorPolyline(world);
  assert.deepEqual(corridorRoute.map(r=>r.osmId),[1507795250,719506065,1447849675,stationWays.platform]);
  for(let i=1;i<line.length;i++)assert.ok(Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])<90,"gap in route");
  const walk=createWalkTest(world.features,world.bbox,{areas:walkableAreas(world)});
  // The mapped entrance node is on the door itself, a solid limit: the walk ends at the destination in front of it.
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
  assert.ok(walk(...world.city.station.destination));
  const head=world.features.find(f=>f.stationPart==='head-house');
  const [cx,cz]=head.points.slice(0,-1).reduce(([x,z],p,_,all)=>[x+p[0]/all.length,z+p[1]/all.length],[0,0]);
  assert.equal(walk(cx,cz),false,'head-house interior is solid');
  // North of the corridor strip there is no ground to walk on.
  assert.equal(walk(-60,world.city.bbox[1]-2),false);
  assert.ok(distanceToRoute(world.city.station.destination,line)<2.5);
});

test('urban mask covers only the corridor north of Bloor',()=>{
  assert.ok(isUrban([-80,-190]));
  assert.equal(isUrban([-14.5,-86]),false);
  assert.equal(isUrban([cityArea[2]+5,-200]),false);
});

test('street furniture comes only from mapped data',async()=>{
  const {world}=await load();
  const plan=streetPlan(world);
  const ids=new Set(world.features.map(f=>f.osmId));
  const nodes=new Map(world.city.points.map(p=>[p.osmId,p]));
  for(const crossing of plan.paint){
    const way=world.features.find(f=>f.osmId===crossing.osmId);
    assert.ok(way&&way.tags.footway==='crossing'&&way.tags['crossing:markings']);
  }
  assert.ok(plan.paint.some(c=>c.osmId===719506065&&c.signals),'signalised Bloor crossing');
  for(const pole of plan.poles)assert.ok(ids.has(pole.osmId)&&world.features.find(f=>f.osmId===pole.osmId).tags.crossing==='traffic_signals');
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
