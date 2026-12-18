// V6 waterfront (docs/specs/0068): lake, shore, walkable decks and bridges, elevated Gardiner,
// sector manifest and discoveries.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWater,createSurfaces,waveLift} from '../src/waterfront-geo.js';
import {deckProfiles,extendOpenEnds,deckSurface,deckWalker,ENTRY,DECK_HEIGHT,isElevatedRoad} from '../src/toronto-gardiner.js';
import {quayTrafficPlan,createTraffic} from '../src/toronto-traffic.js';
import {kerbsOffTracks} from '../src/toronto-corridor.js';
import {torontoGround,regradeStreets} from '../src/toronto-ground.js';
import {TORONTO_ARRIVALS} from '../src/toronto-objectives.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=json('toronto-waterfront.json'),city=json('toronto-city.osm.json');
const water=createWater(data,111.29),flat=()=>0;
const surfaces=createSurfaces(data,flat,water);

test('the lake sits at its level and keeps land dry',()=>{
  assert.ok(Math.abs(water.level-(75-111.29))<1e-9);
  assert.equal(water.contains(6450,1700),true);      // open lake
  assert.equal(water.contains(6224,1081),false);     // CN Tower entrance
  for(const [id,point] of Object.entries(data.places))assert.equal(water.contains(...point),false,id);
});

test('nobody walks on open water, but decks and bridges carry over it',()=>{
  assert.equal(surfaces.blocked(6450,1700),true);
  const bridges=surfaces.list.filter(s=>s.kind==='bridge');
  assert.ok(bridges.length>=3,'the Peter Street slip footbridges');
  // Along every bridge line the walk is never blocked, and its height never jumps.
  for(const path of data.paths.filter(p=>bridges.some(b=>b.id==='bridge:'+p.osmId))){
    let last=null;
    for(let i=1;i<path.points.length;i++)for(let t=0;t<=1;t+=.05){
      const x=path.points[i-1][0]+(path.points[i][0]-path.points[i-1][0])*t,z=path.points[i-1][1]+(path.points[i][1]-path.points[i-1][1])*t;
      assert.equal(surfaces.blocked(x,z),false,`${path.osmId} at ${x.toFixed(1)},${z.toFixed(1)}`);
      const y=surfaces.height(x,z);if(last!==null&&y!==null)assert.ok(Math.abs(y-last)<.3);if(y!==null)last=y;
    }
  }
});

test('the WaveDecks rise from the quay without steps',()=>{
  for(const id of ['simcoe','spadina','rees']){
    assert.equal(waveLift(id,0,1),0);assert.equal(waveLift(id,1,1),0);assert.equal(waveLift(id,.3,0),0);
    let last=0;
    for(let s=0;s<=1;s+=.005){const y=waveLift(id,s,1);assert.ok(Math.abs(y-last)<.2,id);last=y;}
  }
  assert.equal(surfaces.list.filter(s=>s.kind==='deck').length,3);
});

test('the shore raises land above the lake and drops the bed under it',()=>{
  const ground=torontoGround(json('toronto-terrain.json'),city.terrainBox,{water:data});
  for(const [x,z] of data.shore){
    if(x<5600||x>6900)continue;
    assert.ok(ground.at(x,z-12)>water.level,`land north of ${x},${z}`);
  }
  assert.ok(ground.at(6450,1760)<water.level);
});

test('Queens Quay has cars both ways, on the right, from end to end',()=>{
  const plan=quayTrafficPlan(data.drives);
  assert.deepEqual(plan.routes.map(r=>r.id),['quay-east','quay-west']);
  const [east,west]=plan.routes;
  assert.ok(east.points.at(-1)[0]-east.points[0][0]>1700,'eastbound crosses the whole waterfront');
  assert.ok(west.points[0][0]-west.points.at(-1)[0]>1700,'westbound too');
  const traffic=createTraffic(plan,{maxCars:24});
  for(let i=0;i<2400;i++)traffic.step(.1);
  assert.ok(traffic.cars.length>8,String(traffic.cars.length));
  // At the same x on the two-way stretch, eastbound runs south of westbound (right-hand traffic).
  const zAt=(route,x)=>route.points.reduce((a,b)=>Math.abs(b[0]-x)<Math.abs(a[0]-x)?b:a)[1];
  assert.ok(zAt(east,6450)>zAt(west,6450)+2);
});

test('no kerb is left on the streetcar tracks, and junctions are mapped',()=>{
  const tracks=[{points:[[0,0],[100,0]]}];
  const run=(side,...points)=>({side,points:points.map(([x,z])=>({x,z,nx:1,nz:0}))});
  const out=kerbsOffTracks([run(1,[50,-20],[50,20]),run(0,[10,-3],[12,0],[14,3]),run(-1,[0,9],[9,9])],tracks);
  assert.equal(out.length,3);
  assert.ok(out.every(run=>run.points.every(({z})=>Math.abs(z)>=2.2)));
  assert.ok(data.junctions.some(([x,z])=>Math.hypot(x-5503,z-1751)<3),'Dan Leckie Way');
});

test('the Gardiner is raised, and only motorway ways are',()=>{
  assert.equal(isElevatedRoad({highway:'motorway_link'}),true);
  assert.equal(isElevatedRoad({highway:'primary'}),false);
  const ways=[{ends:[1,2],link:false,points:[[6000,1300],[6500,1300]]},{ends:[2,3],link:true,points:[[6500,1300],[6800,1300]]}];
  const profiles=deckProfiles(ways);
  const heights=JSON.stringify(profiles,(k,v)=>v instanceof Map?[...v]:v);
  assert.ok(heights.includes(String(DECK_HEIGHT)));
  assert.ok(data.gardiner.length>0);
});

test('every ramp reaches the ground and continues to its street; no carriageway stops in mid-air',()=>{
  const {gardiner,ramps}=data,ways=extendOpenEnds(gardiner,ramps),profiles=deckProfiles(ways,ramps);
  const uses=new Map();
  for(const way of [...ways,...ramps])for(const id of way.ends)uses.set(id,(uses.get(id)??0)+1);
  ways.forEach((way,k)=>way.ends.forEach((id,i)=>{
    if(uses.get(id)!==1||String(id).startsWith('run-out:'))return;
    assert.ok(way.link,`main carriageway ${way.osmId} ends in the air`);
    assert.ok(profiles[k].at(i?-1:0)<.2,`ramp ${way.osmId} stops ${profiles[k].at(i?-1:0)} m up`);
  }));
  // The ramp she found ending over the grass carries on along the ground (OSM 34398664).
  assert.ok(ramps.some(r=>r.osmId===34398664));
});

test('the Spadina bridge crosses the rail cutting instead of dropping into it',()=>{
  const ground=torontoGround(json('toronto-terrain.json'),city.terrainBox??city.context,{underpasses:city.underpasses??[],cutWalls:city.cutWalls??[],water:data});
  const spadina=data.spans.find(s=>s.name==='Spadina Avenue bridge').ways.find(w=>w.osmId===22689354);
  const [a,b]=[spadina.points[0],spadina.points.at(-1)];
  let previous=null,dip=0;
  for(let k=0;k<=50;k++){
    const x=a[0]+(b[0]-a[0])*k/50,z=a[1]+(b[1]-a[1])*k/50,y=ground.at(x,z);
    if(previous!==null)assert.ok(Math.abs(y-previous)<.6,`step of ${y-previous} m`);
    previous=y;dip=Math.max(dip,y-ground.land(x,z));
  }
  assert.ok(dip>6,'the cutting is still under the deck');
});

test('waterfront sectors are listed once and playable, and discoveries never change the objective',()=>{
  assert.equal(city.waterfront.file,'data/toronto-waterfront.json');
  const ids=city.sectors.map(s=>s.id);
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ['toronto:28:8','toronto:30:8','toronto:32:7'])assert.equal(city.sectors.find(s=>s.id===id)?.status,'playable',id);
  for(const id of ['harbourfront-centre','hto-park','toronto-music-garden']){
    const arrival=TORONTO_ARRIVALS.find(a=>a.id===id);
    assert.equal(arrival.discovery,true);assert.ok(data.places[id]);
  }
});

test('she climbs a ramp from the ground, is held between its parapets and walks back down',()=>{
  // A 100 m ramp going east, 3.6 m wide each side, rising 7% from the ground.
  const segments=Array.from({length:10},(_,i)=>({a:[i*10,0],u:[1,0],len:10,half:3.6,ya:i*.7,yb:(i+1)*.7,la:i*.7,lb:(i+1)*.7}));
  const walker=deckWalker(deckSurface(segments));
  const free=()=>true,inside=()=>true;
  assert.equal(walker.stand(-2,0,0),0,'off the deck she stands on the ground');
  assert.ok(Math.abs(walker.stand(.2,0,0)-.014)<1e-9,'she steps on where the deck meets the ground');
  assert.ok(walker.on);
  for(let x=1;x<=95;x+=1)walker.stand(x,0,0);
  assert.ok(Math.abs(walker.stand(96,0,0)-96*.07)<.02,'the deck climbs at 7%');
  assert.equal(walker.walk(96,2.8,.35,free,inside),true,'inside the parapets');
  assert.equal(walker.walk(96,3.0,.35,free,inside),false,'the parapet holds her in');
  for(let x=95;x>=1;x-=1)walker.stand(x,0,0);
  assert.ok(walker.stand(.3,0,0)<=ENTRY);
  assert.equal(walker.stand(-3,0,0),0,'and she steps off at the ground');
  assert.ok(!walker.on);
  // Under a high part of the deck she keeps walking on the ground.
  assert.equal(walker.stand(80,0,0),0);
  assert.ok(!walker.on);
  assert.equal(walker.walk(80,2,.35,free,inside),true);
  // A jump (a teleport) never lands her on the deck from the air.
  walker.stand(.2,0,0);walker.stand(60,50,0);
  assert.ok(!walker.on);
});

test('a street has no cross slope: its median and verges take the street\'s own level',()=>{
  // A 9 × 9 grid of 8 m cells; a mound (1.5 m) lies on the east-west street at z = 32.
  const width=9,height=9,zero=0,heightsCm=Array.from({length:width*height},(_,k)=>{const c=k%width,r=(k-c)/width;return 10000+(r===4?150:0)+(r===3||r===5?60:0)+c*2;});
  const data={heightsCm,zeroMeters:zero};
  const terrain={width,height,xAt:c=>c*8,zAt:r=>r*8,at:(x,z)=>{const c=Math.min(width-2,Math.floor(x/8)),r=Math.min(height-2,Math.floor(z/8));const g=(i,j)=>heightsCm[j*width+i]/100;const u=x/8-c,v=z/8-r;return g(c,r)*(1-u)*(1-v)+g(c+1,r)*u*(1-v)+g(c,r+1)*(1-u)*v+g(c+1,r+1)*u*v;}};
  regradeStreets(terrain,data,[{highway:'secondary',points:[[0,32],[64,32]]},{highway:'footway',points:[[0,0],[64,0]]},{highway:'secondary',bridge:true,points:[[0,64],[64,64]]}]);
  const row=r=>heightsCm.slice(r*width,r*width+width);
  const along=row(4),spread=Math.max(...along)-Math.min(...along);
  assert.ok(spread<40,'the street\'s row is level along its length');
  for(const r of [3,5])assert.ok(Math.abs(row(r)[4]-along[4])<=1,'the verge takes the street level');
  assert.ok(row(0).every((v,c)=>v===10000+c*2),'a footway is left alone');
  assert.ok(row(8).every((v,c)=>v===10000+c*2),'a bridge is left alone');
  assert.ok(row(1)[4]>=10000&&row(1)[4]<=heightsCm[1*width+4]+1,'beyond the verge the terrain stays');
});
