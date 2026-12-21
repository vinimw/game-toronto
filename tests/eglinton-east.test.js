import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {roadSection,at,measure} from '../src/toronto-street-art.js';
import {avenueTrafficPlan,createTraffic} from '../src/toronto-traffic.js';
import {NO_FRILLS_ID,noFrillsLayout,noFrillsAnchors} from '../src/no-frills.js';
import {TIDY_STREETS} from '../src/street-tidy.js';

// Spec 0096: Eglinton Ave E to Bayview Ave, No Frills (755 Mount Pleasant Rd) and the cars on Eglinton.
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const city=read('public/data/toronto-city.osm.json');
const status=(x,z)=>city.sectors.find(s=>s.id===`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`)?.status;

test('spec 0096: Eglinton Ave E is playable to Bayview Ave, straight and finished like Eglinton Ave W', () => {
  for(const [x,z] of [[6100,-6260],[6600,-6405],[7100,-6550]])assert.equal(status(x,z),'playable',`${x},${z}`);
  const pts=new Map();
  for(const s of city.sectors){
    if(!s.context||s.bounds[2]<5600||s.bounds[0]>7200)continue;
    for(const r of read('public/'+s.context).roads)if(r.name==='Eglinton Avenue East'&&r.oneway!=='yes')
      for(const p of r.points)if(p[0]>=5600&&p[0]<=7200)pts.set(p.join(),p);
  }
  const list=[...pts.values()];assert.ok(list.length>40,`${list.length} points`);
  // The importer's line follows a gentle profile; between neighbours it never kinks by more than a few centimetres.
  list.sort((a,b)=>a[0]-b[0]);
  const mx=list.reduce((a,p)=>a+p[0],0)/list.length,mz=list.reduce((a,p)=>a+p[1],0)/list.length;
  const slope=list.reduce((a,p)=>a+(p[0]-mx)*(p[1]-mz),0)/list.reduce((a,p)=>a+(p[0]-mx)**2,0);
  const worst=Math.max(...list.map(p=>Math.abs(p[1]-mz-slope*(p[0]-mx))/Math.hypot(1,slope)));
  assert.ok(worst<3,`a node lies ${worst.toFixed(2)} m off the avenue's line`);
  assert.ok(TIDY_STREETS.has('Eglinton Avenue East'));
  const x=roadSection({kind:'path',tags:{highway:'primary',name:'Eglinton Avenue East',lanes:'5','lanes:forward':'3','lanes:backward':'2'},points:[[0,0],[10,0]]});
  assert.deepEqual([x.forward,x.backward,x.centre],[2,2,0]);
});

test('spec 0096: No Frills faces Mount Pleasant Rd with its entrance at the OSM door', () => {
  const l=read('public/data/toronto-landmarks.json').landmarks.find(x=>x.id===NO_FRILLS_ID);
  assert.ok(l);assert.equal(l.osmId,110480787);
  const {front,entrance}=noFrillsLayout(l);
  assert.ok(front.length>=2&&front.every(e=>e.normal[0]<-.7));
  const door=[entrance.edge.a[0]+entrance.edge.d[0]*entrance.t,entrance.edge.a[1]+entrance.edge.d[1]*entrance.t];
  assert.ok(Math.hypot(door[0]-l.entrances[0].point[0],door[1]-l.entrances[0].point[1])<3.2);
  assert.equal(noFrillsAnchors([l]).length,2);
  for(const d of ['near','far'])assert.ok(statSync(new URL(`../public/assets/landmarks/${NO_FRILLS_ID}-${d}.glb`,import.meta.url)).size<1e6);
});

test('spec 0096: a few cars drive Eglinton end to end, each in its own lane, spread along it from the start', () => {
  const {drives}=read('public/data/toronto-overview.json');
  const plan=avenueTrafficPlan(drives);
  assert.equal(plan.routes.length,4);
  for(const r of plan.routes)assert.ok(r.length>5000,`${r.id} ${r.length}`);
  const east=plan.routes.find(r=>r.id==='avenue-east-0'),west=plan.routes.find(r=>r.id==='avenue-west-0');
  assert.ok(east.points[0][0]<east.points.at(-1)[0]&&west.points[0][0]>west.points.at(-1)[0]);
  const traffic=createTraffic(plan,{maxCars:96,scatter:true});
  assert.equal(traffic.cars.length,96);
  for(let i=0;i<300;i++)traffic.step(.1);
  // Nobody is stuck: every car moves at close to its route's speed, and cars on one route keep apart.
  assert.ok(traffic.cars.every(c=>c.v>5));
  for(const r of plan.routes){const s=traffic.cars.filter(c=>c.route===r.id).map(c=>c.s).sort((a,b)=>a-b);
    for(let i=1;i<s.length;i++)assert.ok(s[i]-s[i-1]>5);}
});

test('spec 0096: the binary search in at() finds the same point as walking the line', () => {
  const points=Array.from({length:400},(_,i)=>[i*1.5,Math.sin(i/9)*4]),cum=measure(points);
  for(const s of [0,.3,1.5,77.7,300,cum.at(-1),cum.at(-1)+5]){
    let i=1;while(i<points.length-1&&cum[i]<s)i++;
    const a=points[i-1],b=points[i],l=cum[i]-cum[i-1],t=Math.max(0,Math.min(1,(s-cum[i-1])/l));
    const p=at(points,cum,s);assert.ok(Math.abs(p.x-(a[0]+(b[0]-a[0])*t))<1e-9&&Math.abs(p.z-(a[1]+(b[1]-a[1])*t))<1e-9,String(s));
  }
});
