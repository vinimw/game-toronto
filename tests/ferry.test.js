// V8 ferry and Centre Island (docs/specs/0074): geography, anchors, route config, state machine,
// duplicate-interaction prevention, island spawn points, shoreline collision, vessel disposal and recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWater,createSurfaces} from '../src/waterfront-geo.js';
import {latLonToLocal,localToLatLon,reprojectLocal,pointInPolygon} from '../src/geo.js';
import {ferryRegistry,ferryTerminalAt,ferryTrip,ferryMarkup,ferryDocks,crossingPath,FERRY_TERMINAL_ID,ISLAND_DOCK_ID} from '../src/ferry.js';
import {planIsland,shoreAt,dockPlan,ISLAND_PIER_LENGTH} from '../src/centre-island.js';
import {pathLength,samplePath,easeTravel,headingYaw,reversePath} from '../src/ferry-route.js';
import {createFerryTransport,FERRY_STATES,PRELOAD_AT} from '../src/ferry-transport.js';
import {createFerryVessel,VESSEL} from '../src/ferry-vessel.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=json('toronto-waterfront.json'),terrain=json('toronto-terrain.json');
const water=createWater(data,terrain.zeroMeters);
const city={waterfront:data,ground:{water}};
const registry=ferryRegistry(city);
const mainland=registry.find(t=>t.kind==='carrier'),dock=registry.find(t=>t.kind==='dock');
const island=data.island,ring=data.islands[0];
const plan=planIsland(island,ring,{contains:(x,z)=>water.contains(x,z)});
const settle=()=>new Promise(r=>setImmediate(r));

test('Toronto Islands foundation: WGS84 origin, documented box, X east / Z south',()=>{
  assert.deepEqual(data.origin,{lat:43.65235,lon:-79.465});
  const [x0,z0,x1,z1]=island.box;
  assert.deepEqual([x0,z0,x1,z1],[6650,3150,7700,4260],'documented bounding box (V9: Centreville to the east, the beach to the south)');
  // The island lies south-east of the Union area: X grows east, Z grows south.
  assert.ok(island.dock.point[0]>data.harbour.ferry.ticket[0]-400&&island.dock.point[1]>data.harbour.ferry.ticket[1]+1500);
  const wgs=localToLatLon(island.dock.point,data.origin);
  assert.ok(wgs.lat>43.61&&wgs.lat<43.63&&wgs.lon>-79.40&&wgs.lon<-79.37,'Centre Island Ferry Dock is on the island, not the mainland: '+JSON.stringify(wgs));
  const back=latLonToLocal(wgs.lat,wgs.lon,data.origin);
  assert.ok(Math.hypot(back[0]-island.dock.point[0],back[1]-island.dock.point[1])<.02,'round trip through the shared projection');
  const other={lat:43.62,lon:-79.39},there=reprojectLocal(island.dock.point,data.origin,other);
  assert.ok(Math.hypot(...reprojectLocal(there,other,data.origin).map((v,i)=>v-island.dock.point[i]))<.05,'reprojected, never copied');
  assert.ok(ring.length>200,'the real OSM shoreline, not a drawn blob');
  assert.ok(ring.some(([x,z])=>x>=x0&&x<=x1&&z>=z0&&z<=z1),'the outline lies in the box (the shoreline continues beyond it: natural boundary, not a wall)');
});

test('the island is a hole in the lake: land is not water, the shore is a boundary, the open lake is water',()=>{
  const inside=[7000,3420],lake=[7100,3200];
  assert.equal(water.contains(...inside),false,'land');
  assert.equal(water.contains(...lake),true,'lake');
  assert.ok(water.shoreDistance(...lake)>0&&water.shoreDistance(...inside)>=0);
  assert.ok(water.islands.length>=2&&water.islands.length<=24,'Middle Island, the long land from Hanlan\'s Point to Ward\'s Island, and the islets');
  for(const [name,p] of Object.entries({garden:[7121,3968],franklin:[7191,3936],beach:[7139,4118]}))assert.equal(water.contains(...p),false,name+' is land');
  assert.equal(water.contains(7150,3700),true,'the lagoon between the two is water');
  assert.equal(water.contains(7139,4235),true,'the open lake south of the beach is water');
  // Shoreline collision: walking off the island edge is blocked unless a pier carries the walker.
  const surfaces=createSurfaces(data,()=>0,water);
  const s=shoreAt(island.dock.point,ring);
  const out=[s.point[0]+s.normal[0]*12,s.point[1]+s.normal[1]*12];
  assert.equal(water.contains(...out),true);
  const onPier=[plan.anchor[0],plan.anchor[1]];
  assert.equal(surfaces.blocked(...onPier),false,'the pier is walkable');
  assert.equal(surfaces.blocked(s.point[0]+s.normal[0]*40,s.point[1]+s.normal[1]*40),true,'open water beside the pier is blocked');
});

test('terrain extends south over the islands on the same 8 m grid and datum',()=>{
  assert.equal(terrain.islandExtension.spec,'0074+0075+0076');
  // Spec 0077: Midtown's rows sit north of the V10 grid (northRows), in front of heightsCm.
  assert.equal(terrain.height,terrain.islandExtension.fromRow+terrain.islandExtension.rows+(terrain.northRows?.rows??0));
  assert.equal(terrain.heightsCm.length,terrain.width*(terrain.height-(terrain.northRows?.rows??0)));
  assert.equal(terrain.sampleSizeMeters[0],8);
  const land=terrain.islandExtension.landCells;assert.ok(land>100000,'real island and Toronto Islands land cells');
  assert.ok(city.waterfront.island.id==='centre-island');
});

test('docks: two berths, boat alongside open water, anchors on the pier, gangway from pier to boat',()=>{
  const docks=ferryDocks(city);assert.ok(docks);
  for(const d of [docks.mainland,docks.island]){
    assert.ok(water.contains(...d.berth.centre),'the boat lies on water');
    assert.ok(d.pier.walkable&&d.pier.closed);
    assert.ok(Math.hypot(d.berth.gangway.from[0]-d.berth.gangway.to[0],d.berth.gangway.from[1]-d.berth.gangway.to[1])<6,'short gangway');
    assert.ok(d.aura.halfAlong>0&&d.aura.height>2);
  }
  assert.ok(Math.hypot(plan.anchor[0]-plan.shore[0],plan.anchor[1]-plan.shore[1])<ISLAND_PIER_LENGTH);
  assert.ok(Math.hypot(plan.berth.centre[0]-island.dock.point[0],plan.berth.centre[1]-island.dock.point[1])<60,'berth at the OSM dock');
});

test('terminals: three islands are enabled (one gate each), both ends have an interaction anchor, the carrier is not interactive',()=>{
  assert.deepEqual([mainland.id,dock.id],[FERRY_TERMINAL_ID,ISLAND_DOCK_ID]);assert.equal(dock.routes[0].needsTicket,false,'the way back is included');
  const byId=Object.fromEntries(mainland.routes.map(r=>[r.id,r]));
  assert.equal(byId['centre-island'].enabled,true);
  assert.equal(byId['wards-island'].enabled,true,'V10 opens Ward\'s Island');assert.equal(byId['hanlans-point'].enabled,true,'and Hanlan\'s Point');
  assert.ok(Object.values(byId).every(r=>r.needsTicket),'every way out needs a ticket');
  assert.ok(ferryTrip(mainland,'centre-island',{loaded:()=>true}).ok);
  assert.equal(ferryTrip(mainland,'centre-island',{loaded:()=>false}).ok,false,'not while the region is not loaded');
  assert.ok(ferryTrip(mainland,'wards-island',{loaded:()=>true}).ok&&ferryTrip(mainland,'hanlans-point',{loaded:()=>true}).ok);
  assert.equal(ferryTrip(mainland,'nowhere',{loaded:()=>true}).ok,false,'no travel into a region that is not built');
  assert.equal(ferryTerminalAt([mainland,dock],mainland.anchor),null,'the carrier is not an interaction point');
  assert.equal(ferryTerminalAt([mainland,dock],dock.anchor).id,ISLAND_DOCK_ID);
  assert.equal(ferryTerminalAt([mainland,dock],[dock.anchor[0]+30,dock.anchor[1]]),null);
  const html=ferryMarkup(mainland);
  assert.match(html,/data-ferry-go="centre-island"/);assert.equal((html.match(/data-ferry-go/g)||[]).length,3);
  assert.equal(dock.routes[0].id,'toronto');assert.ok(ferryTrip(dock,'toronto',{loaded:()=>true}).ok,'return trip');
});

test('route config: one path from mainland berth to island berth, the way back is its reverse, no code per route',()=>{
  const out=mainland.routes.find(r=>r.id==='centre-island'),back=dock.routes[0];
  assert.deepEqual(out.path[0],mainland.docks.mainland.berth.centre);assert.deepEqual(out.path.at(-1),plan.berth.centre);
  assert.deepEqual(back.path,reversePath(out.path));
  assert.ok(pathLength(out.path)>1500&&pathLength(out.path)<3000,'about two kilometres across the bay');
  assert.ok(out.path.every(([x,z],i)=>i===0||i===out.path.length-1||water.contains(x,z)),'the whole crossing is over water');
  assert.ok(out.seconds>=30&&out.seconds<=120);
  const start=samplePath(out.path,0),end=samplePath(out.path,1e9);
  assert.ok(Math.hypot(start.x-out.path[0][0],start.z-out.path[0][1])<1e-6);assert.ok(Math.hypot(end.x-out.path.at(-1)[0],end.z-out.path.at(-1)[1])<1e-6);
  assert.equal(easeTravel(0),0);assert.equal(easeTravel(1),1);assert.ok(easeTravel(.5)>.49&&easeTravel(.5)<.51);
  assert.ok(Math.abs(headingYaw(0,-1))<1e-9,'the model faces -Z');
});

test('island spawn points: every arrival candidate is land, loaded-able and clear of the pier and the water',()=>{
  for(const [x,z] of out().arrival.candidates)assert.equal(water.contains(x,z),false,`land ${x},${z}`);
  const a=out().arrival;assert.ok(a.candidates.length>=10);
  assert.ok(Math.hypot(a.spawn[0]-plan.shore[0],a.spawn[1]-plan.shore[1])<15,'close to the dock');
  const b=dock.routes[0].arrival;for(const [x,z] of b.candidates)assert.equal(water.contains(x,z),false,'mainland spawn is land');
  function out(){return mainland.routes.find(r=>r.id==='centre-island');}
});

test('island content: trees on land only, none on the pier, viewing platform on the shore',()=>{
  assert.ok(plan.trees.length>=30);
  for(const t of plan.trees)assert.equal(water.contains(t.x,t.z),false);
  assert.ok(plan.viewpoint,'viewing platform planned');assert.equal(water.contains(...plan.viewpoint.centre),false,'on land');
  assert.ok(island.woods.length>0&&island.lawns.length>0);
});

const effects=log=>({
  board:async r=>log.push('board'),pose:()=>{},preload:async()=>{log.push('preload');await settle();},dock:async()=>log.push('dock'),
  disembark:async()=>log.push('disembark'),done:()=>log.push('done'),recover:async()=>log.push('recover'),visibility:h=>log.push('vis:'+h),
});
const route={id:'r',path:[[0,0],[0,1000]],seconds:10,enabled:true};

test('state machine: select → board → travel → arrive → disembark → complete → idle, destination preloaded before arrival',async()=>{
  const log=[],t=createFerryTransport({effects:effects(log)}),states=[];t.subscribe(s=>states.push(s));
  assert.equal(t.state,'idle');assert.equal(t.open({id:'a'}),true);assert.equal(t.state,'selecting');
  assert.equal((await t.start(route)).ok,true);
  for(let i=0;i<200&&t.state==='travelling';i++)t.tick(.1);
  await settle();await settle();await settle();
  t.acknowledge();
  assert.deepEqual(states,['selecting','boarding','travelling','arriving','disembarking','completed','idle']);
  assert.ok(log.indexOf('preload')<log.indexOf('dock'),'loaded before docking: never spawn into unfinished terrain');
  assert.ok(log.indexOf('dock')<log.indexOf('disembark')&&log.indexOf('disembark')<log.indexOf('done'));
  assert.equal(t.state,'idle');
});

test('duplicate interaction: a second open or start while busy is refused, and the route is not restarted',async()=>{
  const log=[],t=createFerryTransport({effects:effects(log)});
  t.open({id:'a'});assert.equal(t.open({id:'a'}),true,'re-opening the selection is harmless');
  await t.start(route);
  assert.equal(t.isBusy(),true);assert.equal(t.open({id:'a'}),false);
  assert.deepEqual(await t.start(route),{ok:false,reason:'busy'});
  assert.equal(log.filter(x=>x==='board').length,1);
  assert.equal(t.close(),false,'cannot be closed while travelling');
});

test('selection can be closed without travelling; unavailable routes never start',async()=>{
  const t=createFerryTransport({effects:effects([])});
  t.open({id:'a'});assert.equal(t.close(),true);assert.equal(t.state,'idle');
  assert.equal((await t.start({...route,enabled:false,reason:'closed'})).ok,false);
  assert.equal((await t.start({id:'x',path:[[0,0]]})).ok,false);assert.equal(t.state,'idle');
});

test('hidden page pauses the crossing; a long frame never makes the boat jump; skip still preloads',async()=>{
  const log=[],t=createFerryTransport({effects:effects(log)});t.open({id:'a'});await t.start(route);
  t.setHidden(true);t.tick(.1);assert.equal(t.progress,0,'paused');t.setHidden(false);
  t.tick(5);assert.ok(t.progress<=.11,'dt is clamped: '+t.progress);
  assert.equal(t.skip(),true);assert.ok(log.includes('preload'),'skip preloads the destination first');
  for(let i=0;i<400&&t.state==='travelling';i++)t.tick(.1);await settle();await settle();await settle();
  assert.equal(t.state,'completed');assert.ok(PRELOAD_AT>0&&PRELOAD_AT<1);
});

test('error recovery: a load or landing failure ends at a valid position, idle, ready for another trip',async()=>{
  for(const where of ['board','preload','dock','disembark']){
    const log=[],fx=effects(log);fx[where]=async()=>{throw new Error('fail '+where);};
    const t=createFerryTransport({effects:fx});t.open({id:'a'});await t.start(route);
    for(let i=0;i<300&&t.state==='travelling';i++)t.tick(.1);
    for(let i=0;i<6;i++)await settle();
    assert.equal(t.state,'idle',where);assert.ok(log.includes('recover'),where);
    assert.equal(t.open({id:'a'}),true,'usable again after '+where);
  }
});

test('the vessel: original geometry, three LODs, a wake, symmetric ends, and everything is disposed',()=>{
  const v=createFerryVessel({quality:'balanced'});
  assert.equal(v.stats.lods,3);assert.ok(v.stats.triangles>1500&&v.stats.triangles<30000,'triangles '+v.stats.triangles);
  const lod=v.root.children[0];assert.equal(lod.levels.length,3);assert.equal(v.stats.drawCalls,3);
  v.setPose({x:10,z:20,yaw:1,y:-36},1,.016,true);
  assert.equal(v.root.position.x,10);assert.ok(Math.abs(v.root.position.y+36)<.2);
  const rider=v.riderAt();assert.ok(Number.isFinite(rider.x+rider.y+rider.z));assert.ok(rider.y>-36+VESSEL.deckY-.3);
  let freed=0;const geos=[];v.root.traverse(o=>{if(o.geometry)geos.push(o.geometry);});
  for(const g of geos)g.addEventListener('dispose',()=>freed++);
  v.dispose();assert.ok(freed>=geos.length-1,'geometries released: '+freed+'/'+geos.length);
  assert.equal(v.root.parent,null);
});

test('repeated trips do not accumulate: three round trips leave the same state',async()=>{
  const log=[],t=createFerryTransport({effects:effects(log)});
  for(let k=0;k<6;k++){
    t.open({id:'a'});await t.start({...route,path:k%2?reversePath(route.path):route.path});
    for(let i=0;i<300&&t.state==='travelling';i++)t.tick(.1);
    for(let i=0;i<5;i++)await settle();t.acknowledge();assert.equal(t.state,'idle');
  }
  assert.equal(log.filter(x=>x==='board').length,6);assert.equal(log.filter(x=>x==='done').length,6);
});

// ---- Bag, ticket counter and the three gates (spec 0074, ticket revision) ----
import {ITEMS,FERRY_TICKET,addItem,removeItem,countOf,canAdd,bagRows,bagMarkup} from '../src/inventory.js';
import {createGameState} from '../src/game-state.js';
import {counterMarkup,gateMarkup,COUNTER_ID,gateId,interactionLabel} from '../src/ferry.js';
import {portalGates,ticketCounter,GATE_DESTINATIONS} from '../src/ferry-counter.js';
import {planHarbour} from '../src/toronto-harbour.js';
import {insideAura} from '../src/regions.js';

test('inventory: counts by id, a limit per item, nothing unknown, and the bag screen lists what she holds',()=>{
  const bag=[];
  assert.equal(addItem(bag,'unknown-thing'),false);
  for(let i=0;i<ITEMS[FERRY_TICKET].max;i++)assert.equal(addItem(bag,FERRY_TICKET),true);
  assert.equal(canAdd(bag,FERRY_TICKET),false);assert.equal(addItem(bag,FERRY_TICKET),false);
  assert.equal(ITEMS[FERRY_TICKET].max,1,'one ticket at a time');
  assert.equal(countOf(bag,FERRY_TICKET),1);
  assert.equal(removeItem(bag,FERRY_TICKET,9),false,'cannot spend what she does not have');assert.equal(countOf(bag,FERRY_TICKET),1);
  assert.deepEqual(bagRows(bag).map(r=>[r.item.id,r.count]),[[FERRY_TICKET,1]]);
  assert.match(bagMarkup(bag),/Island ferry ticket/);assert.match(bagMarkup([]),/Nothing here yet/);
});

test('inventory is saved with the game and survives a reload',()=>{
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const a=createGameState(storage);assert.equal(a.addItem(FERRY_TICKET),true);assert.equal(a.addItem(FERRY_TICKET),false,'at most one');
  const b=createGameState(storage);assert.equal(b.itemCount(FERRY_TICKET),1);assert.equal(b.removeItem(FERRY_TICKET),true);assert.equal(b.removeItem(FERRY_TICKET),false);
});

test('the terminal: a ticket counter, three gates west to east to the three islands, each with an aura and a route that needs a ticket',()=>{
  const counter=registry.find(t=>t.id===COUNTER_ID),gates=registry.filter(t=>t.kind==='gate');
  assert.ok(counter&&counter.kind==='counter');assert.equal(gates.length,3);
  assert.deepEqual(gates.map(g=>g.destination),[...GATE_DESTINATIONS]);
  const xs=gates.map(g=>g.anchor[0]);assert.deepEqual(xs,[...xs].sort((a,b)=>a-b),'west to east');
  for(const g of gates){
    assert.equal(g.id,gateId(g.destination));assert.equal(g.routes.length,1);assert.equal(g.routes[0].id,g.destination);
    assert.equal(g.routes[0].needsTicket,true);assert.ok(g.aura&&g.aura.height>2);assert.equal(g.carrier,FERRY_TERMINAL_ID);
    assert.equal(insideAura(g.anchor,g.aura),true,'standing in the portal');
    assert.ok(g.barrier&&g.barrier.halfX>1.2,'a barrier across the opening');
    assert.equal(g.available,true,'V10: all three routes run');
    assert.ok(Math.hypot(g.anchor[0]-g.gatePoint[0],g.anchor[1]-g.gatePoint[1])>2,'the portal is beyond the gate, not in it');
    assert.equal(ferryTerminalAt(registry,g.anchor).id,g.id);
    assert.match(interactionLabel(g),/^Gate · /);
  }
  assert.equal(ferryTerminalAt(registry,counter.anchor).id,COUNTER_ID);assert.match(interactionLabel(counter),/^Tickets · /);
  const ids=new Set(registry.map(t=>t.id));assert.equal(ids.size,registry.length,'unique ids');
  assert.match(counterMarkup('none'),/data-ticket-buy="ferry-ticket"/);
  for(const st of ['valid','outbound'])assert.ok(!/data-ticket-buy/.test(counterMarkup(st)),'no second ticket while one is held: '+st);
  assert.match(gateMarkup(gates[1]),/data-ferry-go="centre-island"/);
});

test('V10: three running routes; each arrival is on its own island, on land or on its pier, never in open water',()=>{
  const dest=Object.fromEntries(mainland.routes.map(r=>[r.id,r.arrival])),docks=mainland.docks;
  assert.deepEqual(Object.keys(docks.islands).sort(),['centre-island','hanlans-point','wards-island']);
  for(const id of ['centre-island','wards-island','hanlans-point']){
    assert.ok(dest[id]&&dest[id].candidates.length>=5,id);
    const pier=docks.islands[id].pier.points;
    for(const [x,z] of dest[id].candidates)assert.ok(!water.contains(x,z)||pointInPolygon([x,z],pier),`land or pier ${id} ${x},${z}`);
  }
  assert.ok(dest['hanlans-point'].spawn[0]<6650&&dest['wards-island'].spawn[0]>7750,'Hanlan\'s Point lies west of Centre Island and Ward\'s Island east of it');
  assert.ok(plan.corners.west&&plan.corners.east,'the plan still knows the island corners');
});

test('the harbour: the gates are open gaps in the fence (walkable) and the counter is solid',()=>{
  const plan2=planHarbour(data.harbour,{water,paths:data.paths,shore:data.shore,level:'balanced'});
  const portals=portalGates(data.harbour.ferry);
  const solid=plan2.obstacles.filter(o=>o.id.startsWith('harbour:fence')||o.id==='harbour:ticket-counter');
  for(const p of portals){
    assert.ok(!solid.some(o=>o.id.startsWith('harbour:fence')&&Math.hypot(o.x-p.x,o.z-p.z)<o.halfX+.05&&hitsAt(o,p.x,p.z)),'no fence at the open gate '+p.destination);
  }
  const c=ticketCounter(data.harbour.ferry),counter=solid.find(o=>o.id==='harbour:ticket-counter');
  assert.ok(counter&&Math.abs(counter.x-c.x)<1e-6);
  assert.ok(Math.hypot(c.stand[0]-c.x,c.stand[1]-c.z)<4&&!hitsAt(counter,c.stand[0],c.stand[1]),'the customer side is free');
  assert.equal(plan2.gates.filter(g=>g.open).length,3);
  function hitsAt(o,x,z){const dx=x-o.x,dz=z-o.z,cs=Math.cos(o.yaw),sn=Math.sin(o.yaw);return Math.abs(dx*cs-dz*sn)<=o.halfX&&Math.abs(dx*sn+dz*cs)<=o.halfZ;}
});
