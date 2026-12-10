import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity,corridorPolyline,distanceToRoute} from '../src/toronto-city.js';
import {streetPlan} from '../src/city-streets.js';
import {addCrosswalkPaint,markingPlan,measure,roadSection,furniturePlan,furnitureObstacles,isCarRoad,torontoDrawsPath} from '../src/toronto-street-art.js';
import {Batch} from '../src/toronto-batch.js';
import {roadPaintProjector} from '../src/toronto-road-paint.js';
import {planBuilding,torontoBuildingHeight,STOREY} from '../src/toronto-buildings.js';
import {sectorDistance} from '../src/toronto-sectors.js';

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

test('Bloor at Pacific Avenue has one continuous green bike crossing on the side street approach',async()=>{
  const world=await load(),junction=[107.56,-170.09];
  const patches=markingPlan(world).green.filter(patch=>patch.points.some(
    ([x,z])=>Math.hypot(x-junction[0],z-junction[1])<11));
  assert.equal(patches.length,1);
  assert.equal(patches[0].osmId,279010994);
  assert.ok(measure(patches[0].points).at(-1)>5);
  assert.ok(patches[0].points.every(([x,z])=>z<junction[1]));
});

test('Bloor centre markings transition without zigzags at the High Park Avenue OSM join',async()=>{
  const world=await load(),ids=new Set([298330815,298330816]);
  const lines=markingPlan(world).lines.filter(line=>ids.has(line.osmId)&&line.color==='yellow'&&line.points.length>5);
  assert.ok(lines.length>=4);
  for(const {points} of lines){
    const headings=points.slice(1).map(([x,z],i)=>Math.atan2(z-points[i][1],x-points[i][0]));
    for(let i=1;i<headings.length;i++){
      const delta=headings[i]-headings[i-1];
      assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<Math.PI/90);
    }
  }
});

test('crosswalk paint is clipped to the rendered asphalt planes and leaves the median clear',()=>{
  const path=(osmId,points,tags)=>({kind:'path',osmId,points,tags});
  const bbox=[-20,-20,20,20],terrain={at:(x,z)=>Math.abs(x)*.08+z*.14};
  const world={bbox,terrain,features:[
    path(1,[[-8,-15],[-8,15]],{highway:'residential'}),
    path(2,[[8,-15],[8,15]],{highway:'residential'}),
    path(3,[[-14,-1],[0,0],[14,1]],{highway:'footway',footway:'crossing','crossing:markings':'ladder'}),
  ]};
  const plan=streetPlan(world,bbox);
  assert.equal(plan.paint.length,2);
  const asphalt=new Batch(),markings=new Batch();
  for(const x of [-8,8])asphalt.quad([x-3,0,-15],[x-3,1,15],[x+3,-.4,15],[x+3,2,-15],0xffffff,[0,1,0]);
  addCrosswalkPaint(markings,plan.paint);
  const surface=asphalt.geometry(),flat=markings.geometry(),paint=roadPaintProjector(surface)(flat);
  try{
    const positions=paint.getAttribute('position');
    assert.ok(positions.count>6);
    for(let i=0;i<positions.count;i+=3){
      for(const [x,y,z] of [0,1,2].map(k=>[positions.getX(i+k),positions.getY(i+k),positions.getZ(i+k)])){
        assert.ok(Math.abs(x)>=5-1e-5&&Math.abs(x)<=11+1e-5,'paint outside asphalt');
        const u=(x-(Math.sign(x)*8-3))/6,v=(z+15)/30;
        const expected=v>=u?v-1.4*u:2*u-2.4*v;
        assert.ok(Math.abs(y-expected-.016)<1e-5,'paint left the asphalt plane');
      }
    }
  }finally{surface.dispose();flat.dispose();paint.dispose();}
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
  // Five simulated minutes (Bloor runs 1.4 km since spec 0018): traffic flows and no two cars overlap.
  const traffic=createTraffic(plan);let passed=0;const seen=new Set();
  for(let i=0;i<3000;i++){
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

test('surroundings come from the archived OSM extract and City street trees, outside the walk',async()=>{
  const {contextPlan,sceneTrees,orientedRectangle}=await import('../src/toronto-context.js');
  const world=await load();
  // Spec 0018: the surroundings come split by sector; read them all back.
  const files=await Promise.all(world.city.sectors.filter(s=>s.context).map(s=>readFile(new URL('../public/'+s.context,import.meta.url)).then(JSON.parse)));
  const context={...world.city.context,...Object.fromEntries(['buildings','roads','walks','woods','trees'].map(k=>[k,files.flatMap(f=>f[k])]))};
  assert.ok(files.length>20,'context layer imported');
  // Spec 0019: a building goes with the sector of its centre (the downtown blocks are hundreds of metres long).
  for(const f of files)for(const b of f.buildings){const c=b.points.reduce((t,p)=>[t[0]+p[0]/b.points.length,t[1]+p[1]/b.points.length],[0,0]);assert.ok(sectorDistance(c,f.bounds)<120,'building near its sector '+b.osmId);}
  assert.ok(context.sources.some(s=>/OpenStreetMap/.test(s.name))&&context.sources.some(s=>/Toronto/.test(s.name)&&/Open Government Licence/.test(s.license)));
  // Nothing of the backdrop overlaps the playable box: buildings outside, roads clipped at its edge.
  const [w,n,e,s]=world.bbox,inside=([x,z])=>x>w+.01&&x<e-.01&&z>n+.01&&z<s-.01;
  for(const b of context.buildings)assert.ok(!b.points.some(inside),'building '+b.osmId);
  for(const r of [...context.roads,...context.walks])for(let i=1;i<r.points.length;i++){
    const m=[(r.points[i][0]+r.points[i-1][0])/2,(r.points[i][1]+r.points[i-1][1])/2];assert.ok(!inside(m),'road '+r.osmId);
  }
  assert.ok(context.buildings.filter(b=>['house','detached','semidetached_house'].includes(b.building)).length>500);
  // City trees carry no address, and none inside the scene stands on the walk to the station.
  for(const t of context.trees)assert.ok(!('address' in t)&&Number.isFinite(t.x));
  const plan=contextPlan(world,'high',context),line=corridorPolyline(world);
  for(const t of world.city.streetTrees)assert.ok(!('address' in t)&&t.inScene);
  const {kept}=sceneTrees(world.city.streetTrees,line,[]);
  assert.ok(kept.length>100);
  for(const t of kept)assert.ok(distanceToRoute([t.x,t.z],line)>=1.3);
  // Low keeps a smaller ring.
  assert.ok(contextPlan(world,'low',context).houses.length<plan.houses.length);
  const rect=orientedRectangle([[0,0],[10,0],[10,6],[0,6]]);
  assert.ok(Math.abs(rect.length-10)<1e-6&&Math.abs(rect.width-6)<1e-6);
});

test('a car never drives into the avatar, even when she runs right in front of it, and she is never trapped',async()=>{
  const {trafficPlan,createTraffic,carDistance}=await import('../src/toronto-traffic.js');
  const world=await load();
  const plan=trafficPlan(world);
  for(const seed of [1,2,3,4,5]){
    const traffic=createTraffic(plan,{seed});
    for(let i=0;i<200;i++)traffic.step(.1);
    // Jump in front of every moving car in turn, 0.3–1.5 m ahead of its bumper, at full speed.
    for(const target of traffic.cars.filter(c=>c.v>5).slice(0,4)){
      const gap=.3+Math.random()*1.2,ahead=4.6/2+.35+gap;
      const avatar=[target.x+target.dx*ahead,target.z+target.dz*ahead];
      const start=carDistance(target,avatar);
      for(let i=0;i<60;i++){
        traffic.step(1/60,avatar);
        for(const car of traffic.cars)if(car.id===target.id)assert.ok(carDistance(car,avatar)>=Math.min(start,.45)-1e-6,'car drove into the avatar');
      }
    }
  }
  // A car that already overlaps her is not solid, so she can walk out; a car beside her stays solid.
  const {buildTraffic}=await import('../src/toronto-traffic.js');
  const built=buildTraffic(world,'high');
  const car=built.traffic.cars[0],inside=[car.x,car.z],beside=[car.x+car.dz*(.95+.36),car.z-car.dx*(.95+.36)];
  for(const [avatar,solid] of [[inside,false],[beside,true]]){
    const ids=new Set();
    built.syncObstacles({add:o=>ids.add(o.id),remove:id=>ids.delete(id)},avatar);
    assert.equal(ids.has('toronto-car:'+car.id),solid);
  }
  built.dispose();
});

test('a car stopped beside the avatar moves on: no standoff where each blocks the other',async()=>{
  const {trafficPlan,createTraffic,carDistance}=await import('../src/toronto-traffic.js');
  const world=await load();
  const plan=trafficPlan(world);
  const traffic=createTraffic(plan,{seed:4});
  for(let i=0;i<200;i++)traffic.step(.1);
  const car=traffic.cars.find(c=>c.v>3&&(c.route==='bloor-a'||c.route==='bloor-b')&&c.s>20&&c.s<100);
  // She stands right beside the car's front corner, outside its body.
  const beside=[car.x+car.dx*1.5+car.dz*(.95+.5),car.z+car.dz*1.5-car.dx*(.95+.5)];
  const start=car.s;
  for(let i=0;i<120;i++){traffic.step(1/30,beside);const c=traffic.cars.find(x=>x.id===car.id);if(c)assert.ok(carDistance(c,beside)>.35-1e-6);}
  const after=traffic.cars.find(x=>x.id===car.id);
  assert.ok(!after||after.s>start+5,'the car stayed stuck beside her');
});

test('street trees: species pick a pack model, thinning keeps the bigger trunk, the pack carries its credit',async()=>{
  const {treeKind,thinTrees,treeHeight,packModel,PACK_MODELS,TREE_KINDS}=await import('../src/toronto-tree-models.js');
  const {PACK_TREES}=await import('../tools/art/build_toronto_tree_pack.mjs');
  assert.equal(treeKind({species:'Maple, Norway'}),'maple');
  assert.equal(treeKind({species:'Oak, red'}),'oak');
  assert.equal(treeKind({species:'Spruce, Colorado blue'}),'spruce');
  assert.equal(treeKind({species:'Pine, Austrian'}),'pine');
  assert.equal(treeKind({species:'Honey locust, thornless'}),'locust');
  assert.equal(treeKind({species:'Ginkgo'}),'columnar');
  assert.equal(treeKind({species:'Linden, little-leaf'}),'round');
  // Every kind maps to trees that exist in the built pack, near and far.
  for(const kind of TREE_KINDS)for(const lod of ['near','far'])for(const name of PACK_MODELS[kind][lod])assert.ok(PACK_TREES.includes(name.split('@')[0]),kind+' '+name);
  assert.match(packModel({id:7,species:'Pine, Scots'}),/^pine_/);
  assert.equal(packModel({id:7,species:'Linden'},true),'oak_green_1@far');
  const {kept,dropped}=thinTrees([{id:1,x:0,z:0,dbh:20},{id:2,x:1,z:0,dbh:50},{id:3,x:10,z:0,dbh:5}],3.5);
  assert.deepEqual(kept.map(t=>t.id).sort(),[2,3]);assert.deepEqual(dropped.map(t=>t.id),[1]);
  assert.ok(treeHeight({dbh:10})<treeHeight({dbh:60})&&treeHeight({dbh:500})<=20);
  // The built pack keeps the CC-BY credit in its own metadata and holds exactly the listed trees.
  const {readFile}=await import('node:fs/promises');
  const glb=await readFile(new URL('../public/assets/north-entrance/toronto-tree-pack.glb',import.meta.url));
  const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
  assert.match(json.asset.extras.license,/CC-BY-4.0/);assert.match(json.asset.extras.author,/rudolfs/);
  assert.deepEqual(json.nodes.map(n=>n.name),PACK_TREES);
  assert.ok(glb.length<2e6,'pack too large: '+glb.length);
});
