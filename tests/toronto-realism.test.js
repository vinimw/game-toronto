import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity,corridorPolyline,distanceToRoute} from '../src/toronto-city.js';
import {streetPlan} from '../src/city-streets.js';
import {markingPlan,roadSection,furniturePlan,furnitureObstacles,isCarRoad,torontoDrawsPath} from '../src/toronto-street-art.js';
import {planBuilding,torontoBuildingHeight,STOREY} from '../src/toronto-buildings.js';

// Spec 0017: realistic streets and buildings of the Toronto scene, still placed from OSM only.
const load=async()=>prepareTorontoCity(JSON.parse(await readFile(new URL('../public/data/toronto-city.osm.json',import.meta.url))));
const way=(world,id)=>world.features.find(f=>f.osmId===id&&f.kind==='path');

test('lane paint follows the road tags',async()=>{
  const world=await load();
  const bloor=roadSection(way(world,298330816)); // lanes 3 = 1 back + 2 forward, track left, lane right
  assert.equal(bloor.forward,2);assert.equal(bloor.backward,1);assert.ok(bloor.centreLine);
  assert.deepEqual(bloor.left,{kind:'track',separated:true});
  assert.deepEqual(bloor.right,{kind:'lane',separated:false});
  const quebec=roadSection(way(world,23973656)); // residential, one lane, no bike tags
  assert.equal(quebec.centreLine,false);assert.equal(quebec.left,null);
  assert.ok(roadSection(way(world,43436388)).shared,'High Park Ave is a shared lane');
  const plan=markingPlan(world);
  const painted=new Set(plan.lines.map(l=>l.osmId));
  assert.ok(painted.has(298330816)&&painted.has(43436388));
  assert.ok(!painted.has(23973656)&&!painted.has(23973678),'residential streets stay unpainted');
  assert.ok(plan.lines.some(l=>l.color==='yellow'&&l.osmId===298330817));
  // Separators only along roads tagged with a kerb / flex-post separation or a track.
  const separated=world.features.filter(f=>isCarRoad(f)&&(roadSection(f).left?.separated||roadSection(f).right?.separated));
  assert.ok(separated.length&&separated.every(f=>f.tags.name==='Bloor Street West'));
  for(const s of plan.separators)assert.ok(separated.some(f=>f.points.some((p,i)=>i&&distanceToRoute([s.x,s.z],[f.points[i-1],p])<f.tags.lanes*3)));
  assert.ok(plan.symbols.filter(s=>s.kind==='sharrow').length>0);
  assert.ok(plan.bars.every(b=>world.features.find(f=>f.osmId===b.osmId).tags.crossing==='traffic_signals'));
  // Painted things stay inside the scene.
  const [w,n,e,s]=world.bbox;
  for(const line of plan.lines)for(const [x,z] of line.points)assert.ok(x>=w&&x<=e&&z>=n&&z<=s);
});

test('street furniture stands only at mapped nodes and never on the walk to the station',async()=>{
  const world=await load();
  const line=corridorPolyline(world);
  const plan=furniturePlan(world,streetPlan(world),world.features.filter(f=>f.kind==='canopy').map(f=>f.points),line);
  const nodes=new Map(world.city.points.map(p=>[p.osmId,p]));
  const kinds={stops:'bus_stop',racks:'bicycle_parking',benches:'bench',bins:'bin',postBoxes:'post_box'};
  for(const [key,type] of Object.entries(kinds)){
    assert.ok(plan[key].length>0,key);
    for(const item of plan[key])assert.equal(nodes.get(item.osmId)?.type,type);
  }
  // Shelters only where OSM says shelter=yes.
  for(const stop of plan.stops.filter(s=>s.shelter))assert.equal(nodes.get(stop.osmId).tags.shelter,'yes');
  for(const obstacle of furnitureObstacles(plan)){
    const reach=obstacle.radius??Math.hypot(obstacle.halfX,obstacle.halfZ);
    assert.ok(distanceToRoute([obstacle.x,obstacle.z],line)-reach>.45,obstacle.id+' blocks the walk');
  }
});

test('buildings take storeys and tower massing from OSM levels and parts',async()=>{
  const world=await load();
  const building=id=>world.features.find(f=>f.osmId===id&&f.kind==='building');
  const minto=planBuilding(building(31367744),world); // 35 High Park Ave, building:levels=30
  assert.equal(minto.type,'tower');
  assert.ok(Math.abs(torontoBuildingHeight(building(31367744),world)-31*STOREY.tower)<.01,'penthouse part 30-31 on top');
  const complex=planBuilding(building(283886260),world); // no levels; parts up to 25
  assert.equal(complex.type,'tower');assert.equal(complex.parts.length,5);
  assert.ok(Math.abs(complex.totalHeight-25*STOREY.tower)<.01);
  // A mapped shop puts a storefront on the street side of its building.
  const pharmacy=planBuilding(building(663018118),world);
  assert.equal([...pharmacy.shopEdges.values()].filter(Boolean)[0].tags.name,'I.D.A.');
  assert.ok(pharmacy.shopEdges.size>=1);
  const cafe=planBuilding(building(437464275),world);
  assert.ok([...cafe.shopEdges.values()].some(s=>s?.tags.name==='Lafayette Cafe'));
  // Walk-ups without shops have no storefront.
  const walkup=planBuilding(building(663018116),world);
  assert.equal(walkup.type,'walkup');assert.equal(walkup.shopEdges.size,0);
  // The station keeps its own model.
  assert.ok(world.features.filter(f=>f.visual==='station').every(f=>f.kind!=='building'||f.stationPart));
  // The scene draws roads and hard walks itself; park trails stay with the shared path renderer.
  assert.ok(torontoDrawsPath(way(world,298330816)));
  assert.equal(torontoDrawsPath({kind:'path',tags:{highway:'path',surface:'dirt'}}),false);
});
