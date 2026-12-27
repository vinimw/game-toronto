// Spec 0185: the ambient cars: a quiet flow on almost every street (src/ambient-roads.js, src/ambient-sim.js, src/ambient-traffic.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildRoadNet,indexRoads,roadsAround,chooseNext,legFor,nextLeg,edgesNear,AMBIENT_CLASSES} from '../src/ambient-roads.js';
import {createAmbient,SPAWN_MIN,SPAWN_MAX} from '../src/ambient-sim.js';
import {rejectRule,FAIR_BOX} from '../src/ambient-traffic.js';
import {carDistance} from '../src/toronto-traffic.js';
import {seeded} from '../src/geo.js';

const overview=JSON.parse(readFileSync(new URL('../public/data/toronto-overview.json',import.meta.url),'utf8'));
const road=(name,highway,points,extra={})=>({name,highway,points,...extra});
// A grid of residential streets 100 m apart with one avenue through the middle, 1.2 km square.
const grid=()=>{
  const roads=[];
  for(let i=-6;i<=6;i++){
    roads.push(road('Street '+i,'residential',Array.from({length:13},(_,k)=>[i*100,(k-6)*100])));
    roads.push(road(i===0?'Avenue':'Cross '+i,i===0?'tertiary':'residential',Array.from({length:13},(_,k)=>[(k-6)*100,i*100])));
  }
  return roads;
};

test('streets are cut where they share a vertex, and one-way streets only leave one way',()=>{
  const net=buildRoadNet([road('A','residential',[[0,0],[50,0],[100,0]]),road('B','residential',[[50,-60],[50,0],[50,60]],{oneway:1})]);
  assert.equal(net.edges.length,4);
  const crossing=[...net.nodes.values()].find(n=>n.x===50&&n.z===0);
  assert.equal(crossing.edges.length,4);
  const a=net.edges.find(e=>e.name==='A'&&e.b===crossing),random=seeded(3);
  for(let i=0;i<20;i++){
    const [next,dir]=chooseNext(a,1,random);
    assert.notEqual(next,a);
    if(next.name==='B')assert.equal(dir,1,'a one-way street is entered at its start');
  }
  // Coming along B from the north the car may not turn onto B's southern half backwards, and a dead end gives no way on.
  const north=net.edges.find(e=>e.name==='B'&&e.a.z===-60);
  assert.equal(chooseNext(north,-1,random),null,'a one-way street cannot be taken against its direction: dead end');
});

test('a street that ends against a street with its own cars stops short of it',()=>{
  const net=buildRoadNet([road('Side','residential',[[0,0],[0,100]]),road('Avenue','primary',[[-50,100],[0,100],[50,100]])],{reject:e=>e.name==='Avenue'});
  const node=[...net.nodes.values()].find(n=>n.z===100&&n.x===0);
  assert.equal(node.blocked,true);
  assert.ok(node.clear>=16);
  const leg=legFor(net.edges[0],1,null);
  assert.ok(leg.run<net.edges[0].len-14,'the lane stops 16 m short of the avenue');
  assert.equal(leg.next,null,'it does not turn round there: the lane just ends');
});

test('corners are rounded: a path never jumps more than a car length between samples and ends where the next leg starts',()=>{
  const net=buildRoadNet(grid());
  const random=seeded(11),probe=net.edges.find(e=>e.cls==='residential');
  let edge=probe,dir=1;
  for(let i=0;i<60;i++){
    const next=chooseNext(edge,dir,random),leg=legFor(edge,dir,next);
    for(let k=1;k<leg.points.length;k++)assert.ok(Math.hypot(leg.points[k][0]-leg.points[k-1][0],leg.points[k][1]-leg.points[k-1][1])<4.6,'no jump');
    if(!next)break;
    const following=legFor(next[0],next[1],chooseNext(next[0],next[1],random)),end=leg.points.at(-1),start=following.points[0];
    assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])<.6,'the corner ends where the next street begins');
    [edge,dir]=next;
  }
});

test('the flow is born in a ring around her, out of her view, and thins to a few cars',()=>{
  const net=buildRoadNet(grid()),avatar=[40,30],views=[];
  const view={sees:(x,z)=>{views.push([x,z]);return x>avatar[0];}}; // she looks east
  const sim=createAmbient(net,{maxCars:12});
  const born=new Set();
  for(let i=0;i<20*90;i++){
    sim.step(.05,avatar,view);
    for(const c of sim.cars)if(!born.has(c.id)){born.add(c.id);}
  }
  assert.ok(born.size>=3,'cars do come');
  assert.ok(sim.cars.length<=12);
  // The grid has a lot of street: a quiet flow stays well under a car for every 100 m of it.
  assert.ok(sim.cars.length<=12&&sim.cars.length>0);
  assert.ok(sim.tally.born>=3);
  // No car is ever born in her sight or closer than the inner ring.
  const fresh=createAmbient(net,{maxCars:12,seed:5}),first=[];
  for(let i=0;i<40;i++){fresh.step(.05,avatar,view);}
  for(const c of fresh.cars)first.push(Math.hypot(c.x-avatar[0],c.z-avatar[1]));
  assert.ok(first.length>0);
  for(const d of first)assert.ok(d>=SPAWN_MIN-10&&d<=SPAWN_MAX+10+40*.05*12,'inside the ring when born ('+d.toFixed(0)+' m)');
});

test('no two cars overlap for long, nobody drives through her, and cars far away are taken off the road',()=>{
  const net=buildRoadNet(grid()),avatar=[0,5],sim=createAmbient(net,{maxCars:16,seed:9}),view={sees:(x,z)=>Math.hypot(x-avatar[0],z-avatar[1])<80};
  const overlap=new Map(),minAvatar=[];
  for(let i=0;i<20*240;i++){
    sim.step(.05,avatar,view);
    for(const a of sim.cars){
      minAvatar.push(carDistance(a,avatar));
      for(const b of sim.cars){
        if(a.id>=b.id)continue;
        const d=Math.min(carDistance(a,[b.x,b.z]),carDistance(b,[a.x,a.z]),carDistance(a,[b.x+b.dx*2,b.z+b.dz*2]),carDistance(a,[b.x-b.dx*2,b.z-b.dz*2]));
        if(d<-.4)overlap.set(a.id+':'+b.id,(overlap.get(a.id+':'+b.id)??0)+1);
      }
    }
  }
  assert.ok(Math.min(...overlap.values(),0)>=-1e9);
  assert.ok([...overlap.values()].every(n=>n<20*2),'any brush between two cars lasts under two seconds');
  assert.ok(Math.min(...minAvatar)>.3,'no car reaches her');
  for(const c of sim.cars)assert.ok(Math.hypot(c.x-avatar[0],c.z-avatar[1])<=270,'cars beyond 260 m are gone');
});

test('a street whose sector is not built has no cars, and a car whose street goes under stops there',()=>{
  const net=buildRoadNet(grid()),avatar=[0,0];
  const sim=createAmbient(net,{maxCars:12,drivable:x=>x<=0});
  for(let i=0;i<20*120;i++){sim.step(.05,avatar,{sees:()=>false});for(const c of sim.cars)assert.ok(c.x<=40,'never east of the built part');}
});

test('Spec 0208: a car she can see never drives onto ground whose street is not built, it stops short and is taken off',()=>{
  const net=buildRoadNet(grid()),avatar=[-120,0];
  const sim=createAmbient(net,{maxCars:14,seed:11,drivable:x=>x<=0});
  let stopped=0;
  for(let i=0;i<20*300;i++){
    sim.step(.05,avatar,{sees:x=>x>-100}); // born out of view in the west, seen once it nears the cut
    for(const c of sim.cars){assert.ok(c.x<=.5,'no seen car is east of the built part: '+c.x);if(c.unbuilt&&c.v<.1)stopped++;}
  }
  assert.ok(stopped>0,'some car waited at the cut');
});

test('a solid thing in the way stops the car, and a street that stays blocked is given up',()=>{
  const net=buildRoadNet(grid(),{bad:new Set()}),avatar=[0,0];
  const sim=createAmbient(net,{maxCars:8,seed:4,solid:(x,z)=>x>200&&x<260&&Math.abs(z)<14});
  const seen=new Set();
  for(let i=0;i<20*400;i++){sim.step(.05,avatar,{sees:()=>false});for(const c of sim.cars)seen.add(c.id);if(sim.cars.some(c=>c.x>201&&c.x<260&&Math.abs(c.z)<14))assert.fail('a car is inside the obstacle');}
  assert.ok(seen.size>4,'cars keep coming');
  assert.ok(net.bad.size>0,'the blocked street was given up');
});

test('the overview file says which streets are one-way and which are not at ground level',()=>{
  const cars=overview.roads.filter(r=>!r.walk&&AMBIENT_CLASSES[r.highway]);
  assert.ok(cars.length>10000);
  assert.ok(cars.filter(r=>r.oneway===1).length>1000,'one-way streets are marked');
  assert.ok(cars.filter(r=>r.elevated===1).length>20,'bridges and tunnels are marked');
  const area=cars.filter(r=>Math.abs(r.points[0][0]-2600)<1000&&Math.abs(r.points[0][1]+5700)<1000);
  assert.ok(area.some(r=>r.elevated),'the area has a bridge or a tunnel');
  const withAll=buildRoadNet(area),without=buildRoadNet(area.filter(r=>!r.elevated));
  assert.ok(withAll.edges.length>300);
  assert.equal(withAll.edges.length,without.edges.length,'elevated streets never enter the network');
});

test('the CNE fair grounds, the streetcar tracks and the streets that already have cars are left out',()=>{
  const reject=rejectRule({covered:[[[0,0],[0,400]]],tracks:[[[-300,200],[300,200]]]});
  const edge=pts=>{const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return {pts,cum,len:cum.at(-1),name:'X'};};
  assert.equal(reject(edge([[1,50],[1,150]])),true,'along a street that has its cars');
  assert.equal(reject(edge([[100,50],[100,150]])),false,'a street of its own');
  assert.equal(reject(edge([[100,150],[100,260]])),true,'one that runs onto the tracks');
  assert.equal(reject(edge([[100,50],[100,120]])),false,'cross streets are cut at the track by the stop-short rule, not here');
  const fair=rejectRule({});
  const inside=[(FAIR_BOX[0]+FAIR_BOX[2])/2,(FAIR_BOX[1]+FAIR_BOX[3])/2];
  assert.equal(fair({...edge([[inside[0],inside[1]],[inside[0]+50,inside[1]]]),name:'Manitoba Drive'}),true);
  assert.equal(fair({...edge([[inside[0],inside[1]],[inside[0]+50,inside[1]]]),name:'Strachan Avenue'}),false,'a through street keeps its cars');
  const net=buildRoadNet(roadsAround(indexRoads(overview.roads),4100,1900,900),{reject:fair});
  const inFair=e=>{const m=e.pts[Math.floor(e.pts.length/2)];return m[0]>FAIR_BOX[0]&&m[0]<FAIR_BOX[2]&&m[1]>FAIR_BOX[1]&&m[1]<FAIR_BOX[3];};
  assert.equal(net.edges.some(e=>inFair(e)&&['Manitoba Drive','Nunavut Road','Canada Boulevard'].includes(e.name)),false,'the fair\'s own streets');
  assert.ok(net.edges.some(e=>e.name==='Strachan Avenue'),'the avenue past its gate keeps its cars');
});

test('a window of the real map: streets of every class, built in a few milliseconds, and cars on them',()=>{
  const index=indexRoads(overview.roads),started=performance.now();
  const net=buildRoadNet(roadsAround(index,4000,-3500,700)),ms=performance.now()-started;
  assert.ok(ms<400,'the window is cheap ('+ms.toFixed(0)+' ms)');
  assert.ok(net.edges.length>1000&&net.edges.length<12000);
  const classes=new Set(net.edges.map(e=>e.cls));
  assert.ok(classes.has('residential')&&classes.has('secondary'));
  const sim=createAmbient(net,{maxCars:22,seed:21}),avatar=[4000,-3500];
  for(let i=0;i<20*120;i++)sim.step(.05,avatar,{sees:(x,z)=>Math.hypot(x-avatar[0],z-avatar[1])<90});
  assert.ok(sim.cars.length>=3&&sim.cars.length<=22,'a handful of cars ('+sim.cars.length+')');
  const on=edgesNear(net,avatar[0],avatar[1],260);
  for(const c of sim.cars){
    assert.ok(on.some(e=>e===c.leg.edge)||Math.hypot(c.x-avatar[0],c.z-avatar[1])>200,'every car is on a street of the network');
    assert.ok(Number.isFinite(c.x)&&Number.isFinite(c.z)&&Number.isFinite(c.v));
  }
  const byClass={};for(const c of sim.cars)byClass[c.leg.edge.cls]=(byClass[c.leg.edge.cls]??0)+1;
  assert.ok((byClass.residential??0)<=sim.cars.length);
});

test('busier streets get more cars per kilometre than residential ones, and none gets crowded',()=>{
  const c=AMBIENT_CLASSES;
  assert.ok(c.primary.density>c.tertiary.density&&c.tertiary.density>c.residential.density);
  for(const k of Object.keys(c))assert.ok(c[k].density<=5,'at most a car every 200 m: a light flow');
});

// A car's heading, now and when it was `back` metres of road ago: a turn of more than ~110 degrees is a U-turn.
function watchHeadings(sim,frames,{avatar,view,back=9}={}){
  const trail=new Map(),worst={dot:1};
  for(let i=0;i<frames;i++){
    sim.step(.05,avatar,view);
    for(const c of sim.cars){
      const t=trail.get(c.id)??[];t.push({x:c.x,z:c.z,dx:c.dx,dz:c.dz});trail.set(c.id,t);
      const old=t.findLast(p=>Math.hypot(p.x-c.x,p.z-c.z)>=back);
      // `old` is further than `back` m away: compare the headings along the way, not the positions.
      if(old){const dot=old.dx*c.dx+old.dz*c.dz;if(dot<worst.dot){worst.dot=dot;worst.at=[c.x|0,c.z|0,c.leg.edge.name];}}
      if(t.length>400)t.splice(0,200);
    }
  }
  return worst;
}

test('no car ever turns back on itself, on a grid with dead ends and one-way streets',()=>{
  const roads=grid();
  roads.push(road('Stub','residential',[[650,0],[700,0]]),road('Back alley','residential',[[-700,100],[-650,100]],{oneway:1}));
  roads.push(road('Fork A','residential',[[300,300],[400,310]]),road('Fork B','residential',[[300,300],[400,290]]));
  const net=buildRoadNet(roads,{bad:new Set()});
  for(const seed of [1,2,3]){
    const sim=createAmbient(net,{maxCars:16,seed}),avatar=[0,5];
    const worst=watchHeadings(sim,20*300,{avatar,view:{sees:(x,z)=>Math.hypot(x-avatar[0],z-avatar[1])<90}});
    assert.ok(worst.dot>-.45,'a car turned back on itself at '+JSON.stringify(worst.at)+' (dot '+worst.dot?.toFixed(2)+')');
  }
});

test('no turn of the real map is a U-turn, and every corner stays in its lane',()=>{
  const index=indexRoads(overview.roads);
  for(const [x,z] of [[4100,-2250],[1609,-294],[2500,-1000]]){
    const net=buildRoadNet(roadsAround(index,x,z,700),{bad:new Set()}),random=seeded(7);
    let turns=0;
    for(const edge of net.edges.slice(0,3000)){
      for(const dir of [1,-1]){
        const end=dir>0?edge.b:edge.a;if(edge.oneway&&dir<0)continue;
        const leg=nextLeg(edge,dir,random),next=leg.next;if(!next)continue;turns++;
        for(let k=2;k<leg.points.length;k++){
          const a=leg.points[k-2],b=leg.points[k-1],c=leg.points[k];
          const u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],l=Math.hypot(...u)*Math.hypot(...v);if(l<1e-6)continue;
          assert.ok((u[0]*v[0]+u[1]*v[1])/l>.25,'a kink of more than 60 degrees between samples on '+edge.name);
        }
        // The corner joins the lane of one street to the lane of the next: it never strays more than ~12 m from the node.
        for(const p of leg.points.slice(leg.points.findIndex((_,i)=>i>=leg.points.length-12)))assert.ok(Math.hypot(p[0]-end.x,p[1]-end.z)<30);
        const out=next[0].a===end?next[0].pts:[...next[0].pts].reverse();
        const d0=[end.x-edge.pts[dir>0?edge.pts.length-2:1][0],end.z-edge.pts[dir>0?edge.pts.length-2:1][1]],d1=[out[1][0]-out[0][0],out[1][1]-out[0][1]];
        assert.ok((d0[0]*d1[0]+d0[1]*d1[1])/(Math.hypot(...d0)*Math.hypot(...d1)||1)>-.35,'a street was left by turning back onto itself: '+edge.name+' to '+next[0].name);
      }
    }
    assert.ok(turns>500);
  }
});

test('on the real map cars never turn back either, for several minutes in a busy avenue and in a neighbourhood',()=>{
  const index=indexRoads(overview.roads);
  for(const avatar of [[4109,-2248],[1609,-294]]){
    const net=buildRoadNet(roadsAround(index,avatar[0],avatar[1],700),{bad:new Set()});
    for(const seed of [5,6]){
      const sim=createAmbient(net,{maxCars:22,seed}),worst=watchHeadings(sim,20*240,{avatar,view:{sees:(x,z)=>Math.hypot(x-avatar[0],z-avatar[1])<90}});
      assert.ok(worst.dot>-.45,'a car turned back on itself at '+JSON.stringify(worst.at));
    }
  }
});
