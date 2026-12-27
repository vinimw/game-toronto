// Spec 0196: the traffic lights of the whole map (src/traffic-signals.js), the cars that stop for them and the heads that show them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSignals,groupState,lightsAt,timingOf,installSignals,lightNear,signalTime,tickSignals,AMBER,CLEAR} from '../src/traffic-signals.js';
import {crossingLights,CROSSING} from '../src/crossing-signals.js';
import {buildRoadNet,indexRoads,roadsAround,nextLeg,endNode} from '../src/ambient-roads.js';
import {createAmbient,LENGTH,STOP_LINE} from '../src/ambient-sim.js';
import {createTraffic,spadinaTrafficPlan,crossingTrafficPlan,yongeTrafficPlan} from '../src/toronto-traffic.js';
import {buildStreetFurniture} from '../src/toronto-street-art.js';
import {at} from '../src/toronto-street-art.js';
import {seeded} from '../src/geo.js';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const overview=read('../public/data/toronto-overview.json'),file=read('../public/data/toronto-signals.json');
const index=indexRoads(overview.roads);
const roadsNear=(x,z,r)=>roadsAround(index,x,z,r);

const road=(name,highway,points,extra={})=>({name,highway,points,...extra});
// A grid of residential streets 100 m apart with an avenue through the middle (east-west), 1.2 km square.
const grid=()=>{
  const roads=[];
  for(let i=-6;i<=6;i++){
    roads.push(road('Street '+i,'residential',Array.from({length:13},(_,k)=>[i*100,(k-6)*100])));
    roads.push(road(i===0?'Avenue':'Cross '+i,i===0?'tertiary':'residential',Array.from({length:13},(_,k)=>[(k-6)*100,i*100])));
  }
  return roads;
};
const gridNear=roads=>(x,z,r)=>roads.filter(w=>w.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<r+60));

test('the signal nodes of the map become one crossing each, and every crossing has its main street and its own timing',()=>{
  assert.ok(file.signals.length>800,'the signal file lists the nodes of the whole map');
  const sig=createSignals(file.signals,{roadsNear});
  assert.ok(sig.crossings.length>500&&sig.crossings.length<file.signals.length,'nodes of one crossing (one per crosswalk) are merged');
  const periods=new Set(),offsets=new Set();
  for(const c of sig.crossings.slice(0,200)){
    sig.resolve(c);
    assert.ok(Math.abs(Math.hypot(...c.axis)-1)<1e-6,'the axis is a unit vector');
    periods.add(c.timing.period);offsets.add(c.timing.offset);
    assert.ok(c.timing.gA>=GREENS.a[0]&&c.timing.gB>=GREENS.b[0]);
  }
  assert.ok(periods.size>=10,'cycle lengths vary from crossing to crossing');
  assert.ok(offsets.size>150,'and so do the offsets: a street of lights is never in step');
});
const GREENS={a:[14,24],b:[9,16]};

test('at one crossing the two streets are never green together; amber then an all-red pause separate them',()=>{
  const sig=createSignals(file.signals,{roadsNear});
  for(const c of sig.crossings.slice(0,120)){
    sig.resolve(c);
    const T=c.timing;let sawAllRed=false,last=null;
    for(let t=0;t<T.period*2;t+=.25){
      const [a,b]=lightsAt(T,t);
      assert.ok(a==='red'||b==='red','never both green or amber at '+c.id+' t='+t);
      if(a==='red'&&b==='red')sawAllRed=true;
      // After a green comes amber, never red straight away.
      if(last?.[0]==='green')assert.notEqual(a,'red','group 0 goes green to amber first');
      if(last?.[1]==='green')assert.notEqual(b,'red','group 1 goes green to amber first');
      last=[a,b];
    }
    assert.ok(sawAllRed,'there is an all-red instant');
    // The all-red pause is as long as CLEAR.
    let run=0,longest=0;
    for(let t=0;t<T.period;t+=.1){const [a,b]=lightsAt(T,t);if(a==='red'&&b==='red'){run+=.1;longest=Math.max(longest,run);}else run=0;}
    assert.ok(Math.abs(longest-CLEAR)<.35,'all red for about '+CLEAR+' s, got '+longest.toFixed(2));
  }
});

test('the time left of a light is the time until it changes',()=>{
  const T=timingOf(100,100,3);
  for(const group of [0,1])for(let t=0;t<T.period;t+=.7){
    const now=groupState(T,group,t),then=groupState(T,group,t+now.left+.02);
    assert.notEqual(then.light,now.light,'the light changes after `left` seconds');
    const before=groupState(T,group,t+now.left-.02);
    assert.equal(before.light,now.light,'and not before');
  }
});

test('the approach decides the group: along the main street is group 0, across it group 1',()=>{
  const roads=grid(),sig=createSignals([[0,0]],{roadsNear:gridNear(roads)}),c=sig.crossings[0];
  assert.equal(sig.groupOf(c,1,0),0);assert.equal(sig.groupOf(c,-1,.1),0);
  assert.equal(sig.groupOf(c,0,1),1);assert.equal(sig.groupOf(c,.2,-1),1);
  // The two opposite approaches of a street share a light.
  const a=sig.lightAt(c,1,0,12.5),b=sig.lightAt(c,-1,0,12.5);assert.equal(a.light,b.light);
});

test('Yonge St and Sheppard Ave keep the cycle of spec 0109 in the new clock',()=>{
  const sig=createSignals([[CROSSING.x,CROSSING.z]],{roadsNear}),c=sig.crossings[0];
  for(let t=0;t<200;t+=.5){
    const [yonge,sheppard]=crossingLights(t);
    assert.equal(sig.lightAt(c,0,1,t).light,yonge,'Yonge St (north-south) at '+t);
    assert.equal(sig.lightAt(c,1,0,t).light,sheppard,'Sheppard Ave (east-west) at '+t);
  }
});

test('any vehicle can ask for a light: place, heading and the seconds it lasts',()=>{
  installSignals([[10,10]],{roadsNear:gridNear(grid())});
  signalTime.value=0;tickSignals(1.5);tickSignals(.5);
  assert.equal(signalTime.value,2);
  const hit=lightNear(8,12,1,0);
  assert.ok(hit&&['green','amber','red'].includes(hit.light)&&hit.left>0&&hit.crossing,'the light, how long it lasts and the crossing');
  assert.equal(lightNear(500,500,1,0),null,'no crossing near: no light');
  const across=lightNear(8,12,0,1);
  assert.ok(hit.light==='red'||across.light==='red','one of the two streets is red');
  installSignals([]);
});

// ---- cars ----
// A car on `edge` going `dir`, `s` metres along its lane, at `v`.
function addCar(sim,edge,dir,s,v,seed=1){
  const leg=nextLeg(edge,dir,seeded(seed)),car={id:1000+sim.cars.length,leg,s,v,model:0,tone:0,stuck:0,go:false,dead:false};
  const p=at(leg.points,leg.cum,s);car.x=p.x;car.z=p.z;car.dx=p.dx;car.dz=p.dz;sim.cars.push(car);return car;
}
// The signalised crossing in the middle of the grid, with a timing of our own: group 0 (east-west) green 0-20, amber 20-23, red 23-42; group 1 green 25-37.
function junction(){
  const roads=grid(),sig=createSignals([[0,0]],{roadsNear:gridNear(roads)}),c=sig.resolve(sig.crossings[0]);
  c.timing={gA:20,gB:12,amber:3,clear:2,period:42,offset:0};
  const net=buildRoadNet(roads,{signals:sig}),node=[...net.nodes.values()].find(n=>n.x===0&&n.z===0);
  return {sig,c,net,node};
}
const clock={t:0};
// The nearest spot to (x, z) that is 16 m from every street of the network: she stands there, so that nobody waits for her.
function offRoad(net,[x,z]){
  const clear=(px,pz)=>net.edges.every(e=>{for(let k=0;k<=e.len;k+=6){const p=at(e.pts,e.cum,k);if(Math.hypot(p.x-px,p.z-pz)<16)return false;}return true;});
  for(let r=0;r<400;r+=8)for(let a=0;a<12;a++){const px=x+Math.cos(a*.52)*r,pz=z+Math.sin(a*.52)*r;if(clear(px,pz))return [px,pz];}
  return [x,z];
}
const lightsOf=sig=>({at:(c,dx,dz)=>sig.lightAt(c,dx,dz,clock.t)});
// Where a car's front is relative to the stop line of its leg, and whether the car is on the leg that ends at the signalised node.
const frontOf=(car,node)=>{
  const {leg}=car;if(endNode(leg.edge,leg.dir)!==node)return null;
  return car.s+LENGTH/2-(Math.min(leg.length-.5,leg.run+STOP_LINE));
};

test('the network marks the nodes that lie at a light',()=>{
  const {net,node}=junction();
  assert.ok(node.signal,'the centre of the grid has its crossing');
  const others=[...net.nodes.values()].filter(n=>n!==node&&n.signal);
  assert.equal(others.length,0,'no other node does');
});

test('a car stops short of the line at red, a queue forms without overlap, and all go on green',()=>{
  const {sig,net,node}=junction();
  const avatar=[-45,45],sim=createAmbient(net,{maxCars:0,lights:lightsOf(sig)});
  const east=net.edges.find(e=>e.name==='Avenue'&&e.b===node);
  assert.ok(east,'the avenue edge that reaches the crossing from the west');
  clock.t=30; // group 0 is red from 23 to 42
  const cars=[10,22,34,46,58,66].map((s,i)=>addCar(sim,east,1,s,10,i+1));
  let maxQueue=0,crossedOnRed=0;
  const entered=new Set();
  for(let step=0;step<20*70;step++){
    sim.step(.05,avatar,null);clock.t+=.05;
    const [a]=[sig.lightAt(node.signal,1,0,clock.t)];
    const waiting=cars.filter(c=>frontOf(c,node)!==null&&frontOf(c,node)<=0&&c.v<.3);
    maxQueue=Math.max(maxQueue,waiting.length);
    for(const c of cars){
      const f=frontOf(c,node);
      if(f!==null&&f>.8&&!entered.has(c.id)){
        entered.add(c.id);
        if(a.light==='red'&&clock.t<42)crossedOnRed++;
      }
    }
    // No two cars of the queue overlap: the spacing along the lane is at least a car length.
    for(const p of cars)for(const q of cars){
      if(p===q||p.leg!==q.leg)continue;
      const gap=q.s-p.s;if(gap>0)assert.ok(gap>=LENGTH-.15,'cars '+p.id+' and '+q.id+' are '+gap.toFixed(2)+' m apart at t='+clock.t.toFixed(1));
    }
    if(clock.t<41.5)for(const c of cars){const f=frontOf(c,node);if(f!==null)assert.ok(f<=.4,'a car is over the line at t='+clock.t.toFixed(1)+' (front '+f.toFixed(2)+')');}
  }
  assert.equal(crossedOnRed,0,'nobody crossed the line on red');
  assert.ok(maxQueue>=4,'a queue of at least four cars stood at the line, got '+maxQueue);
  assert.equal(entered.size,cars.length,'when it turned green they all went through');
});

test('on amber a car that can still stop stops, and one too close to stop goes through',()=>{
  const {sig,net,node}=junction(),avatar=[-45,45];
  const east=net.edges.find(e=>e.name==='Avenue'&&e.b===node);
  // Group 0 turns amber at 20 s and red at 23 s.
  for(const [startsAt,s,v,expectStop] of [[20.2,30,10,true],[20.2,88,11,false]]){
    const sim=createAmbient(net,{maxCars:0,lights:lightsOf(sig)});clock.t=startsAt;
    const car=addCar(sim,east,1,s,v);
    for(let i=0;i<20*20;i++){sim.step(.05,avatar,null);clock.t+=.05;if(clock.t>=28&&clock.t<30)break;}
    // At the end of the amber and the all-red pause, did it stop short or go through?
    const f=frontOf(car,node);
    if(expectStop)assert.ok(f!==null&&f<=.4,'a far car stopped before the line (front '+f?.toFixed(2)+')');
    else assert.ok(f===null||f>0,'a car about to reach the line went through (front '+f?.toFixed(2)+')');
  }
});

test('the other street gets its green while the first one waits',()=>{
  const {sig,net,node}=junction(),avatar=[-45,45],sim=createAmbient(net,{maxCars:0,lights:lightsOf(sig)});
  const south=net.edges.find(e=>e.name==='Street 0'&&e.b===node&&e.a.z<0)??net.edges.find(e=>e.name==='Street 0'&&e.a===node);
  const edge=net.edges.find(e=>e.name==='Street 0'&&(e.b===node)),dir=1;
  assert.ok(edge,'the street reaching the crossing from the north');
  clock.t=24; // group 1 is green from 25 to 37
  const car=addCar(sim,edge,dir,20,8);
  let wentThrough=null;
  for(let i=0;i<20*40;i++){
    sim.step(.05,avatar,null);clock.t+=.05;
    const f=frontOf(car,node);
    if(f!==null&&f>1&&wentThrough===null)wentThrough=clock.t;
  }
  assert.ok(wentThrough!==null,'a car of the cross street gets through');
  assert.ok(sig.lightAt(node.signal,0,1,wentThrough-1.5).light!=='red','it crossed on its own green (or the amber that followed)');
});

test('on the real map, with its lights, traffic never locks up, never stops in the road for ever and no car turns back on itself',()=>{
  const real=createSignals(file.signals,{roadsNear});let waitedAtLights=0;
  for(const spot of [[4109,-2248],[1609,-294],[5149,-1493]]){
    const net=buildRoadNet(roadsAround(index,spot[0],spot[1],700),{bad:new Set(),signals:real}),avatar=offRoad(net,spot);
    const withLights=[...net.nodes.values()].filter(n=>n.signal).length;
    assert.ok(withLights>5,'there are lights in the window ('+withLights+')');
    for(const seed of [5,6]){
      clock.t=seed*13;
      const sim=createAmbient(net,{maxCars:22,seed,lights:{at:(c,dx,dz)=>real.lightAt(c,dx,dz,clock.t)}});
      const view={sees:(x,z)=>Math.hypot(x-avatar[0],z-avatar[1])<90},last=new Map(),still=new Map();
      let worst=1,moved=0,waited=0,atLight=0;const idle=[],reason=new Map();
      for(let i=0;i<20*300;i++){
        sim.step(.05,avatar,view);clock.t+=.05;
        for(const c of sim.cars){
          const was=last.get(c.id);
          if(was&&Math.hypot(c.x-was[0],c.z-was[1])>.02){
            const dot=(c.dx*was[2]+c.dz*was[3]);worst=Math.min(worst,dot);moved++;
          }
          last.set(c.id,[c.x,c.z,c.dx,c.dz]);
          if(c.v<.15&&!c.dead&&Math.hypot(c.x-avatar[0],c.z-avatar[1])>12){still.set(c.id,(still.get(c.id)??0)+.05);if(c.atLight)atLight++;}else still.set(c.id,0);
          waited=Math.max(waited,still.get(c.id)??0);
          // Spec 0203 (rev. 2): a car that stands still for more than 20 s has a reason: a red light, a car ahead or the crossing beyond is full. Never "for nothing".
          if(c.atLight||c.exitWait||sim.gapOf(c,avatar)<Infinity)reason.set(c.id,clock.t);
          if((still.get(c.id)??0)>20&&clock.t-(reason.get(c.id)??0)>3)idle.push(`${c.leg.edge.name} at ${c.x|0},${c.z|0}${c.dead?' (dead)':''}`);
          assert.ok(!(c.dead&&c.deadFor>4&&Math.hypot(c.x-avatar[0],c.z-avatar[1])>9),'a car at the end of its street is taken off the road');
          // The cars of the sim are kept out of the way of the avatar and of each other.
        }
      }
      assert.ok(moved>2000,'cars drove ('+moved+')');
      assert.ok(worst>-.45,'a car turned back on itself (dot '+worst.toFixed(2)+')');
      waitedAtLights+=atLight;
      assert.deepEqual(idle,[],'cars stood still for nothing');
      assert.ok(waited<100,'no car stood still for '+waited.toFixed(0)+' s: the longest light is about a minute');
    }
  }
  assert.ok(waitedAtLights>200,'cars waited at the red lights of the busy avenue ('+waitedAtLights+' car-steps)');
});

test('the scripted cars of an avenue stop at the lights they drive through, and wait in line',()=>{
  const sig=createSignals([[0,0],[400,0]],{roadsNear:gridNear(grid())});
  for(const c of sig.crossings){sig.resolve(c);c.axis=[1,0];c.timing={gA:20,gB:12,amber:3,clear:2,period:42,offset:0};}
  const points=Array.from({length:81},(_,k)=>[-200+k*10,0]),clockNow={t:30};
  const plan={routes:[(()=>{const cum=[0];for(let i=1;i<points.length;i++)cum.push(cum[i-1]+10);return {id:'a',points,cum,length:cum.at(-1),slow:null,merge:null,mergeInto:null,speed:11};})()],sources:[{routes:['a'],weights:[1]}],parked:[],lanes:true};
  const traffic=createTraffic(plan,{maxCars:12,scatter:false,clock:()=>clockNow.t,lights:{covering:(x,z,slack)=>sig.covering(x,z,slack),at:(c,dx,dz)=>sig.lightAt(c,dx,dz,clockNow.t)}});
  let queued=0,crossedOnRed=0;
  for(let i=0;i<20*60;i++){
    traffic.step(.05,null);clockNow.t+=.05;
    const light=sig.lightAt(sig.crossings[0],1,0,clockNow.t);
    for(const car of traffic.cars){
      // Crossing the junction at x=0 (stop line 10 m before) while red for longer than the amber pause.
      if(car.x>-9&&car.x<5&&light.light==='red'&&clockNow.t%42>26&&clockNow.t%42<41)crossedOnRed++;
    }
    queued=Math.max(queued,traffic.cars.filter(c=>c.x<-9&&c.x>-60&&c.v<.3).length);
    for(const a of traffic.cars)for(const b of traffic.cars)if(a!==b&&b.x>a.x&&b.x-a.x<LENGTH-.2)assert.fail('two cars overlap at x='+a.x.toFixed(1));
  }
  assert.equal(crossedOnRed,0,'no scripted car is in the crossing while it is red');
  assert.ok(queued>=2,'a queue stood at the line');
});

// ---- spec 0203, review round: lanes and heads ----
test('every signal head has another for the traffic coming the other way, with the same light',()=>{
  installSignals([[100,100]],{roadsNear:()=>[{highway:'primary',points:[[0,100],[200,100]]}]});
  const world={features:[],bbox:[-500,-500,500,500],city:{}};
  const plan={stops:[],racks:[],benches:[],bins:[],postBoxes:[],lamps:[],docks:[],signals:[
    {id:'s1',x:92,z:108,yaw:0,armYaw:Math.PI,arm:5,roadYaw:Math.PI/2,vehicle:true}]};
  const furniture=buildStreetFurniture(world,plan,'high'),mesh=furniture.root.children.find(c=>c.name==='toronto:signal-lenses');
  const p=mesh.geometry.attributes.position.array,t1=mesh.geometry.attributes.aT1.array,facing=new Map();
  for(let tri=0;tri<p.length/9;tri+=8){ // one disc = 8 triangles; the amber lenses only
    const k=tri*3;if(t1[k*4+3]!==1)continue;
    const a=[p[k*3],p[k*3+1],p[k*3+2]],b=[p[k*3+3],p[k*3+4],p[k*3+5]],c=[p[k*3+6],p[k*3+7],p[k*3+8]];
    const u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n);
    const key=Math.round(n[0]/l)+','+Math.round(n[2]/l);facing.set(key,(facing.get(key)??0)+1);
    assert.equal(t1[k*4+2],0,'all of a street, both ways, is one group');
  }
  assert.equal(facing.size,2,'heads face two opposite ways: '+[...facing.keys()]);
  const [a,b]=[...facing.keys()].map(k=>k.split(',').map(Number));
  assert.deepEqual([a[0]+b[0],a[1]+b[1]],[0,0],'opposite');
  assert.equal([...facing.values()][0],[...facing.values()][1],'as many one way as the other');
  furniture.dispose();installSignals([]);
});

// Signed distance of a point to a way (positive to its right), and the nearest way.
function offsetFrom(point,way){
  let best=Infinity,sign=0;
  for(let i=1;i<way.points.length;i++){
    const a=way.points[i-1],b=way.points[i],vx=b[0]-a[0],vz=b[1]-a[1],l2=vx*vx+vz*vz,t=Math.max(0,Math.min(1,((point[0]-a[0])*vx+(point[1]-a[1])*vz)/l2));
    const cx=a[0]+vx*t,cz=a[1]+vz*t,d=Math.hypot(point[0]-cx,point[1]-cz);if(d<best){best=d;sign=Math.sign(vx*(point[1]-cz)-vz*(point[0]-cx));}
  }
  return best*sign;
}
test('on a carriageway of two lanes each car is in the middle of its own lane, never on the line between them',()=>{
  const spadina=read('../public/data/toronto-spadina.json'),plan=spadinaTrafficPlan(spadina);
  const all=spadina.drives,ways=all.filter(w=>w.tags.oneway==='yes'&&w.tags.lanes==='2'&&w.tags.name==='Spadina Avenue'&&Number(w.tags.width)>0);
  assert.ok(ways.length>5);
  let checked=0;
  for(const way of ways){
    const half=Number(way.tags.width)/4; // the middle of a lane: a quarter of the carriageway from its axis
    for(const route of plan.routes){
      for(let i=0;i<route.points.length;i+=6){
        const point=route.points[i];
        // Only where the route runs along this way (within 7 m of its axis) and far from its ends (the lanes ease at the joins).
        const o=offsetFrom(point,way),d=Math.abs(o);if(d>7)continue;
        if(all.some(w=>w!==way&&Math.abs(offsetFrom(point,w))<d))continue; // the nearest way is the one the route follows
        const nearEnd=Math.min(Math.hypot(point[0]-way.points[0][0],point[1]-way.points[0][1]),Math.hypot(point[0]-way.points.at(-1)[0],point[1]-way.points.at(-1)[1]));
        if(nearEnd<40)continue;
        assert.ok(Math.abs(d-half)<.9,`${route.id} at ${point.map(Math.round)} is ${d.toFixed(1)} m from the axis of way ${way.osmId}, lane middle ${half.toFixed(1)} m`);
        checked++;
      }
    }
  }
  assert.ok(checked>200,'checked '+checked);
});
test('two cars going opposite ways never share an axis: the routes of the two directions keep a lane apart, but for the few metres where two carriageways join',()=>{
  const ov=read('../public/data/toronto-overview.json'),spadina=read('../public/data/toronto-spadina.json');
  const yonge=yongeTrafficPlan(ov.yongeDrives),sheppard=crossingTrafficPlan(ov.crossDrives);
  const plans=[['spadina',spadinaTrafficPlan(spadina).routes],['yonge',yonge.routes.filter(r=>r.id.startsWith('yonge'))],['sheppard',sheppard.routes.filter(r=>r.id.startsWith('sheppard'))]];
  for(const [name,routes] of plans){
    const up=routes.filter(r=>r.id.includes('-up-')),down=routes.filter(r=>r.id.includes('-down-'));
    assert.ok(up.length&&down.length,name+' has both ways');
    let side=0,longest=0,run=0;
    for(const a of up)for(const b of down){
      run=0;
      for(let i=0;i<a.points.length;i+=3){
        const p=a.points[i];let d=Infinity;
        for(let j=0;j<b.points.length;j+=3)d=Math.min(d,Math.hypot(p[0]-b.points[j][0],p[1]-b.points[j][1]));
        if(d<12)side++;
        if(d<2.2){run++;longest=Math.max(longest,run);}else run=0;
      }
    }
    assert.ok(side>50,name+': the two ways run side by side somewhere');
    assert.ok(longest*1.5<30,`${name}: opposite lanes lie within 2.2 m of each other for ${(longest*1.5).toFixed(0)} m`);
  }
});
test('a stop line covers the carriageways of a divided avenue: a crossing reaches 20 m or more from its centre',()=>{
  const sig=createSignals(file.signals,{roadsNear});
  // Spadina Ave at Bloor St: the signal nodes lie on both carriageways.
  const c=sig.covering(4976,-1511);
  assert.ok(c&&c.reach>=22,'the crossing at Spadina and Bloor reaches '+c?.reach);
  assert.equal(sig.covering(4961,-1520)?.id,c.id,'the western carriageway belongs to it');
  assert.equal(sig.covering(4990,-1500)?.id,c.id,'so does the eastern one');
  assert.equal(sig.covering(5400,-3000),null,'open ground belongs to none');
});
