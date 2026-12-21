// Spec 0099: St Clair Ave's streetcar: the avenue's section, the line's stops, the cars' doors, and getting on and off.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as THREE from 'three';
import {createLine,createStreetcars,boardable,doorPoint,sectionPoses,carPose,CAR_HALF,CAR_LENGTH,DOOR_OPEN_SECONDS,PLATFORM,MEDIAN,TUNNEL} from '../src/streetcar-line.js';
import {createStreetcarRide,waitingAt,waitLabel} from '../src/streetcar-ride.js';
import {createStreetcarService} from '../src/streetcar-service.js';
import {createStreetcarModel} from '../src/streetcar-vehicle.js';
import {buildStreetcarStops} from '../src/streetcar-stops.js';
import {buildTunnel,rampOpening,inOpening,cutOpening,sinkUnderRamps} from '../src/streetcar-tunnel.js';
import {splitAvenuePlan,createTraffic} from '../src/toronto-traffic.js';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {dressingTrees} from '../src/park-dressing.js';
import {tidyAvenue} from '../src/street-tidy.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=read('toronto-streetcar.json'),landmarks=read('toronto-landmarks.json').landmarks;
const line=createLine(data);
const flat=()=>0;

test('the avenue is one straight section: tracks, platforms, carriageways and sidewalks beside each other', () => {
  const {track,road,width,walk}=data.section;
  assert.ok(track+CAR_HALF<PLATFORM.inner,'a car clears the platform');
  assert.ok(track-CAR_HALF>.2,'two cars pass each other');
  assert.ok(PLATFORM.outer<road-width/2&&MEDIAN.outer<road-width/2,'platforms and medians stay off the carriageway');
  assert.ok(road+width/2<=walk-1.6+.01,'the sidewalk starts at the kerb');
  // No bend: the heading changes by less than half a degree every 5 m.
  for(let s=line.from;s<line.to-5;s+=5){const a=line.axis.at(s),b=line.axis.at(s+5);assert.ok(a.dx*b.dx+a.dz*b.dz>Math.cos(.5*Math.PI/180),'bend at '+s);}
  for(const [side,points] of [[1,data.carriageways.east],[-1,data.carriageways.west]])for(const p of points){
    const q=line.axis.project(p);if(q.s<line.from+20||q.s>line.to-20)continue;
    assert.ok(Math.abs(q.r-side*road)<.25,`carriageway ${q.r.toFixed(2)} m from the axis at ${q.s.toFixed(0)}`);
  }
});

test('the line runs from St Clair West to St Clair Station and back through the real stops, in order', () => {
  const names=['St Clair West Station','Spadina Rd','Russell Hill Rd','Dunvegan Rd','Avenue Rd','Deer Park Cres'];
  assert.deepEqual(line.stops.map(s=>s.name),[...names,'St Clair Station','Yonge St',...[...names].reverse()]);
  assert.equal(line.stops.filter(s=>s.last).length,1);assert.equal(line.stops.at(-1).last,true);
  // The last stop is just before the ramp, and the ramp ends in the tunnel.
  const [east]=line.tunnels,platform=line.stops.at(-1).platform;
  assert.ok(platform.s[0]-east.top>5&&platform.s[0]-east.top<30,'the platform is just before the ramp');
  assert.ok(Math.abs(east.floor(TUNNEL.length)-(-TUNNEL.depth))<.01);
  assert.equal(line.inside(line.stops[0].s),0,'a car at a stop is in daylight');
  assert.ok(line.inside(30)>5,'both ends of the route are inside the tunnel');
  assert.ok(line.height(10)<-4);
});

test('every car stops at every stop with its doors open for 5 seconds, and its doors open nowhere else', () => {
  const sim=createStreetcars(line),visits=new Map(sim.cars.map(c=>[c.id,[]])),dt=1/20,open=new Map();let turned=0;
  for(let t=0;t<760;t+=dt){
    sim.step(dt);
    for(const car of sim.cars){
      if(car.door>0){assert.equal(car.v,0,'doors open only at a standstill');assert.ok(car.stop&&Math.abs(car.s-car.stop.s)<.05,'doors open only at a stop');}
      if(car.hidden){turned++;assert.equal(car.door,0);}
      if(car.state==='open')open.set(car.id,(open.get(car.id)??0)+dt);
      else if(open.has(car.id)){assert.ok(Math.abs(open.get(car.id)-DOOR_OPEN_SECONDS)<.15,'open '+open.get(car.id));open.delete(car.id);visits.get(car.id).push(line.stops.findIndex(s=>Math.abs(s.s-car.s)<1));}
    }
    for(const a of sim.cars)for(const b of sim.cars)if(a!==b&&!a.hidden&&!b.hidden&&b.s>a.s)assert.ok(b.s-a.s>CAR_LENGTH,'cars never touch');
  }
  assert.ok(turned>0,'cars disappear in the tunnel and come back');
  for(const [id,list] of visits){assert.ok(list.length>=14,`car ${id} made ${list.length} stops`);
    for(let i=1;i<list.length;i++)assert.equal(list[i],(list[i-1]+1)%line.stops.length,'no stop is skipped');}
});

test('a car waits for her on the track instead of running her over', () => {
  const sim=createStreetcars(line,{count:1}),car=sim.cars[0];Object.assign(car,{s:line.stops[1].s+60,next:2,v:11,state:'running',stop:null,door:0});
  const p=line.route.at(car.s+70),her=[p.x,p.z];
  for(let t=0;t<30;t+=.05)sim.step(.05,her);
  assert.equal(car.v<.05,true);assert.ok(car.s+CAR_LENGTH/2<line.route.project(her).s-.5);
  for(let t=0;t<3;t+=.05)sim.step(.05,null);
  assert.ok(car.v>1,'it goes on once she is off the track');
});

const boarding=()=>{
  const sim=createStreetcars(line),car=sim.cars[0],stop=line.stops[1];
  Object.assign(car,{s:stop.s,v:0,state:'open',door:1,timer:5,stop,next:1,hidden:false});
  return {sim,car,stop,ride:createStreetcarRide(line,sim.cars),spot:doorPoint(line,car,1)};
};
test('she boards only through open doors of a standing car, from the platform side', () => {
  const {sim,car,ride,spot}=boarding();
  assert.equal(boardable(line,sim.cars,spot)?.car,car);
  for(const state of ['opening','closing','running']){car.state=state;assert.equal(boardable(line,sim.cars,spot),null,state);}
  car.state='open';car.v=.4;assert.equal(boardable(line,sim.cars,spot),null,'moving');car.v=0;
  const left=line.route.at(car.s,-2.3);assert.equal(boardable(line,sim.cars,[left.x,left.z]),null,'no doors on the other side');
  const far=line.route.at(car.s+40,2.3);assert.equal(ride.board([far.x,far.z]),false);
  assert.equal(ride.board(spot),true);assert.equal(ride.active,true);
});

test('she is carried to the next stop, gets off through its open door, and never at a closed one', () => {
  const {sim,car,ride,spot}=boarding();ride.board(spot);
  assert.equal(ride.canAlight,false);
  let pose=null,alighted=false,done=null;
  for(let t=0;t<200&&!done;t+=.05){
    sim.step(.05);pose=ride.step(.05);
    if(ride.phase==='riding'){const c=carPose(line,car.s);assert.ok(Math.hypot(pose.x-c.x,pose.z-c.z)<CAR_LENGTH/2,'she is inside the car');}
    if(ride.canAlight){assert.equal(car.state,'open');assert.equal(car.stop.name,'Russell Hill Rd','not where she got on');assert.equal(ride.alight(),true);alighted=true;}
    if(pose?.done)done=pose;
  }
  assert.ok(alighted&&done);assert.equal(ride.active,false);
  const q=line.axis.project([done.x,done.z]);
  assert.ok(q.r>PLATFORM.inner&&q.r<PLATFORM.outer,'she lands on the platform');
  assert.equal(waitingAt(line,[done.x,done.z])?.name,'Russell Hill Rd');
});

test('at the last stop she always gets off, before the car enters the tunnel; there is no boarding there', () => {
  const sim=createStreetcars(line),car=sim.cars[0],stop=line.stops.at(-2),last=line.stops.at(-1);
  Object.assign(car,{s:stop.s,v:0,state:'open',door:1,timer:5,stop,next:line.stops.length-2,hidden:false});
  const ride=createStreetcarRide(line,sim.cars);assert.equal(ride.board(doorPoint(line,car,2)),true);
  let done=null;for(let t=0;t<200&&!done;t+=.05){sim.step(.05);const pose=ride.step(.05);if(pose?.done)done=pose;}
  assert.ok(done,'she is out');assert.equal(waitingAt(line,[done.x,done.z]),last);
  assert.equal(boardable(line,sim.cars,doorPoint(line,car,1)),null);
});

test('waiting times are short and written for people', () => {
  const sim=createStreetcars(line);for(let i=0;i<2000;i++)sim.step(.1);
  for(const stop of line.stops)assert.ok(sim.wait(stop)<130,`${stop.name}: ${sim.wait(stop).toFixed(0)} s`);
  assert.equal(waitLabel(4),'arriving now');assert.equal(waitLabel(33),'in 30 s');assert.equal(waitLabel(100),'in 2 min');
});

test('platforms and medians lift her feet; medians, trees and poles leave every crossing open', () => {
  for(const platform of line.platforms.filter(p=>p.s)){
    const p=line.axis.at((platform.s[0]+platform.s[1])/2,platform.side*4);assert.equal(line.stand(p.x,p.z,0),PLATFORM.height);
  }
  const m=line.medians[3],q=line.axis.at((m.s[0]+m.s[1])/2,m.side*4.2);assert.equal(line.stand(q.x,q.z,0),MEDIAN.height);
  assert.equal(line.stand(0,0,7),7);
  const crossings=side=>data.gaps[side>0?'east':'west'];
  for(const {side,s:[a,b]} of line.medians)assert.ok(crossings(side).every(([c,d])=>d<=a+.01||c>=b-.01));
  for(const s of line.poles)assert.ok([1,-1].every(side=>crossings(side).every(([c,d])=>s<c||s>d)));
  assert.ok(line.trees.length>300);
  for(const t of line.trees)assert.ok(crossings(line.axis.project([t.x,t.z]).r).every(([c,d])=>t.s<c||t.s>d));
});

test('the ramp is open to the sky, solid for her, and leads into a drawn tunnel', () => {
  for(const tunnel of line.tunnels){
    const o=rampOpening(line,tunnel),built=buildTunnel(line,tunnel,{height:flat});
    for(let d=1;d<TUNNEL.length;d+=4){const p=line.axis.at(tunnel.top-tunnel.dir*d);assert.ok(inOpening(o,p.x,p.z));assert.ok(line.rampHeight(p.x,p.z)<0);}
    // The walls cover the edges of the cut and nothing of the carriageways.
    for(let d=0;d<TUNNEL.length;d+=4)for(const r of [-5.4,5.4]){const p=line.axis.at(tunnel.top-tunnel.dir*d,r);assert.equal(inOpening(o,p.x,p.z),false);}
    const grid=createObstacleGrid();built.obstacles.forEach(x=>grid.add(x));
    const p=line.axis.at(tunnel.top-tunnel.dir*30);assert.ok(grid.query(p.x,p.z,.35));
    assert.ok(built.root.getObjectByName('toronto:streetcar-tunnel-inside'));built.dispose();
  }
  const material=cutOpening(new THREE.MeshStandardMaterial(),rampOpening(line,line.tunnels[0]));
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader);assert.match(shader.fragmentShader,/discard/);assert.match(shader.vertexShader,/vCutPlan=/);assert.notEqual(material.customProgramCacheKey(),new THREE.MeshStandardMaterial().customProgramCacheKey());
  const o=rampOpening(line,line.tunnels[0]),far=new THREE.BufferGeometry();far.setAttribute('position',new THREE.Float32BufferAttribute([o.x,0,o.z, o.x+300,0,o.z, o.x,0,o.z+300],3));
  sinkUnderRamps(far,line,32);assert.ok(far.attributes.position.getY(0)<-TUNNEL.depth);assert.equal(far.attributes.position.getY(1),0);
});

test('the streetcar model is light, and a sector of the avenue stays within budget', () => {
  const sim=createStreetcars(line),model=createStreetcarModel({capacity:8});
  assert.ok(model.triangles<8000,`${model.triangles} triangles a car`);assert.ok(model.root.children.length<=10,'draw calls');
  model.draw(line,sim.cars.filter(c=>!c.hidden));assert.ok(model.root.children.find(m=>m.name.endsWith(':door')).count>=2);model.dispose();
  for(const p of sectionPoses(line,sim.cars[3]))assert.ok(Number.isFinite(p.x+p.y+p.z+p.heading+p.pitch));
  const p=line.axis.at(2500),w=Math.floor(p.x/200)*200,n=Math.floor(p.z/200)*200;
  const stops=buildStreetcarStops(line,[w,n,w+200,n+200],{height:flat,trees:line.trees});let triangles=0;
  stops.root.traverse(m=>{if(m.isMesh)triangles+=m.geometry.attributes.position.count/3;});
  assert.ok(triangles>500&&triangles<30000,`${triangles} triangles`);assert.ok(stops.obstacles.length>5);stops.dispose();
});

test('the service makes near cars solid, but not the one she rides', () => {
  const grid=createObstacleGrid(),service=createStreetcarService({scene:new THREE.Scene(),line,obstacles:grid});
  const {sim,ride}=service,car=sim.cars[0],stop=line.stops[2];
  sim.cars.forEach((c,i)=>i&&Object.assign(c,{state:'turning',hidden:true,timer:1e9}));
  Object.assign(car,{s:stop.s,v:0,state:'open',door:1,timer:50,stop,next:2,hidden:false});
  const spot=doorPoint(line,car,1);service.update(1,spot);
  const p=line.route.at(car.s);assert.ok(grid.query(p.x,p.z,.3),'solid');assert.ok(service.offer(spot));
  ride.board(spot);service.update(.05,spot);assert.equal(grid.query(p.x,p.z,.3),null,'open while she is in it');
  service.dispose();assert.equal(grid.list().length,0);
});

test('cars drive on both carriageways, on the right of the tracks', () => {
  const plan=splitAvenuePlan(data.carriageways);assert.equal(plan.routes.length,4);
  for(const r of plan.routes){const a=r.points[0],b=r.points.at(-1);assert.equal(Math.sign(b[0]-a[0]),r.id.includes('east')?1:-1);
    for(const p of r.points.filter((_,i)=>i%60===0)){const q=line.axis.project(p);if(q.s>line.from+20&&q.s<line.to-20)assert.ok(Math.abs(q.r)>5.6&&Math.abs(q.r)<10.8);}}
  const traffic=createTraffic(plan,{maxCars:48,scatter:true});for(let i=0;i<200;i++)traffic.step(.1);assert.ok(traffic.cars.length>30);
});

test('St Clair follows the finished-avenue rules and its parks have real trees', () => {
  assert.equal(tidyAvenue({name:'St Clair Avenue West',oneway:'yes'}),true);assert.equal(tidyAvenue({name:'Eglinton Avenue West',oneway:'yes'}),false);
  const trees=dressingTrees(landmarks);assert.ok(trees.filter(t=>t.id.startsWith('park-tree')).length>40);assert.ok(trees.every(t=>t.species&&Number.isFinite(t.x+t.z)));
  const shops=JSON.parse(readFileSync(new URL('../tools/data/street-shops.json',import.meta.url),'utf8')).filter(s=>s.street?.startsWith('St Clair')||s.street?.startsWith('St. Clair'));
  const models=new Set(readdirSync(new URL('../public/assets/landmarks/',import.meta.url)));
  assert.ok(shops.length>150,`${shops.length} shop buildings on St Clair`);
  for(const s of shops)for(const lod of ['near','far'])assert.ok(models.has(`shop-${s.osmId}-${lod}.glb`),`shop-${s.osmId}`);
});
