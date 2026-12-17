// V6 waterfront (docs/specs/0068): lake, shore, walkable decks and bridges, elevated Gardiner,
// sector manifest and discoveries.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWater,createSurfaces,waveLift} from '../src/waterfront-geo.js';
import {deckProfiles,DECK_HEIGHT,isElevatedRoad} from '../src/toronto-gardiner.js';
import {quayTrafficPlan,createTraffic} from '../src/toronto-traffic.js';
import {kerbsOffTracks} from '../src/toronto-corridor.js';
import {torontoGround} from '../src/toronto-ground.js';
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
