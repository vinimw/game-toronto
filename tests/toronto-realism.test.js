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
  // Lines are continuous along a chain: no jumps between consecutive points (iteration 2).
  for(const line of plan.lines.filter(l=>!l.dashed))for(let i=1;i<line.points.length;i++)
    assert.ok(Math.hypot(line.points[i][0]-line.points[i-1][0],line.points[i][1]-line.points[i-1][1])<.8,'jump in line on '+line.osmId);
  for(const line of plan.lines)assert.ok(line.points.length>1);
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

test('cars drive the tagged lanes, never overlap, stop for the avatar and park only where OSM allows',async()=>{
  const {trafficPlan,createTraffic,parkedObstacles}=await import('../src/toronto-traffic.js');
  const world=await load();
  const plan=trafficPlan(world);
  assert.ok(plan.routes.some(r=>r.id==='bloor-a')&&plan.routes.some(r=>r.id==='bloor-b'));
  // Lane paths are continuous (no jump where the lane count changes).
  for(const r of plan.routes)for(let i=1;i<r.points.length;i++)
    assert.ok(Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])<.8,r.id);
  // Parked cars stand only on ways tagged parking:lane=parallel and off the walk.
  assert.ok(plan.parked.length>0);
  for(const car of plan.parked){
    const t=world.features.find(f=>f.osmId===car.osmId&&f.kind==='path').tags;
    assert.ok([t['parking:lane:both'],t['parking:lane:left'],t['parking:lane:right']].includes('parallel'));
  }
  const line=corridorPolyline(world);
  for(const o of parkedObstacles(plan.parked))assert.ok(distanceToRoute([o.x,o.z],line)-Math.hypot(o.halfX,o.halfZ)>.45,o.id);
  // Two simulated minutes: traffic flows and no two cars overlap.
  const traffic=createTraffic(plan);let passed=0;const seen=new Set();
  for(let i=0;i<1200;i++){
    traffic.step(.1);
    for(const c of traffic.cars)seen.add(c.id);
    for(const a of traffic.cars)for(const b of traffic.cars)if(a.id<b.id){
      const rx=b.x-a.x,rz=b.z-a.z;
      assert.ok(!(Math.abs(rx*a.dx+rz*a.dz)<4.6&&Math.abs(rx*a.dz-rz*a.dx)<1.85),'cars overlap');
    }
  }
  passed=seen.size-traffic.cars.length;
  assert.ok(passed>10,'traffic keeps flowing');
  // The avatar standing in a lane holds the car behind it.
  const stopped=createTraffic(plan,{seed:3});
  const bloor=plan.routes.find(r=>r.id==='bloor-a'),spot=bloor.points[Math.floor(bloor.points.length/2)];
  for(let i=0;i<900;i++)stopped.step(.1,spot);
  const behind=stopped.cars.filter(c=>c.route.startsWith('bloor-a')&&Math.hypot(c.x-spot[0],c.z-spot[1])<12);
  assert.ok(behind.length>0);
  for(const c of stopped.cars)assert.ok(Math.hypot(c.x-spot[0],c.z-spot[1])>2.2,'a car ran into the avatar');
});

test('wood trees stay inside OSM woods and off the walk; tactile pads sit at mapped crossings',async()=>{
  const {woodTrees,markingPlan:plan}=await import('../src/toronto-street-art.js');
  const world=await load();
  const trees=woodTrees(world);
  assert.ok(trees.length>20);
  const line=corridorPolyline(world);
  for(const t of trees){
    assert.equal(world.features.find(f=>f.osmId===t.wood).tags.natural,'wood');
    assert.ok(distanceToRoute([t.x,t.z],line)>1.2,'tree on the walk');
  }
  const crossings=new Set(world.features.filter(f=>f.tags?.footway==='crossing').map(f=>f.osmId));
  const pads=plan(world).pads;
  assert.ok(pads.length>0&&pads.every(p=>crossings.has(p.osmId)));
});
