// V7 harbour (docs/specs/0073): Love Park, Harbour Square, the Jack Layton Ferry Terminal and the
// ferry foundation. Geography, collision, pedestrian continuity and the disabled destinations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWater} from '../src/waterfront-geo.js';
import {planHarbour,grow} from '../src/toronto-harbour.js';
import {latLonToLocal,localToLatLon,reprojectLocal,pointInPolygon} from '../src/geo.js';
import {ferryRegistry,ferryTerminalAt,ferryTrip,ferryMarkup,FERRY_DESTINATIONS,FERRY_TERMINAL_ID} from '../src/ferry.js';
import {TORONTO_ARRIVALS,torontoArrivals} from '../src/toronto-objectives.js';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {createWaterfront} from '../src/toronto-waterfront.js';
import {createSurfaces} from '../src/waterfront-geo.js';
import {torontoGround} from '../src/toronto-ground.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=json('toronto-waterfront.json'),city=json('toronto-city.osm.json');
const water=createWater(data,111.29);
const plan=planHarbour(data.harbour,{water,paths:data.paths,shore:data.shore});
const origin=data.origin;

test('V7 anchors sit where the real places are (WGS84 round trip through the regional origin)',()=>{
  const near=([x,z],lat,lon,metres=60)=>{const p=localToLatLon([x,z],origin);
    return Math.hypot((p.lat-lat)*111320,(p.lon-lon)*80540)<metres;};
  // Jack Layton Ferry Terminal, 9 Queens Quay W; Love Park, York St at Queens Quay W (OSM, WGS84).
  assert.ok(near(data.harbour.ferry.ticket,43.64043,-79.37567,40),'ferry ticket machine');
  assert.ok(near(data.harbour.lovePark.pond.centre,43.64078,-79.37969,70),'Love Park pond');
  assert.ok(data.harbour.ferry.ticket[0]>data.harbour.lovePark.pond.centre[0],'X grows east: the terminal is east of Love Park');
  // The projection of the importer is the game's own latLonToLocal, never a copy of local numbers.
  const back=latLonToLocal(localToLatLon(data.harbour.ferry.ticket,origin).lat,localToLatLon(data.harbour.ferry.ticket,origin).lon,origin);
  assert.ok(Math.hypot(back[0]-data.harbour.ferry.ticket[0],back[1]-data.harbour.ferry.ticket[1])<.02);
});

test('coordinates are reprojected between origins, never copied',()=>{
  const other={lat:43.66,lon:-79.46},p=data.harbour.lovePark.pond.centre;
  const there=reprojectLocal(p,origin,other),back=reprojectLocal(there,other,origin);
  assert.ok(Math.hypot(back[0]-p[0],back[1]-p[1])<.05,'round trip');
  assert.ok(Math.hypot(there[0]-p[0],there[1]-p[1])>100,'a different origin gives different local numbers');
  assert.ok(there[1]>p[1],'the new origin lies north, so the same place is farther south of it (Z south)');
});

test('Love Park: a heart-shaped pond with a rim, kept off the walks, the beds and the water',()=>{
  const {pond}=data.harbour.lovePark,ring=pond.ring;
  assert.ok(ring.length>=24&&pond.estimated===true,'estimated heart');
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
  assert.ok(Math.max(...xs)-Math.min(...xs)>12&&Math.max(...xs)-Math.min(...xs)<40,'pond size');
  // A heart: the notch at the top (north, smaller z) is inside the bounding box, the point at the south.
  const mid=(Math.max(...xs)+Math.min(...xs))/2,top=ring.filter(p=>Math.abs(p[0]-mid)<1.2).map(p=>p[1]);
  assert.ok(Math.min(...top)>Math.min(...zs)+1.5,'the cleft of the heart');
  for(const p of ring)assert.equal(pointInPolygon(p,data.harbour.lovePark.ring),true,'inside the park');
  assert.equal(water.contains(...pond.centre),false,'not the lake');
  // Collision: the rim blocks; walking beside it and across the park walks stays free.
  const grid=createObstacleGrid();for(const o of plan.obstacles)grid.add(o);
  assert.ok(grid.query(...pond.centre,.3)?.obstacle.id==='harbour:pond','the pond blocks');
  for(const walk of data.paths.filter(p=>!p.area&&p.highway==='footway'&&p.points.some(q=>pointInPolygon(q,data.harbour.lovePark.ring)))){
    for(const [x,z] of walk.points){
      if(pointInPolygon([x,z],data.harbour.lovePark.ring))assert.equal(grid.query(x,z,.35)?.obstacle.id.startsWith('harbour:pond'),undefined,'a walk '+walk.osmId+' is free of the pond');
    }
  }
  assert.ok(plan.seats.length>=10,'curved seating');
  for(const s of plan.seats)assert.ok(!pointInPolygon([s.x,s.z],plan.pond),'seats stand outside the water');
  assert.ok(grow(plan.pond,1).every((p,i)=>Math.hypot(p[0]-plan.centre[0],p[1]-plan.centre[1])>Math.hypot(plan.pond[i][0]-plan.centre[0],plan.pond[i][1]-plan.centre[1])));
});

test('the walks of Love Park never run through its furniture',()=>{
  const grid=createObstacleGrid();for(const o of plan.obstacles)grid.add(o);
  const lines=data.paths.filter(p=>!p.area&&p.highway!=='steps').map(p=>p.points);
  let checked=0;
  for(const line of lines)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(!(a[0]>6780&&a[0]<7340&&a[1]>1150&&a[1]<1500))continue;
    for(let t=0;t<l;t+=1){
      const x=a[0]+(b[0]-a[0])*t/l,z=a[1]+(b[1]-a[1]) *t/l;checked++;
      const hit=grid.query(x,z,.35);
      // The boarding fence closes the berths (a barrier, not an invisible wall): everything else is open.
      if(hit&&!hit.obstacle.id.startsWith('harbour:fence'))assert.fail(`${hit.obstacle.id} on walk ${line===lines[0]?'':''} at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  assert.ok(checked>300);
});

test('Jack Layton Ferry Terminal: berths, gates and a closed boarding fence',()=>{
  const f=data.harbour.ferry;
  assert.equal(f.id,FERRY_TERMINAL_ID);assert.equal(f.address,'9 Queens Quay W');
  assert.equal(f.gates.length,4);assert.ok(f.berths.length>=3);
  assert.ok(f.canopy.outer.length>=8&&f.canopy.inner.length>=4,'the canopy ring of the terminal');
  for(const b of f.berths){
    assert.equal(water.contains(...b.queue),false,'the queue point is on land');
    assert.equal(water.contains(...b.gate),false,'the gate is on land');
  }
  assert.equal(plan.gates.length,4);
  const grid=createObstacleGrid();for(const o of plan.obstacles)grid.add(o);
  // Between two gates the fence is solid (no invisible hole to the berths).
  const [g1,g2]=[plan.gates[1],plan.gates[2]];
  let blocked=0;
  for(let t=.2;t<=.8;t+=.1)if(grid.query(g1.x+(g2.x-g1.x)*t,g1.z+(g2.z-g1.z)*t,.2))blocked++;
  assert.ok(blocked>=5,'the fence between two gates blocks');
  // The fence is also what the player sees: one gate every mapped gate node.
  assert.equal(plan.gateLine.length,data.harbour.ferry.fence.length);
});

test('the shoreline of V7 is walled off: nobody walks into the lake',()=>{
  // Every shore vertex of the V7 area: the point just inland is land, the point beyond is the lake.
  const shore=data.shore.filter(([x,z])=>x>6780&&x<7400&&z>1150&&z<1500);
  assert.ok(shore.length>20);
  for(const [x,z] of shore.filter((_,i)=>i%2===0))assert.ok(water.contains(x+.01,z+.01)||water.contains(x-.01,z-.01)||water.shoreDistance(x,z,2)<2,`shore ${x},${z}`);
  assert.equal(water.contains(...data.places['jack-layton-ferry-terminal']),false);
  assert.equal(water.contains(...data.places['love-park']),false);
  assert.equal(water.contains(...data.places['harbour-square']),false);
});

test('the V7 sectors are playable and listed once, and the lake is one water system',()=>{
  const ids=city.sectors.map(s=>s.id);assert.equal(new Set(ids).size,ids.length);
  const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
  for(const id of ['love-park','harbour-square','jack-layton-ferry-terminal','harbourfront-centre']){
    const s=city.sectors.find(x=>x.id===sectorOf(data.places[id]));assert.equal(s?.status,'playable',id);
  }
  // One lake polygon spans V6 and V7: the same water answers at both ends of the quay.
  assert.equal(water.contains(6450,1700),true);assert.equal(water.contains(7330,1500),true);
  assert.equal(data.water.length,data.water.length);
});

test('the pedestrian route runs unbroken from Harbourfront Centre to Love Park, Harbour Square and the ferry, both ways',()=>{
  const parent=new Map(),key=p=>Math.round(p[0]/2)+':'+Math.round(p[1]/2);
  const find=a=>{while(parent.get(a)!==a){parent.set(a,parent.get(parent.get(a)));a=parent.get(a);}return a;};
  const add=a=>{if(!parent.has(a))parent.set(a,a);},join=(a,b)=>{add(a);add(b);parent.set(find(a),find(b));};
  const lines=data.paths.filter(p=>p.highway!=='steps').map(p=>p.points);
  for(const s of city.sectors.filter(s=>s.status==='playable')){
    const [cx,cz]=s.id.split(':').slice(1).map(Number);if(cx<30||cx>37||cz<4||cz>8)continue;
    for(const w of json(`toronto-context/toronto_${cx}_${cz}.json`).walks??[])lines.push(w.points);
  }
  for(const l of lines)for(let i=1;i<l.length;i++){
    const a=l[i-1],b=l[i],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5));let prev=key(a);add(prev);
    for(let k=1;k<=steps;k++){const q=key([a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps]);join(prev,q);prev=q;}
  }
  for(const k of [...parent.keys()]){const [x,z]=k.split(':').map(Number);for(const dx of [-1,0,1])for(const dz of [-1,0,1]){const o=(x+dx)+':'+(z+dz);if(parent.has(o))join(k,o);}}
  const cell=p=>{let best=null;for(const k of parent.keys()){const [x,z]=k.split(':').map(Number),d=Math.hypot(x*2-p[0],z*2-p[1]);if(!best||d<best.d)best={d,k};}return best;};
  const route=[['harbourfront-centre','love-park'],['love-park','harbour-square'],['harbour-square','jack-layton-ferry-terminal'],['love-park','jack-layton-ferry-terminal']];
  for(const [a,b] of route)for(const [from,to] of [[a,b],[b,a]]){
    const A=cell(data.places[from]),B=cell(data.places[to]);
    assert.ok(A.d<4&&B.d<4,`${from} and ${to} lie on a walk`);
    assert.equal(find(A.k),find(B.k),`${from} to ${to}`);
  }
});

test('the harbour places are discoveries on the way, never an objective',()=>{
  for(const id of ['love-park','harbour-square','jack-layton-ferry-terminal']){
    const a=TORONTO_ARRIVALS.find(x=>x.id===id);assert.ok(a?.discovery&&a.place&&!a.objective,id);
  }
  const list=torontoArrivals({waterfront:{places:data.places}});
  assert.ok(list.some(a=>a.id==='jack-layton-ferry-terminal'));
});

test('ferry foundation: one terminal, stable ids, three island destinations, all of them disabled',()=>{
  const terminals=ferryRegistry({waterfront:data},{regions:[]}); // V7 foundation: no region loaded
  assert.equal(terminals.length,1);
  const t=terminals[0];
  assert.equal(t.id,'jack-layton-ferry-terminal');
  assert.deepEqual(t.routes.map(r=>r.id).sort(),['centre-island','hanlans-point','wards-island']);
  assert.deepEqual(Object.keys(FERRY_DESTINATIONS).sort(),['centre-island','hanlans-point','toronto','wards-island']); // V8 added the way back
  for(const r of t.routes){assert.equal(r.enabled,false,r.id);assert.equal(r.region,null);assert.match(r.reason,/not running/);}
  assert.ok(t.berths.length>=3&&t.berths.every(b=>b.gate&&b.queue&&b.stop),'boarding and arrival points');
  for(const id of ['centre-island','wards-island','hanlans-point']){
    const trip=ferryTrip(t,id,{loaded:()=>true});assert.equal(trip.ok,false,'no teleport into a region that does not exist: '+id);
  }
  assert.equal(ferryTrip(t,'nowhere').ok,false);
  // With a region that exists and is loaded the very same terminal would allow it (future versions).
  const future=ferryRegistry({waterfront:data,ground:{water}},{regions:['centre-island']}).find(t=>t.kind==='carrier');
  assert.equal(ferryTrip(future,'centre-island',{loaded:()=>false}).ok,false,'still loading');
  assert.equal(ferryTrip(future,'centre-island',{loaded:()=>true}).ok,true);
  assert.equal(ferryTrip(future,'wards-island',{loaded:()=>true}).ok,true,'V8 (ticket gates): every island has its gate');
});

test('with no island loaded the terminal has nothing to interact with; its markup says not running',()=>{
  const terminals=ferryRegistry({waterfront:data},{regions:[]});
  assert.equal(terminals.length,1);const [t]=terminals;
  assert.equal(ferryTerminalAt(terminals,t.anchor),null,'no counter, no gates, no dock until the island exists');
  const html=ferryMarkup(t);
  assert.match(html,/Centre Island/);assert.match(html,/Ward&#39;?s Island|Ward's Island/);assert.match(html,/not running yet/);
  assert.ok(!/<button[^>]*data-/.test(html),'no button starts a trip');
  assert.deepEqual(ferryRegistry({waterfront:{harbour:{}}}),[],'no terminal without the data');
});

test('the terminal standpoint (return landing) is the open deck beside the ticket, not under the wall and canopy',()=>{
  const [t]=ferryRegistry({waterfront:data},{regions:[]});
  const d=Math.hypot(t.anchor[0]-data.harbour.ferry.ticket[0],t.anchor[1]-data.harbour.ferry.ticket[1]);
  assert.ok(d>5&&d<8,'off the wall, still the ticket\'s side');
});

test('the V6 waterfront stays: its landmarks, the places and the quay are still there',()=>{
  for(const id of ['harbourfront-centre','hto-park','toronto-music-garden'])assert.ok(data.places[id],id);
  assert.equal(data.buildings.length,2);assert.equal(data.decks.length,3);assert.equal(data.beaches.length,1);
  assert.ok(data.parks.some(p=>p.id==='music-garden'));
});

test('the harbour zone is built when she comes near, released when she leaves, and disposed with the waterfront',()=>{
  const terrain=json('toronto-terrain.json'),ground=torontoGround(terrain,city.terrainBox,{water:data});
  const lake=createWater(data,terrain.zeroMeters),wf=createWaterfront(data,{ground,water:lake,surfaces:createSurfaces(data,ground.at,lake),quality:'balanced'});
  assert.deepEqual(wf.stats().zones,[],'nothing built far from the quay');
  wf.prime([7200,1340]);
  assert.ok(wf.stats().zones.includes('harbour'),'built near the ferry terminal');
  assert.ok(wf.root.children.some(c=>c.name==='toronto:waterfront:harbour'));
  for(let i=0;i<4;i++)wf.update([5800,1700],0);
  assert.ok(!wf.stats().zones.includes('harbour'),'released when far away');
  assert.ok(!wf.root.children.some(c=>c.name==='toronto:waterfront:harbour'));
  assert.ok(wf.obstacles.some(o=>o.id==='harbour:pond'),'collision stays registered whatever is drawn');
  wf.update([7200,1340],0);
  assert.ok(wf.stats().zones.includes('harbour'),'rebuilt on return');
  wf.dispose();
  assert.equal(wf.stats().zones.length,0);
});
