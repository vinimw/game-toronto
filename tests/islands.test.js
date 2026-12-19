// V10 Toronto Islands (docs/specs/0076): the three docks, the long land from Hanlan's Point to Ward's Island, the sailing lines,
// the ticket rule on every route, and a walk across the islands on the world's own collision.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createWater,createSurfaces} from '../src/waterfront-geo.js';
import {createWaterfront} from '../src/toronto-waterfront.js';
import {torontoGround} from '../src/toronto-ground.js';
import {createObstacleGrid,polygonObstacle} from '../src/world-obstacles.js';
import {ferryRegistry,ferryTrip,ISLAND_DESTINATIONS,dockIdFor,isIslandDock,destinationOfDock,FERRY_TERMINAL_ID,ferryMarkup} from '../src/ferry.js';
import {OPEN_ROUTES,GATE_DESTINATIONS} from '../src/ferry-counter.js';
import {pathLength} from '../src/ferry-route.js';
import {createGameState} from '../src/game-state.js';
import {FERRY_TICKET} from '../src/inventory.js';
import {buyTicket,board,undoBoard,completeReturn,canBoard,canBuyTicket,ticketStatus} from '../src/ferry-ticket.js';
const memory=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};
import {pointInPolygon} from '../src/geo.js';
import {TORONTO_ARRIVALS} from '../src/toronto-objectives.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=json('toronto-waterfront.json'),city=json('toronto-city.osm.json'),terrain=json('toronto-terrain.json');
const water=createWater(data,terrain.zeroMeters);
const registry=ferryRegistry({...city,waterfront:data,ground:{water}});
const carrier=registry.find(t=>t.kind==='carrier'),docks=registry.filter(t=>t.kind==='dock');

test('geography: one OSM land from Hanlan\'s Point to Ward\'s Island, the islets, and the origin of every anchor',()=>{
  assert.deepEqual(Object.keys(data.destinations).sort(),['hanlans-point','wards-island']);
  const [land]=[data.islands[1]];
  const xs=land.map(p=>p[0]),zs=land.map(p=>p[1]);
  assert.ok(Math.min(...xs)<5000&&Math.max(...xs)>9200,'from Hanlan\'s Point to Ward\'s Island (one OSM outline, relation 1740345)');
  assert.ok(Math.min(...zs)<2200&&Math.max(...zs)>4300);
  assert.ok(data.islands.length>=10,'the islets of the lagoon are holes of the lake too: '+data.islands.length);
  for(const dest of Object.values(data.destinations)){
    assert.ok(dest.dock.point&&dest.route.points.length>5&&dest.route.osmWay,dest.id);
    assert.ok(dest.route.points[0][1]<dest.route.points.at(-1)[1],'the route runs from the mainland to the island');
    assert.ok(dest.beaches.length>=1,dest.id+' has OSM beaches');
  }
  assert.ok(data.destinations['wards-island'].bridges.length>=3,'Chippewa Avenue and the other footbridges');
  assert.ok(data.destinations['hanlans-point'].landmarks['gibraltar-point-lighthouse'],'the lighthouse is inside the Hanlan\'s Point box');
  assert.equal(terrain.islandExtension.spec,'0074+0075+0076');
  assert.ok(terrain.bboxWgs84[3]>-79.34&&terrain.bboxWgs84[0]<43.612,'terrain reaches Ward\'s Island and Gibraltar Point');
});

test('registry: three routes, three docks, each route opens its own dock and the way back is that dock\'s own reverse',()=>{
  assert.deepEqual([...OPEN_ROUTES].sort(),[...ISLAND_DESTINATIONS].sort());
  assert.deepEqual(docks.map(d=>d.id).sort(),ISLAND_DESTINATIONS.map(dockIdFor).sort());
  assert.deepEqual([...GATE_DESTINATIONS],['hanlans-point','centre-island','wards-island'],'west to east, like the islands');
  for(const id of ISLAND_DESTINATIONS){
    const route=carrier.routes.find(r=>r.id===id),dock=docks.find(d=>d.id===dockIdFor(id));
    assert.ok(route.enabled&&route.needsTicket&&route.to===dock.id&&route.region===id,id);
    assert.equal(isIslandDock(dock.id),true);assert.equal(destinationOfDock(dock.id),id);
    const back=dock.routes[0];
    assert.equal(back.needsTicket,false,'the return is part of the ticket');assert.equal(back.from,dock.id);assert.equal(back.to,FERRY_TERMINAL_ID);
    assert.deepEqual(back.path,[...route.path].reverse());
    assert.ok(ferryTrip(carrier,id,{loaded:()=>true}).ok&&ferryTrip(dock,'toronto',{loaded:()=>true}).ok);
    assert.equal(ferryTrip(carrier,id,{loaded:()=>false}).ok,false,'not while the island is loading');
    assert.ok(route.path.every(([x,z],i)=>i===0||i===route.path.length-1||water.contains(x,z)),id+': the whole crossing is over water');
    const len=pathLength(route.path);assert.ok(len>1500&&len<3200,id+' length '+Math.round(len));
  }
  assert.equal((ferryMarkup(carrier).match(/data-ferry-go/g)||[]).length,3);
  assert.equal(new Set(docks.map(d=>d.anchor.join())).size,3);
});

test('each destination has a berth on open water, its pier, a landing on it, and a different place on the map',()=>{
  const seen=[];
  for(const id of ISLAND_DESTINATIONS){
    const plan=carrier.docks.islands[id];
    assert.ok(water.contains(...plan.berth.centre),id+': the boat lies on water');
    assert.ok(water.contains(...plan.berth.approach),id+': and waits on water');
    assert.ok(plan.pier.walkable&&plan.arrival.candidates.length>=5);
    for(const p of plan.arrival.candidates)assert.ok(!water.contains(...p)||pointInPolygon(p,plan.pier.points),id+' landing '+p);
    seen.push(plan.berth.centre);
  }
  assert.ok(seen.every((p,i)=>seen.every((q,j)=>i===j||Math.hypot(p[0]-q[0],p[1]-q[1])>800)),'the three berths are on three different shores');
  const ids=new Set(TORONTO_ARRIVALS.map(a=>a.id));
  for(const id of ['hanlans-point-dock','wards-island-dock','gibraltar-point-lighthouse','wards-island-community'])assert.ok(ids.has(id)&&data.places[id],id+' on the map');
  for(const [id,p] of Object.entries(data.places))assert.equal(water.contains(...p),false,id+' is on land');
});

// ---- One ticket per round trip, on every island (spec 0075's contract, now with three routes). ----
test('tickets: the same contract on every route: one round trip, back from whichever dock, a spent ticket boards nowhere',()=>{
  for(const id of ISLAND_DESTINATIONS){
    const g=createGameState(memory());
    assert.equal(canBoard(g),false,id+': no ticket, the gate stays shut');
    assert.equal(buyTicket(g),true);assert.equal(canBuyTicket(g),false,'one at a time');
    // The gate for `id` opens and the boat leaves: the ticket stays as the way back.
    assert.equal(canBoard(g),true);assert.equal(board(g),true);assert.equal(g.itemCount(FERRY_TICKET),1);
    assert.equal(canBuyTicket(g),false,'in use: no second purchase');assert.equal(canBoard(g),false,'no second outbound trip on the same ticket');
    // The way back is from this island's own dock: it spends the ticket.
    const dock=docks.find(d=>d.destination===id);assert.equal(isIslandDock(dock.id),true);
    assert.equal(completeReturn(g),true);assert.equal(g.itemCount(FERRY_TICKET),0);assert.equal(canBoard(g),false,'denied without a new ticket');
    assert.equal(completeReturn(g),false,'idempotent');
    assert.equal(buyTicket(g),true,'a fresh purchase works');
  }
  const g=createGameState(memory());buyTicket(g);board(g);undoBoard(g);
  assert.equal(ticketStatus(g),'valid','a trip that failed to start keeps the ticket, valid');assert.equal(g.itemCount(FERRY_TICKET),1);
});

// ---- A walk across the islands. ----
const ground=torontoGround(terrain,city.terrainBox,{water:data});
const surfaces=createSurfaces(data,ground.at,water);
const wf=createWaterfront(data,{ground,water,surfaces,quality:'balanced'});
const grid=createObstacleGrid();
for(const o of wf.obstacles)grid.add(o);
const sectorDir=new URL('../public/data/toronto-context/',import.meta.url);
let buildings=0;
for(const file of readdirSync(sectorDir)){
  const m=/toronto_(\d+)_(\d+)\.json/.exec(file);if(!m)continue;
  const col=+m[1],row=+m[2];if(col<24||col>50||row<10||row>23)continue;
  const body=JSON.parse(readFileSync(new URL(file,sectorDir),'utf8'));
  for(const b of body.buildings??[]){const ring=b.points.slice(0,-1);if(ring.length>2&&ring[0][1]>2000){grid.add(polygonObstacle('b:'+b.osmId,ring,{kind:'building'}));buildings++;}}
}
const land=(x,z)=>!water.contains(x,z)||(()=>{const s=surfaces.at(x,z);return Boolean(s)&&s.kind!=='knoll';})();
const free=(x,z)=>land(x,z)&&!grid.query(x,z,.5);
test('a walk from the Centre Island dock reaches Hanlan\'s Point and Ward\'s Island, their docks, beaches, the lighthouse and Algonquin Island',()=>{
  assert.ok(buildings>300,'the cottages and other buildings of the islands are obstacles: '+buildings);
  const start=carrier.routes.find(r=>r.id==='centre-island').arrival.spawn;
  const w=4800,n=2000,e=9900,s=4600,step=2,cols=Math.ceil((e-w)/step),rows=Math.ceil((s-n)/step);
  const seen=new Uint8Array(cols*rows),idx=(x,z)=>Math.round((z-n)/step)*cols+Math.round((x-w)/step);
  const stack=[[Math.round((start[0]-w)/step),Math.round((start[1]-n)/step)]];seen[stack[0][1]*cols+stack[0][0]]=1;
  while(stack.length){
    const [i,j]=stack.pop();
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=i+di,b=j+dj;if(a<0||b<0||a>=cols||b>=rows||seen[b*cols+a])continue;
      if(free(w+a*step,n+b*step)){seen[b*cols+a]=1;stack.push([a,b]);}
    }
  }
  const reach=(x,z,r=4)=>{for(let d=0;d<=r;d++)for(let di=-d;di<=d;di++)for(let dj=-d;dj<=d;dj++){const k=idx(x,z)+dj*cols+di;if(seen[k])return true;}return false;};
  const targets={hanlansDock:docks.find(d=>d.destination==='hanlans-point').anchor,wardsDock:docks.find(d=>d.destination==='wards-island').anchor,
    hanlansStatue:data.places['hanlans-point-statue'],hanlansBeach:data.places['hanlans-point-beach'],lighthouse:[6461,4318],
    wardsCommunity:data.places['wards-island-community'],wardsBeach:data.places['wards-island-beach'],algonquin:[8453,2599],
    centreBeach:[7190,4120],centreville:[7288,3568]};
  const missed=Object.entries(targets).filter(([,p])=>!reach(...p)).map(([k])=>k);
  assert.deepEqual(missed,[],'not reachable on foot from the Centre Island dock');
  assert.ok(seen.reduce((a,v)=>a+v,0)>150000,'a continuous land, not a few islets');
});

test('flags: every mapped flagpole of the islands flies its flag (Canada, Toronto, Ontario, Progress Pride), none in the water',async()=>{
  const {flagKind,FLAG_KINDS}=await import('../src/flag-art.js');
  const {planCentreville}=await import('../src/centreville.js');
  const poles=[...planCentreville(data.island).flags,...Object.values(data.destinations).flatMap(d=>planCentreville(d).flags)];
  assert.ok(poles.length>=20,'OSM man_made=flagpole nodes of the three islands: '+poles.length);
  assert.ok(poles.some(f=>Math.hypot(f.point[0]-6095,f.point[1]-2731)<3),'the three poles at the Hanlan\'s Point dock');
  const kinds=new Set(poles.map(f=>flagKind(f.tags)));
  for(const k of ['canada','toronto','ontario'])assert.ok(kinds.has(k),k);
  assert.ok([...kinds].every(k=>FLAG_KINDS.includes(k)));
  assert.equal(flagKind({'flag:name':'Progress Pride'}),'pride');assert.equal(flagKind({}),'canada');
  for(const f of poles)assert.equal(water.contains(...f.point),false,'pole '+f.osmId+' stands on land');
});
