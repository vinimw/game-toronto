// Spec 0211: the hot dog stand at the High Park gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTS,EFFECTS,PRICES,createEconomy} from '../src/economy.js';
import {createGameState} from '../src/game-state.js';
import {SHOPS,validateShops,resolveShops,shopAction,nearestShop} from '../src/shops.js';
import {hotDogStandAnchors,hotDogStandObstacles} from '../src/hot-dog-stand.js';

const memory=()=>{const s=new Map();return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v)};};

test('a hot dog costs $2 and gives the 10 minute speed boost',()=>{
  assert.equal(PRICES.hotDog,2);assert.equal(PRODUCTS['hot-dog'].price,2);
  const e=EFFECTS[PRODUCTS['hot-dog'].effect];
  assert.equal(e.multiplier,2);assert.equal(e.seconds,600);
  const gs=createGameState(memory()),clock={t:1e6},eco=createEconomy(gs,{now:()=>clock.t});
  const before=eco.balance(),r=eco.purchase({eventId:'a',locationId:'hot-dog-stand',productId:'hot-dog'});
  assert.equal(r.ok,true);assert.equal(eco.balance(),before-2);
  assert.equal(eco.speedFactors().walk,2);
  clock.t+=599_000;assert.equal(eco.speedFactors().walk,2);
  clock.t+=2_000;assert.equal(eco.speedFactors().walk,1);
});

test('the stand is a one-product shop at a real anchor, buyable straight from the action key',()=>{
  assert.deepEqual(validateShops(),[]);
  const placed=resolveShops(hotDogStandAnchors()),stand=placed.find(p=>p.shop.id==='hot-dog-stand');
  assert.ok(stand);assert.equal(shopAction(stand.shop).label,'Buy hot dog ($2)');
  assert.equal(nearestShop(placed,stand.at)?.shop.id,'hot-dog-stand');
  const [o]=hotDogStandObstacles();assert.ok(Math.hypot(o.x-stand.at[0],o.z-stand.at[1])>o.halfZ,'she stands outside the cart');
});

test('six carts: each is a shop with its own anchor, a map place and a real spot on a path',async()=>{
  const {STANDS,hotDogStandAnchors,hotDogStandPlaces}=await import('../src/hot-dog-stand.js');
  assert.equal(STANDS.length,6);assert.equal(new Set(STANDS.map(s=>s.id)).size,6);
  const placed=resolveShops(hotDogStandAnchors());
  assert.equal(placed.filter(p=>p.shop.products[0]==='hot-dog').length,6);
  assert.equal(hotDogStandPlaces().length,6);
  const {readFileSync}=await import('node:fs'),park=JSON.parse(readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url)));
  const paths=park.features.filter(f=>f.kind==='path');
  const gap=([x,z])=>Math.min(...paths.flatMap(f=>f.points.slice(1).map((b,i)=>{const a=f.points[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z);})));
  for(const s of STANDS)assert.ok(gap([s.x,s.z])<7,`${s.id} stands beside a path: ${gap([s.x,s.z]).toFixed(1)} m`);
  for(let i=0;i<STANDS.length;i++)for(let j=i+1;j<STANDS.length;j++)assert.ok(Math.hypot(STANDS[i].x-STANDS[j].x,STANDS[i].z-STANDS[j].z)>60,'carts are spread out');
});

test('three delivery points in High Park: one beside the first cart, routes on the park network, a job survives leaving the park',async()=>{
  const {PARK_JOB_POINTS,ALL_JOB_POINTS,MIN_JOB_METRES,MAX_JOB_METRES}=await import('../src/job-points.js');
  const {PARK_JOB_ROUTES}=await import('../src/park-job-routes.js'),{JOB_ROUTES}=await import('../src/job-routes.js'),{createJobs}=await import('../src/delivery-jobs.js');
  assert.equal(PARK_JOB_POINTS.length,3);
  const first=hotDogStandAnchors()[0].position,near=PARK_JOB_POINTS[0].xz;
  const d=Math.hypot(first[0]-near[0],first[1]-near[1]);assert.ok(d>2*3.2+1&&d<14,'the first point is beside the first cart: '+d);
  for(const a of PARK_JOB_POINTS)for(const b of PARK_JOB_POINTS)if(a!==b){const m=PARK_JOB_ROUTES[a.id][b.id];assert.ok(m>=MIN_JOB_METRES&&m<=MAX_JOB_METRES,`${a.id}>${b.id} ${m}`);}
  const gs=createGameState(memory()),eco=createEconomy(gs),routes={...JOB_ROUTES,...PARK_JOB_ROUTES};
  const park=createJobs(gs,eco,{positions:Object.fromEntries(PARK_JOB_POINTS.map(p=>[p.id,p.xz])),points:ALL_JOB_POINTS,routes});
  assert.equal(park.markers().length,3);
  const id=PARK_JOB_POINTS[0].id;assert.equal(park.accept(id).ok,true);
  const city=createJobs(gs,eco,{positions:{'high-park-station':[0,0]},points:ALL_JOB_POINTS,routes});
  assert.equal(city.reconcile(),null,'the park job is kept in the city');assert.ok(city.active());assert.deepEqual(city.markers(),[]);
  const again=createJobs(gs,eco,{positions:Object.fromEntries(PARK_JOB_POINTS.map(p=>[p.id,p.xz])),points:ALL_JOB_POINTS,routes});
  const receiver=again.active().receiverId,reward=again.active().reward,before=eco.balance();assert.equal(again.deliver(receiver).ok,true);assert.equal(eco.balance(),before+reward);
});
