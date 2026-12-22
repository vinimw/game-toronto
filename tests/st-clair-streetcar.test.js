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
import {tidyAvenue,tidyContext,tidyItems,blocked} from '../src/street-tidy.js';
import {createStreetcarView,STREETCAR_VIEW} from '../src/streetcar-camera.js';
import {clearOfWoods} from '../src/corridor-woods.js';
import {isCarRoad,roadHalf,walkHalf} from '../src/toronto-street-art.js';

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

// Revisão 2: the owner's test of the finished avenue.
test('aboard, the camera keeps one distance from the drawn car however uneven the frames are', () => {
  const service=createStreetcarService({scene:new THREE.Scene(),line,obstacles:createObstacleGrid()}),car=service.sim.cars[0],stop=line.stops[1];
  Object.assign(car,{s:stop.s,v:0,door:1,state:'open',stop,next:1,timer:1});
  const [x,z]=doorPoint(line,car,1,1.6);service.update(.01,[x,z]);assert.ok(service.ride.board([x,z]));
  const view=createStreetcarView(),pose=()=>{const p=carPose(line,car.s);return {x:p.x,y:p.y,z:p.z,heading:Math.atan2(p.dx,p.dz)};};
  view.start(pose());const at={yaw:view.heading+Math.PI+STREETCAR_VIEW.side,pitch:STREETCAR_VIEW.pitch,distance:STREETCAR_VIEW.distance};
  let last=null,moved=0;
  for(let i=0;i<600;i++){
    const dt=i%3?.008:.05;service.advance(dt);service.ride.step(dt);at.yaw+=view.follow(pose(),dt);
    const {position}=view.place(pose(),at);service.update(.1-dt,[x,z]); // the scene's own clock must not move the car again
    const p=carPose(line,car.s),d=Math.hypot(position[0]-p.x,position[2]-p.z);
    if(last!==null&&car.v>1){moved++;assert.ok(Math.abs(d-last)<.01,`the camera jumps ${(d-last).toFixed(3)} m`);}last=d;
  }
  assert.ok(moved>100);
});

test('the streetcar view stays over the street, above the traffic, however she turns it', () => {
  const view=createStreetcarView(),car={x:0,y:10,z:0,heading:0};view.start(car);
  for(let yaw=0;yaw<6.3;yaw+=.2)for(const pitch of [0,.3,1.2])for(const distance of [3,25,60]){
    const {position,target}=view.place(car,{yaw,pitch,distance});
    assert.ok(Math.abs(position[0])<=STREETCAR_VIEW.lateral);assert.ok(position[1]>=car.y+STREETCAR_VIEW.clear);assert.ok(target.every(Number.isFinite));
  }
});

test('no two faces of the car share a plane in different colours', () => {
  const model=createStreetcarModel({capacity:1});
  for(const mesh of model.root.children.filter(m=>/:(front|door|middle|rear)$/.test(m.name))){
    const p=mesh.geometry.attributes.position.array,c=mesh.geometry.attributes.color.array,sides=new Map();
    for(let t=0;t<p.length;t+=9)if(Math.abs(p[t]-p[t+3])<1e-5&&Math.abs(p[t]-p[t+6])<1e-5&&Math.abs(p[t])>1.2){ // upright faces on the car's sides
      const key=p[t].toFixed(4),range=k=>[Math.min(p[t+k],p[t+3+k],p[t+6+k]),Math.max(p[t+k],p[t+3+k],p[t+6+k])];
      if(!sides.has(key))sides.set(key,[]);sides.get(key).push({y:range(1),z:range(2),color:[c[t],c[t+1],c[t+2]].map(v=>v.toFixed(3)).join()});
    }
    const over=(a,b)=>Math.min(a[1],b[1])-Math.max(a[0],b[0]);
    for(const faces of sides.values())for(const a of faces)for(const b of faces)
      assert.ok(a.color===b.color||over(a.y,b.y)<.002||over(a.z,b.z)<.002,`${mesh.name}: ${JSON.stringify([a,b])}`);
  }
  model.dispose();
});

test('no mapped bench, bin, rack or post box stands on St Clair, as OSM spells it', () => {
  assert.equal(tidyAvenue({name:'St. Clair Avenue West',oneway:'yes'}),true);
  let benches=0,checked=0;
  for(const file of readdirSync(new URL('../public/data/toronto-context/',import.meta.url))){
    const [,ix,iz]=file.match(/^toronto_(-?\d+)_(-?\d+)\.json$/)??[];if(!ix)continue;
    const x=ix*200+100,z=iz*200+100;if(!line.near([x,z],200))continue;
    const sector=read('toronto-context/'+file),path=f=>({kind:'path',points:f.points,tags:{...f.tags,highway:f.highway??f.tags?.highway,name:f.name??f.tags?.name,oneway:f.oneway??f.tags?.oneway,lanes:f.lanes??f.tags?.lanes,width:f.width??f.tags?.width,footway:f.footway??f.tags?.footway}});
    const context=tidyContext([...sector.roads??[],...sector.walks??[]].map(path),{isCar:isCarRoad,carHalf:roadHalf,walkHalf});if(!context)continue;
    const items=(sector.points??[]).filter(p=>['bench','bin','post_box','bicycle_parking'].includes(p.type)&&context.near([p.x,p.z]));
    const {kept}=tidyItems(items,context,{trees:line.trees});checked++;benches+=kept.filter(p=>p.type==='bench').length;
    for(const p of kept)assert.equal(blocked([p.x,p.z],context,{trees:line.trees}),null,`${p.type} ${p.osmId}`);
  }
  assert.ok(checked>10,`${checked} sectors`);assert.ok(benches>0);
});

test('a lawn is not drawn under a wood, and keeps its border', () => {
  const tri=(x,z)=>[x,0,z,x,0,z+1,x+1,0,z],geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([...tri(5,5),...tri(9.5,5),...tri(20,5)],3));
  clearOfWoods(geometry,[[[0,0],[10,0],[10,10],[0,10]]]);
  assert.equal(geometry.attributes.position.count,6);assert.deepEqual([...geometry.attributes.position.array.slice(0,3)],[9.5,0,5]);
});

test('spec 0104: over the tunnels she stands on the street, never on the tracks below it', () => {
  for(const tunnel of line.tunnels)for(let d=0;d<=TUNNEL.length+TUNNEL.inside+10;d+=1)for(let r=-5;r<=5;r+=.5){
    const p=line.axis.at(tunnel.top-tunnel.dir*d,r),y=line.stand(p.x,p.z,20);
    assert.ok(y>=20&&y<=20+PLATFORM.height,`${tunnel.name}: ${y.toFixed(2)} at ${d} m, ${r} m from the axis`);
  }
  // The covered part does pass under her: the cars keep their own height there.
  const t=line.tunnels[0],under=line.axis.at(t.portal-t.dir*20);assert.ok(line.rampHeight(under.x,under.z)<-4);
});
