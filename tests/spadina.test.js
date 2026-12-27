// Spec 0138: cars and the 510 streetcar on Spadina Ave.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {createLine,createStreetcars,doorPoint,boardable,CAR_HALF,CAR_LENGTH} from '../src/streetcar-line.js';
import {createStreetcarRide,waitingAt} from '../src/streetcar-ride.js';
import {createStreetcarService} from '../src/streetcar-service.js';
import {rampOpening,trackClear} from '../src/streetcar-tunnel.js';
import {spadinaTrafficPlan,quayTrafficPlan,createTraffic,carDistance} from '../src/toronto-traffic.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=read('toronto-spadina.json'),line=createLine(data),plan=spadinaTrafficPlan(data),BODY=.95;

test('the published line is what the archived OSM gives', () => {
  const root=fileURLToPath(new URL('..',import.meta.url));
  execFileSync(process.execPath,['tools/build_spadina.mjs','--check'],{cwd:root,stdio:'pipe'});
});

test('Spadina Ave has no hole between Richmond St and Front St', () => {
  const roads=[26,27,28].flatMap(c=>[2,3,4,5].flatMap(r=>read(`toronto-context/toronto_${c}_${r}.json`).roads)).filter(r=>r.name==='Spadina Avenue').map(r=>r.points);
  for(let z=510;z<1070;z+=10)assert.ok(roads.some(p=>p.some((b,i)=>i&&(p[i-1][1]-z)*(b[1]-z)<=0)),`no street at z ${z}`);
});

test('the 510 runs from the tunnel to Queens Quay and back, one smooth track', () => {
  assert.equal(line.number,'510');assert.ok(line.route.length>6000);
  for(let s=1;s<line.route.length;s+=1){const a=line.route.at(s-1),b=line.route.at(s);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1.05,`jump at ${s}`);}
  const names=d=>line.stops.filter(s=>s.direction===d).map(s=>s.name);
  assert.deepEqual(names('west'),[...names('east')].reverse(),'the same stops both ways');
  assert.ok(names('east').includes('Dundas Street West')&&names('east').includes('Queen Street West'));
  assert.ok(line.stops.every((s,i)=>!i||s.s>line.stops[i-1].s),'in order');
});

test('every streetcar keeps moving, clear of the one ahead', () => {
  const sim=createStreetcars(line,{count:12}),served=new Set();
  for(let i=0;i<9000;i++){
    sim.step(.1);if(i%5)continue;const seen=sim.cars.filter(c=>!c.hidden).sort((a,b)=>a.s-b.s);
    for(const c of seen)if(c.stop)served.add(c.stop);
    for(let k=1;k<seen.length;k++)assert.ok(seen[k].s-seen[k-1].s>CAR_LENGTH,'two streetcars overlap');
  }
  assert.equal(served.size,line.stops.length,'every stop is served');
});

test('cars drive both ways and stay clear of the track and of the ramp', () => {
  assert.deepEqual([...new Set(plan.routes.map(r=>r.id.split('-')[1]))].sort(),['down','up']);
  const opening=rampOpening(line,line.tunnels[0]);
  for(const r of plan.routes){
    assert.ok(r.length>3000,`${r.id} runs the avenue`);
    for(let i=1;i<r.points.length;i++)assert.ok(Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])<.75,`${r.id} jumps`);
    for(let i=0;i<r.points.length;i+=4){
      const [x,z]=r.points[i],p=line.route.project([x,z]);
      if(z>opening.z)assert.ok(p.d>CAR_HALF+BODY+.35,`${r.id} at ${x|0},${z|0}: ${p.d.toFixed(2)} m from the track`);
      const dx=x-opening.x,dz=z-opening.z;
      if(Math.abs(dx*opening.ux+dz*opening.uz)<opening.halfLength)assert.ok(Math.abs(dz*opening.ux-dx*opening.uz)>opening.halfWidth+BODY+.2,`${r.id} clears the ramp wall`);
    }
  }
});

test('the cars do not run into each other, also where two lanes join at the crescent', () => {
  const traffic=createTraffic(plan,{maxCars:88,scatter:true});let most=0;
  for(let i=0;i<3000;i++){
    traffic.step(.1);if(i%10)continue;most=Math.max(most,traffic.cars.length);
    for(const a of traffic.cars)for(const b of traffic.cars)if(a.id<b.id&&a.dx*b.dx+a.dz*b.dz>0){
      const x=b.x-a.x,z=b.z-a.z;assert.ok(Math.abs(x*a.dx+z*a.dz)>4.3||Math.abs(x*a.dz-z*a.dx)>1.7,`overlap at ${a.x|0},${a.z|0}`);
    }
  }
  assert.ok(most>60,'the avenue has traffic');
});

test('on Queens Quay cars and streetcars give way to each other, and nobody is stuck', () => {
  const box=[5855,1585,5985,1645],quay=createTraffic(quayTrafficPlan(read('toronto-waterfront.json').drives),{maxCars:40});
  const blocked=(x,z)=>x>box[0]&&x<box[2]&&z>box[1]&&z<box[3]&&quay.cars.some(c=>Math.abs(c.x-x)<6&&Math.abs(c.z-z)<6&&carDistance(c,[x,z])<1.55);
  const service=createStreetcarService({scene:new THREE.Group(),line,obstacles:{add(){},remove(){}},count:12,boarding:false,crossing:{box,blocked}});
  quay.setTrams(()=>service.onCrossing());
  const still=new Map();let passes=0;
  for(let i=0;i<6000;i++){
    quay.step(.1);service.sim.step(.1,null,blocked);
    for(const c of [...quay.cars,...service.sim.cars.filter(c=>c.state==='running'&&!c.hidden)]){const t=c.v<.05?(still.get(c)??0)+.1:0;still.set(c,t);assert.ok(t<90,'stuck');}
    if(i%3)continue;
    for(const c of service.sim.cars){
      if(c.hidden)continue;const m=line.route.at(c.s);if(m.x<box[0]-20||m.x>box[2]+20||m.z<box[1]-20||m.z>box[3]+20)continue;passes++;
      for(let d=-15;d<=15;d++){const p=line.route.at(c.s+d);for(const q of quay.cars)assert.ok(carDistance(q,[p.x,p.z])>=1.2,`streetcar through a car at ${p.x|0},${p.z|0}`);}
    }
  }
  assert.ok(passes>100,'streetcars did cross');
});

test('nothing stands on the 510 track', () => {
  const p=line.route.at(line.stops[3].s);
  assert.equal(trackClear(line,p.x,p.z),false);assert.equal(trackClear(line,p.x+30,p.z),true);
});

// Spec 0202: the 510 is boarded at its stops, in both directions, as the 512 is.
test('she can board the 510 at every stop it serves, ride to the next one and get off on the footway', () => {
  assert.equal(line.street,'Spadina');
  const eastNames=line.stops.filter(s=>s.direction==='east').map(s=>s.name);
  assert.ok(eastNames.includes('Dundas Street West'),'a stop in Chinatown');
  for(const stop of line.stops.filter(s=>!s.last)){
    const sim=createStreetcars(line,{count:1}),car=sim.cars[0];
    Object.assign(car,{s:stop.s,v:0,state:'open',door:1,timer:5,stop,next:stop.index,hidden:false});
    const ride=createStreetcarRide(line,sim.cars),spot=doorPoint(line,car,1);
    assert.equal(waitingAt(line,spot)?.name,stop.name,`${stop.name} ${stop.direction}: the footway is the platform`);
    assert.equal(boardable(line,sim.cars,spot)?.car,car,`${stop.name} ${stop.direction}: doors open`);
    const left=line.route.at(car.s,-2.5);assert.equal(boardable(line,sim.cars,[left.x,left.z]),null,'no doors on the other side');
    assert.equal(ride.board(spot),true);
    let done=null;for(let t=0;t<400&&!done;t+=.05){sim.step(.05);const pose=ride.step(.05);if(ride.canAlight)ride.alight();if(pose?.done)done=pose;}
    assert.ok(done,`${stop.name} ${stop.direction}: she gets off`);
    const next=waitingAt(line,[done.x,done.z]);
    assert.ok(next&&next.index>stop.index,`${stop.name} ${stop.direction}: lands at the next stop`);
  }
});

// Spec 0202 (review): the 510's stops are real platforms, as on St Clair: raised, with a median and poles along the track.
test('every stop has a raised platform on the doors side, reachable by its ramps, and the track has medians and poles', () => {
  for(const stop of line.stops){
    const doorSide=line.route.at(stop.s,2.4),far=line.route.at(stop.s,-2.4),beyond=line.route.at(stop.s,6.5),end=line.route.at(stop.s+30,2.4);
    assert.equal(line.stand(doorSide.x,doorSide.z,0),.2,`${stop.name} ${stop.direction}: the platform lifts her feet`);
    assert.ok(line.stand(beyond.x,beyond.z,0)<.2,'and stops short of the traffic lane');
    assert.ok(line.stand(end.x,end.z,0)<.2,'and at both ends');
    assert.ok(line.stand(far.x,far.z,0)<.2,'the other side of the track has no platform');
  }
  assert.ok(line.platforms.every(p=>p.shelter),'a shelter at every stop');
  assert.ok(line.medians.length>20&&line.poles.length>40,'planted medians and overhead poles along the avenue');
  for(const s of line.poles)assert.ok(!line.tunnels.some(t=>Math.abs(s-t.portal)<6),'no pole on the ramp');
});
