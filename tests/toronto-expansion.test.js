import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {prepareTorontoCity,corridorPolyline} from '../src/toronto-city.js';
import {createWalkTest} from '../src/movement.js';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {streetPlan,streetObstacles} from '../src/city-streets.js';
import {furniturePlan,furnitureObstacles,markingPlan} from '../src/toronto-street-art.js';
import {trafficPlan,parkedObstacles} from '../src/toronto-traffic.js';
import {sceneTrees,treeObstacles} from '../src/toronto-context.js';
import {entranceGateBlocks} from '../src/north-entrance-art.js';
import {ttcStationPlans,TTC_STATIONS} from '../src/toronto-stations.js';
import {createSectorStreaming,sectorId,sectorBounds,sectorDistance} from '../src/toronto-sectors.js';
import {walkGraph,clearRoute} from '../src/toronto-walk-graph.js';
import {torontoArrivals,closestArrival,nextArrival,reachedArrivals} from '../src/toronto-objectives.js';
import {createGameState} from '../src/game-state.js';
import {nearSegment} from '../src/geo.js';
import {cornerPlan} from '../src/street-corners.js';
import {roadHalf} from '../src/toronto-street-art.js';

// docs/specs/0018: Bloor St W east to Keele and Dundas West, streamed by sector.
const root=new URL('../',import.meta.url);
let cached=null;
async function load(){
  if(cached)return cached;
  const world=prepareTorontoCity(JSON.parse(await readFile(new URL('public/data/toronto-city.osm.json',root))));
  // The scene's solid things, as toronto-scene.js adds them to the obstacle grid.
  const plan=streetPlan(world,world.city.area);
  const canopies=world.features.filter(f=>f.kind==='canopy'&&f.visual!=='ttc-station').map(f=>f.points);
  const obstacles=[...streetObstacles(plan),...furnitureObstacles({...furniturePlan(world,plan,canopies,corridorPolyline(world)),lamps:plan.lamps,docks:plan.docks}),
    ...parkedObstacles(trafficPlan(world).parked)];
  obstacles.push(...treeObstacles(sceneTrees(world.city.streetTrees,corridorPolyline(world),obstacles,[]).kept));
  obstacles.push(...ttcStationPlans(world).flatMap(p=>p.obstacles));
  const grid=createObstacleGrid();for(const o of obstacles)grid.add(o);
  const solids=[...world.features,...entranceGateBlocks({...world,terrain:{at:()=>0}})];
  const walk=createWalkTest(solids,world.bbox,{environment:grid});
  const buildingsOnly=createWalkTest(solids,world.bbox);
  cached={world,walk,buildingsOnly,plan};
  return cached;
}
const segmentClear=walk=>(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(l/.25));
  for(let i=0;i<=n;i++)if(!walk(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n))return false;return true;};

test('sectors: stable 200 m ids, the playable box fully covered, one small file per sector',async()=>{
  const {world}=await load();
  assert.equal(sectorId(0,0),'toronto:0:0');assert.equal(sectorId(-.1,199.9),'toronto:-1:0');
  assert.deepEqual(sectorBounds('toronto:-2:3'),[-400,600,-200,800]);
  const ids=new Set(world.city.sectors.map(s=>s.id));
  const [w,n,e,s]=world.bbox;
  for(let x=w;x<=e;x+=50)for(let z=n;z<=s;z+=50){
    const id=sectorId(x,z);assert.ok(ids.has(id),id);
    assert.equal(world.city.sectors.find(t=>t.id===id).status,'playable');
  }
  for(const sector of world.city.sectors.filter(t=>t.context)){
    const size=(await stat(new URL('public/'+sector.context,root))).size;
    assert.ok(size<200_000,`${sector.id} ${size} B`);
    // Every sector's streets plan without error (clipping leaves stubs at sector edges).
    const data=JSON.parse(await readFile(new URL('public/'+sector.context,root)));
    const features=[...data.roads,...data.walks].map(r=>({kind:'path',osmId:r.osmId,tags:{...r,points:undefined},points:r.points}));
    assert.doesNotThrow(()=>markingPlan({features,bbox:data.bounds}),sector.id);
  }
  // The scene file itself stays around the size of the old one-block snapshot (spec 0085: the sector index of the
  // Casa Loma corridor took it just past 1 MB).
  assert.ok((await stat(new URL('public/data/toronto-city.osm.json',root))).size<1_200_000); // spec 0087: St Clair east adds more sectors; spec 0102: the box south of Bloor St W adds 300 more
});

test('sector streaming: loads within 260 m, prefetches ahead, unloads past 340 m, retries failures later',async()=>{
  const sectors=[];for(let c=0;c<8;c++)sectors.push({id:`toronto:${c}:0`,bounds:sectorBounds(`toronto:${c}:0`),status:'playable'});
  const built=[],disposed=[];let fail=new Set(['toronto:5:0']);
  const streaming=createSectorStreaming(sectors,async sector=>{
    if(fail.has(sector.id))throw new Error('offline');
    built.push(sector.id);return {dispose:()=>disposed.push(sector.id)};
  });
  await streaming.prime([100,100]);
  assert.deepEqual(streaming.stats().active,['toronto:0:0','toronto:1:0']);
  // Walking east at 5 m/s, 12 s of look-ahead: the next sector loads before she is within 260 m of it.
  streaming.update([300,100],[5,0]);
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.ok(streaming.has('toronto:2:0'));
  streaming.update([1100,100],[5,0]);
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.ok(disposed.includes('toronto:0:0')&&disposed.includes('toronto:1:0'),'far sectors are disposed');
  assert.ok(!streaming.has('toronto:5:0')&&streaming.stats().failures===1,'a failed sector is logged, not active');
  fail=new Set();streaming.update([1100,100],[5,0]);
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.ok(!streaming.has('toronto:5:0'),'no retry storm: it waits before trying again');
  assert.equal(sectorDistance([100,100],[0,0,200,200]),0);
  streaming.dispose();
});

// Spec 0101: the empty block on Bathurst St.
test('sector streaming: failing downloads never hold the other sectors, and the nearest is built first',async()=>{
  const sectors=Array.from({length:12},(_,i)=>({id:`toronto:${i}:0`,bounds:[i*200,0,i*200+200,200]}));
  const built=[];let concurrent=0,most=0,release;
  const stuck=new Promise(resolve=>{release=resolve;});
  const streaming=createSectorStreaming(sectors,async(sector,data)=>{
    most=Math.max(most,++concurrent);await new Promise(resolve=>setTimeout(resolve,2));concurrent--;
    assert.equal(data,'data '+sector.id);built.push(sector.id);return {dispose(){}};
  },{prepare:async sector=>{if(sector.id==='toronto:0:0')await stuck;return 'data '+sector.id;}});
  streaming.update([100,100],[50,0]); // 50 m/s: 600 m of look-ahead
  await new Promise(resolve=>setTimeout(resolve,60));
  assert.deepEqual(built,['toronto:1:0','toronto:2:0','toronto:3:0','toronto:4:0'],'in the order she reaches them, whole way ahead, with one download stuck');
  assert.equal(most,1,'one build at a time');
  assert.ok(streaming.isLoading('toronto:0:0')&&!streaming.isLoading('toronto:1:0')&&!streaming.isLoading('toronto:99:0'));
  release();await new Promise(resolve=>setTimeout(resolve,20));
  assert.ok(streaming.has('toronto:0:0'));
  streaming.dispose();
});

test('sector streaming: a waiting sector she left behind is dropped, one somebody waits for is not',async()=>{
  const sectors=Array.from({length:12},(_,i)=>({id:`toronto:${i}:0`,bounds:[i*200,0,i*200+200,200]}));
  let release;const gate=new Promise(resolve=>{release=resolve;}),built=[];
  const streaming=createSectorStreaming(sectors,async sector=>{built.push(sector.id);return {dispose(){}};},{prepare:()=>gate});
  streaming.update([100,100],[0,0]);
  const awaited=streaming.load(sectors[2],'prime');
  streaming.update([2100,100],[0,0]);
  release();assert.ok(await awaited);
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.ok(!built.includes('toronto:0:0')&&!built.includes('toronto:1:0'),'left behind before their turn');
  assert.ok(streaming.has('toronto:10:0')&&streaming.stats().dropped===2);
  streaming.dispose();
});

test('Keele and Dundas West: exteriors on the OSM footprints, arrival points outside the real doors',async()=>{
  const {world,walk}=await load();
  const plans=ttcStationPlans(world);
  assert.deepEqual(plans.map(p=>p.id),TTC_STATIONS.map(s=>s.id));
  const bloor=world.features.filter(f=>f.kind==='path'&&f.tags?.name==='Bloor Street West'&&f.tags.highway==='primary');
  const fromBloor=p=>Math.min(...bloor.flatMap(f=>f.points.slice(1).map((q,i)=>nearSegment(p,f.points[i],q))));
  const keele=plans[0],dundas=plans[1];
  // TTC: both entrances are "63 m north of Bloor". The OSM nodes (kept as mapped) are 50–100 m from
  // the Bloor centreline: Keele about 86 m (the TTC figure is likely from the corner), Dundas West nearer.
  for(const plan of plans)assert.ok(fromBloor(plan.entrance)>50&&fromBloor(plan.entrance)<100,`${plan.id} ${fromBloor(plan.entrance)}`);
  for(const plan of plans){
    assert.ok(walk(...plan.destination),plan.id+' arrival point is walkable');
    assert.ok(Math.hypot(plan.destination[0]-plan.entrance[0],plan.destination[1]-plan.entrance[1])<2.5,plan.id+' arrival at the door');
  }
  // Keele is a deck over Keele St: the street and its sidewalks under it stay open.
  const street=world.features.find(f=>f.osmId===32120184);
  for(const p of street.points)assert.ok(walk(...p),'Keele St under the deck');
  assert.ok(keele.piers.length>=3);
  for(const [x,z] of keele.piers)assert.ok(!walk(x,z),'piers are solid');
  // Its main pavilion: the door faces Keele St, the body is set back from it.
  const pavilion=keele.pavilions[0];
  assert.ok(!walk(...pavilion.centre),'pavilion is solid');
  const toStreet=Math.min(...street.points.slice(1).map((q,i)=>nearSegment(pavilion.centre,street.points[i],q)));
  assert.ok(toStreet>Math.min(...street.points.slice(1).map((q,i)=>nearSegment(keele.destination,street.points[i],q))));
  // Dundas West: a solid building whose door faces Dundas St W.
  const centre=dundas.ring.reduce(([x,z],p)=>[x+p[0]/dundas.ring.length,z+p[1]/dundas.ring.length],[0,0]);
  assert.ok(!walk(...centre),'Dundas West is solid');
  const dundasSt=world.features.filter(f=>f.kind==='path'&&f.tags?.name==='Dundas Street West'&&f.tags.highway);
  const toDundas=p=>Math.min(...dundasSt.flatMap(f=>f.points.slice(1).map((q,i)=>nearSegment(p,f.points[i],q))));
  assert.ok(toDundas(dundas.destination)<toDundas(centre),'door on the Dundas side');
  assert.notEqual(keele.style,dundas.style);
});

test('the walks High Park → Keele → Dundas West follow mapped walks and are passable both ways',async()=>{
  const {world,walk,buildingsOnly}=await load();
  const graph=walkGraph(world,{avoid:(a,b)=>!segmentClear(buildingsOnly)(a,b)});
  const stops=[world.city.station.destination,...world.city.ttcStations.map(s=>s.destination)];
  for(const [a,b] of [[0,1],[1,2],[2,1],[1,0]]){
    const route=graph.route(stops[a],stops[b],{canJoin:segmentClear(walk)});
    assert.ok(route,`route ${a}→${b}`);
    assert.ok(route.length>500&&route.length<1100,`${a}→${b} ${route.length} m`);
    const line=clearRoute(route.points,walk);
    assert.ok(line,`${a}→${b} clear of furniture and trunks`);
    for(let i=1;i<line.length;i++)assert.ok(segmentClear(walk)(line[i-1],line[i]),`${a}→${b} blocked near ${line[i].map(Math.round)}`);
  }
});

test('arrivals: in walking order, recorded apart from memories, any order reached counts',async()=>{
  const {world}=await load();
  const arrivals=torontoArrivals(world.city);
  // Spec 0019: the corridor's stations follow, then Union Station, the objective.
  assert.deepEqual(arrivals.slice(0,3).map(a=>a.id),['high-park-station','keele-station','dundas-west-station']);
  assert.equal(arrivals.at(-1).id,'union-station');
  assert.equal(arrivals.length,37); // Spec 0174: + the CNE Midway; spec 0133: + BMO Field, Coca-Cola Coliseum, Princes' Gates and the Billy Bishop drop-off; spec 0119: + ten stations east of University Ave and Sankofa Square; spec 0077: + Eglinton and St Clair West; spec 0109: + two at North York; spec 0114: + Broadview
  const storage=new Map(),store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const state=createGameState(store);
  const has=id=>state.hasArrived(id);
  assert.equal(nextArrival(arrivals,has).id,'high-park-station');
  // Walking straight to Dundas West records it, while the objective still points at High Park.
  const reached=reachedArrivals(arrivals,arrivals[2].destination,has);
  assert.deepEqual(reached.map(a=>a.id),['dundas-west-station']);
  state.markArrival('dundas-west-station');
  assert.equal(nextArrival(arrivals,has).id,'high-park-station');
  state.markArrival('high-park-station');state.markArrival('keele-station');
  // The corridor's stations are discoveries on the way; the objective is Union Station.
  assert.equal(nextArrival(arrivals,has).id,'union-station');
  state.markArrival('union-station');
  assert.equal(nextArrival(arrivals,has),null);
  assert.deepEqual(state.state.discoveredMemories,[]);
  const reloaded=createGameState(store);
  assert.ok(['high-park-station','keele-station','dundas-west-station'].every(id=>reloaded.hasArrived(id)));
});

test('street corners: kerb returns tangent to both road edges, never across another street',async()=>{
  const {world,plan}=await load();
  const {corners}=cornerPlan(world,{half:roadHalf});
  assert.ok(corners.length>200,`${corners.length} corners`);
  const roads=new Map(world.features.filter(f=>f.kind==='path').map(f=>[f.osmId,f]));
  const edgeGap=(point,road)=>Math.min(...road.points.slice(1).map((q,i)=>nearSegment(point,road.points[i],q)))-roadHalf(road);
  for(const corner of corners){
    assert.ok(corner.radius>1&&corner.radius<=6,corner.id);
    // Each end of the curve sits on the edge of its own road.
    const [a,b]=corner.roads.map(id=>roads.get(id));
    assert.ok(Math.abs(edgeGap(corner.ta,a))<.3,`${corner.id} ta ${edgeGap(corner.ta,a)}`);
    assert.ok(Math.abs(edgeGap(corner.tb,b))<.3,`${corner.id} tb ${edgeGap(corner.tb,b)}`);
    // Every point of the curve is the radius away from its centre.
    for(const p of corner.arc)assert.ok(Math.abs(Math.hypot(p[0]-corner.center[0],p[1]-corner.center[1])-corner.radius)<1e-6);
  }
  // The scene draws a kerb along the curves (Bloor St W corners included).
  const returns=plan.kerbs.filter(run=>String(run.osmId).startsWith('corner:'));
  assert.ok(returns.length>150,`${returns.length} kerb returns`);
  assert.ok(plan.corners.some(c=>c.roads.some(id=>roads.get(id)?.tags?.name==='Bloor Street West')));
});

test('the place to go next is the closest one not reached yet',()=>{
  const places=[{id:'far',destination:[0,900]},{id:'near',destination:[30,40]},{id:'middle',destination:[-200,0]}],reached=new Set();
  const next=at=>closestArrival(places,id=>reached.has(id),at)?.id;
  assert.equal(next([0,0]),'near');reached.add('near');assert.equal(next([0,0]),'middle');assert.equal(next([0,880]),'far');
  reached.add('far').add('middle');assert.equal(closestArrival(places,id=>reached.has(id),[0,0]),null);
});
