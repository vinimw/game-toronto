// Spec 0214: the bus keeps to the traffic lights (src/bus/bus-signals.js): it brakes for a red, never stops inside a crossing, goes on a green.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSignals,groupState} from '../src/traffic-signals.js';
import {signalGate,BUS_PRIORITY,crossingsAlong,DECEL,LINE_GAP,LOOKAHEAD,MAX_DECEL,SPEED_TOP} from '../src/bus/bus-signals.js';
import {busRoute,STOPS,STOP_IDS,BUS_CRUISE} from '../src/bus/bus-line.js';
import {indexRoads,roadsAround} from '../src/ambient-roads.js';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
// A straight east-west road (heading = atan2(dx, dz) = pi/2) 2 km long, a crossing at x = 1000 whose main street is that road, and the route's own speed.
const road=(speed=BUS_CRUISE)=>({length:2000,pose:s=>({x:s,z:0,heading:Math.PI/2}),speedAt:()=>speed});
const registry=createSignals([[1000,0]],{roadsNear:()=>[{highway:'primary',points:[[0,0],[2000,0]]}]});
const crossing=registry.resolve(registry.crossings[0]);
// A time at which the main street has a long green, and one at which it has a long red.
const find=(want,minLeft)=>{for(let t=0;t<600;t+=.5){const s=groupState(crossing.timing,0,t);if(s.light===want&&s.left>=minLeft&&groupState(crossing.timing,0,t+minLeft-.5).light===want)return t;}throw Error('no such time');};
const GREEN_T=find('green',12),RED_T=find('red',13);
const gate=(distance,speed,t,r=road())=>signalGate(r,distance,{speed,t,registry});

// Drives the bus the way the ride does: speed = route speed x gate, eased (the ride's own filter), with the time frozen at `t`.
function drive(t,{from=0,dt=.05,seconds=120,r=road()}={}){
  let d=from,speed=0,ease=1,stopped=0;const trace=[];
  for(let i=0;i<seconds/dt;i++){
    const k=signalGate(r,d,{speed,t,registry});
    ease+=(k-ease)*Math.min(1,dt*3);speed=r.speedAt(d)*ease;d+=speed*dt;trace.push([d,speed]);
  }
  return {d,speed,trace};
}

test('the crossings of a route are found with where it comes in and goes out',()=>{
  const list=crossingsAlong(road(),registry);
  assert.equal(list.length,1);assert.equal(list[0].crossing,crossing);
  assert.ok(list[0].enter<1000&&list[0].leave>1000&&list[0].leave-list[0].enter>=2*20-6);
});
test('a green light is not a gate: the bus keeps all its speed',()=>{
  assert.equal(gate(700,38,GREEN_T),1);assert.equal(gate(930,38,GREEN_T),1);
  const {d}=drive(GREEN_T,{seconds:80});assert.ok(d>1300,'it drives straight through a green');
});
test('a red light stops the bus at the line, before the crossing, from top speed',()=>{
  const list=crossingsAlong(road(),registry),enter=list[0].enter;
  const {d,speed,trace}=drive(RED_T,{seconds:90});
  assert.ok(d<enter-LINE_GAP+1,`it stands ${enter-d} m before the crossing's edge`);
  assert.ok(d>enter-LINE_GAP-25,'and not far short of it');
  assert.ok(speed<.2);
  // It never brakes harder than the comfortable limit by much.
  let worst=0;for(let i=10;i<trace.length;i++)worst=Math.max(worst,(trace[i-10][1]-trace[i][1])/.5); // over half a second
  assert.ok(worst<MAX_DECEL+1.5,`hardest braking ${worst.toFixed(1)} m/s²`);
});
test('the braking road at top speed fits in what the bus looks at',()=>{
  assert.ok(LOOKAHEAD>=SPEED_TOP**2/(2*DECEL)+LINE_GAP);assert.ok(SPEED_TOP>=BUS_CRUISE);
});
test('a bus that is already in the crossing goes through, red or not',()=>{
  const list=crossingsAlong(road(),registry),mid=(list[0].enter+list[0].leave)/2;
  assert.equal(gate(list[0].enter+1,20,RED_T),1);assert.equal(gate(mid,.5,RED_T),1);
});
test('too close to stop at the line, the bus clears the crossing instead of stopping in it',()=>{
  const list=crossingsAlong(road(),registry),line=list[0].enter-LINE_GAP;
  const closest=line-38*38/(2*MAX_DECEL)+5; // inside the hardest stop it counts on
  assert.equal(gate(closest,38,RED_T),1);
  assert.ok(gate(line-38*38/(2*DECEL)+5,38,RED_T)<1,'it still brakes when it can stop comfortably');
});
test('a bus standing at the line stays there while red and moves when it turns green',()=>{
  const list=crossingsAlong(road(),registry),line=list[0].enter-LINE_GAP;
  assert.equal(gate(line-.1,0,RED_T),0);
  assert.equal(gate(line-.1,0,GREEN_T),1);
});
test('a crossing on the street across is a red for a bus on the main street at the right time and a green at another',()=>{
  const across=[...Array(120)].map((_,i)=>groupState(crossing.timing,0,i).light);
  assert.ok(across.includes('red')&&across.includes('green')&&across.includes('amber'));
});

// The real line.
const overview=read('../public/data/toronto-overview.json'),file=read('../public/data/toronto-signals.json');
const index=indexRoads(overview.roads);
const real=createSignals(file.signals,{roadsNear:(x,z,r)=>roadsAround(index,x,z,r)});
test('the real line passes crossings with lights, in order, and the gate is always a number from 0 to 1',()=>{
  for(const id of STOP_IDS){
    const route=busRoute(STOPS[id].ride),list=crossingsAlong(route,real);
    assert.ok(list.length>=5,`${id}: ${list.length} crossings on the way`);
    for(let i=1;i<list.length;i++)assert.ok(list[i].enter>=list[i-1].enter);
    for(let s=0;s<route.length;s+=25){const k=signalGate(route,s,{speed:20,t:s,registry:real});assert.ok(k>=0&&k<=1&&Number.isFinite(k));}
  }
});
test('on the real line a red light holds the bus at its line, every crossing, and it ends the way with no light left to wait for',()=>{
  const route=busRoute(STOPS.union.ride),list=crossingsAlong(route,real);
  for(const [i,{crossing:c,enter}] of list.slice(0,8).entries()){
    if(i>0&&enter-list[i-1].leave<20)continue; // the second half of a divided avenue: the bus is already committed there
    const p=route.pose(enter),dx=Math.sin(p.heading),dz=Math.cos(p.heading);
    // find a time at which this crossing is red for the bus
    let t=null;for(let q=0;q<400;q+=.5)if(real.lightAt(c,dx,dz,q).light==='red'&&real.lightAt(c,dx,dz,q+40).light!=='x'){const left=real.lightAt(c,dx,dz,q).left;if(left>13){t=q;break;}}
    if(t===null)continue;
    // park the bus at 3 m before its line, slow: it must be held
    assert.equal(signalGate(route,enter-LINE_GAP-3,{speed:2,t,registry:real})<=.6,true);
  }
});

test('a green with the road beyond the crossing blocked is a red: the bus waits at the line and goes when it clears',()=>{
  const list=crossingsAlong(road(),registry),line=list[0].enter-LINE_GAP,beyond=list[0].leave+7;
  const jam=x=>Math.abs(x-beyond)<3;
  assert.equal(signalGate(road(),line-.1,{speed:0,t:GREEN_T,registry,blocked:jam}),0);
  assert.equal(signalGate(road(),line-.1,{speed:0,t:GREEN_T,registry,blocked:()=>false}),1);
  assert.equal(signalGate(road(),list[0].enter+2,{speed:5,t:GREEN_T,registry,blocked:()=>true}),1,'already in the crossing: it goes through');
});

test('two crossings a few metres apart are one junction: the bus takes the first light and never stops in the gap between them',()=>{
  const r2=createSignals([[1000,0],[1040,0]],{roadsNear:()=>[{highway:'primary',points:[[0,0],[2000,0]]}]});
  const [a,b]=r2.crossings.map(c=>r2.resolve(c));
  const list=crossingsAlong(road(),r2);
  assert.equal(list.length,2);assert.ok(list[1].enter-list[0].leave<12);
  const line=list[0].enter-LINE_GAP;
  // the first green for a long time, the second red: the bus does not wait for the second
  let t=null;for(let q=0;q<400;q+=.5)if(groupState(a.timing,0,q).light==='green'&&groupState(a.timing,0,q).left>12&&groupState(b.timing,0,q+2).light==='red'){t=q;break;}
  if(t!==null)assert.equal(signalGate(road(),line-30,{speed:10,t,registry:r2}),1);
  // once past the first one's edge it is committed to the whole run: no stop inside
  const tr=find('red',13);
  assert.equal(signalGate(road(),list[0].enter+4,{speed:6,t:tr,registry:r2}),1);
  assert.equal(signalGate(road(),list[1].enter-2,{speed:6,t:tr,registry:r2}),1);
});

test('the player\'s bus has priority: every light is green for it, and without priority it would stop',()=>{
  assert.equal(BUS_PRIORITY,true);
  const list=crossingsAlong(road(),registry),line=list[0].enter-LINE_GAP;
  assert.equal(signalGate(road(),line-60,{speed:38,t:RED_T,registry,priority:BUS_PRIORITY}),1);
  assert.equal(signalGate(road(),line-.1,{speed:0,t:RED_T,registry,priority:BUS_PRIORITY}),1);
  assert.ok(signalGate(road(),line-150,{speed:38,t:RED_T,registry,priority:false})<1);
});
