import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {nearSegment} from '../src/geo.js';
import {roadSection} from '../src/toronto-street-art.js';
import {trafficPlan,createTraffic} from '../src/toronto-traffic.js';

// Spec 0116: cars along the whole of Bloor St, fewer than on Yonge St and Sheppard Ave.
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const {bloorDrives}=read('public/data/toronto-overview.json');
const world=prepareTorontoCity(read('public/data/toronto-city.osm.json'));
const short=trafficPlan(world);
world.city.overview={bloorDrives};
const plan=trafficPlan(world),byId=id=>plan.routes.find(r=>r.id===id);
const mainline=c=>c.route==='bloor-b'||c.route.startsWith('bloor-a');

test('spec 0116: the two Bloor routes run from one end of the map to the other without a jump', () => {
  const west=byId('bloor-a'),east=byId('bloor-b');
  for(const r of [west,east])assert.ok(r.length>7000,`${r.id} ${r.length}`);
  assert.ok(west.points[0][0]>6500&&west.points.at(-1)[0]<-700);
  assert.ok(east.points[0][0]<-700&&east.points.at(-1)[0]>6500);
  for(const r of plan.routes)for(let i=1;i<r.points.length;i++)
    assert.ok(Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])<.8,`${r.id} at ${r.points[i]}`);
  assert.deepEqual(plan.parked,short.parked,'the parked cars stay where they were');
  assert.deepEqual(plan.routes.map(r=>r.id),short.routes.map(r=>r.id),'the turns at High Park Ave are kept');
});

test('spec 0116: cars keep to the right and out of the cycle lanes', () => {
  let checked=0;
  for(const drive of bloorDrives){
    const x=roadSection({kind:'path',...drive});if(!x.left||!x.right)continue;
    const [a,b]=[drive.points[0],drive.points.at(-1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<40)continue;
    for(const id of ['bloor-a','bloor-b'])for(const p of byId(id).points){
      const t=((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/l;if(t<16||t>l-16)continue; // clear of the tapers at both ends
      let off=Infinity;for(let i=1;i<drive.points.length;i++)off=Math.min(off,nearSegment(p,drive.points[i-1],drive.points[i]));
      if(off>x.half)continue;
      checked++;
      const right=(p[1]-a[1])*(b[0]-a[0])-(p[0]-a[0])*(b[1]-a[1])>0; // which side of the way, in its own direction
      assert.ok(off+.96<=(right?x.rightEdge:-x.leftEdge)+.1,`${id} at ${p}: ${off.toFixed(2)} m from the centre`);
      assert.ok(off>.96,`${id} at ${p} crosses the centre line`);
    }
  }
  assert.ok(checked>5000,`${checked} points`);
});

test('spec 0116: cars are spread along Bloor St, sparser than on the busy avenues, and keep flowing', () => {
  for(const [maxCars,least,most] of [[84,60,84],[42,30,42]]){
    const traffic=createTraffic(plan,{maxCars,scatter:true}),begun=traffic.cars.length;
    assert.ok(begun>=least&&begun<=most,`${begun} cars`);
    const seen=new Set();let sum=0,samples=0;
    for(let i=0;i<6000;i++){
      traffic.step(.1);
      if(i%50)continue;
      const cars=traffic.cars;sum+=cars.filter(mainline).length;samples++;for(const c of cars)seen.add(c.id);
      for(const a of cars)for(const b of cars)if(a.id<b.id){
        const rx=b.x-a.x,rz=b.z-a.z;
        assert.ok(!(Math.abs(rx*a.dx+rz*a.dz)<4.6&&Math.abs(rx*a.dz-rz*a.dx)<1.85),`cars overlap at ${a.x},${a.z}`);
      }
    }
    const spacing=(byId('bloor-a').length+byId('bloor-b').length)/(sum/samples);
    assert.ok(maxCars>50?spacing>150&&spacing<270:spacing>300&&spacing<540,`one car every ${spacing.toFixed(0)} m each way`);
    assert.ok(seen.size>begun+10,'new cars enter');
  }
});

test('spec 0116: a car waits for her in its lane at the corner of the report', () => {
  const r=byId('bloor-a'),spot=r.points.reduce((a,b)=>Math.hypot(b[0]-3752,b[1]+1251)<Math.hypot(a[0]-3752,a[1]+1251)?b:a);
  assert.ok(Math.hypot(spot[0]-3752,spot[1]+1251)<8);
  const traffic=createTraffic(plan,{maxCars:84,scatter:true});
  for(let i=0;i<900;i++){traffic.step(.1,spot);for(const c of traffic.cars)assert.ok(Math.hypot(c.x-spot[0],c.z-spot[1])>2.2);}
  assert.ok(traffic.cars.some(c=>c.v===0&&Math.hypot(c.x-spot[0],c.z-spot[1])<12));
});
