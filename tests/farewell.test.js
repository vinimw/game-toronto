// Spec 0129: the farewell ride to the airport.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGameState} from '../src/game-state.js';
import {PRODUCTS,createEconomy} from '../src/economy.js';
import {memories} from '../src/memories.js';
import {spawnPoint} from '../src/spawn-link.js';
import {ANCHORS,HOME_BBOX,HOME_RADIUS,HOME_SPAWN,PHONE_SPAWN,homeSolids,nearestAnchor} from '../src/home/home-layout.js';
import {createWalkTest} from '../src/movement.js';
import {createHomeActions} from '../src/home/home-actions.js';
import {FAREWELL_LINES} from '../src/farewell/farewell-lines.js';
import {DROP_OFF,createTrip,farewellFlag,farewellOpen,lineAt} from '../src/farewell/farewell-trip.js';
import {ACCEL,BRAKE,CRUISE,LANE,ROUTE_DATA,createRoute,roundCorners,streetName} from '../src/farewell/farewell-route.js';

const ids=memories.map(m=>m.id);

test('the ride opens when all memories but the allowed ones are found, and never before',()=>{
  assert.equal(farewellOpen([],memories),false);
  assert.equal(farewellOpen(ids.slice(0,1),memories),false);
  assert.equal(farewellOpen(ids.slice(0,ids.length-1),memories),true,'one missing is allowed');
  assert.equal(farewellOpen(ids,memories),true);
  assert.equal(farewellOpen(ids.slice(0,2),memories,{rule:{missingAllowed:0}}),false);
  assert.equal(farewellOpen(ids,memories,{rule:{missingAllowed:0}}),true);
  assert.equal(farewellOpen([],memories,{override:true}),true,'test links open it without the memories');
  // A final memory (the airport\'s) is not counted: it is the one she finds at the end.
  const withFinal=[...memories,{id:'airport',final:true}];
  assert.equal(farewellOpen(ids,withFinal,{rule:{missingAllowed:0}}),true);
});

test('only the two known test flags are accepted',()=>{
  assert.equal(farewellFlag('open'),'open');assert.equal(farewellFlag('ride'),'ride');
  assert.equal(farewellFlag('yes'),null);assert.equal(farewellFlag(null),null);
});

test('the words are in order along the way, never overlap, stay inside the ride and are marked as drafts until the owner writes them',()=>{
  let end=-1;
  for(const line of FAREWELL_LINES){
    assert.ok(line.from>=end&&line.to>line.from&&line.from>=0&&line.to<=1.02,line.id);
    assert.ok(line.text.trim().length>0);
    end=line.to;
  }
  assert.ok(FAREWELL_LINES.some(l=>l.draft),'the first-person lines are drafts');
  assert.ok(FAREWELL_LINES.filter(l=>!l.draft).every(l=>l.system),'a line that is not a draft is plain narration');
  assert.equal(lineAt(FAREWELL_LINES[2].from,FAREWELL_LINES)?.id,FAREWELL_LINES[2].id);
  assert.equal(lineAt(.995,FAREWELL_LINES)?.id,'arrived');
});

test('the route runs from her front door to the drop-off along connected streets',()=>{
  const pts=ROUTE_DATA.points,gap=Math.max(...pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1])));
  assert.ok(gap<260,'no jump between two points of the road: '+gap);
  assert.ok(Math.hypot(pts[0][0]-4468.4,pts[0][1]+3660.2)<30,'starts on the road outside 6 Parkwood Ave');
  assert.ok(Math.hypot(pts.at(-1)[0]-DROP_OFF.position[0],pts.at(-1)[1]-DROP_OFF.position[1])<30,'ends at the drop-off');
  assert.ok(ROUTE_DATA.length>5000&&ROUTE_DATA.length<9000);
  assert.deepEqual(ROUTE_DATA.streets.map(s=>s[0]).slice(0,1),['Parkwood Avenue']);
});

test('the driven line is smooth, in the right-hand lane, and the car slows for turns and stops at both ends',()=>{
  const route=createRoute(),pts=route.points;
  let worst=0;
  for(let i=2;i<pts.length;i++){
    const a=Math.atan2(pts[i-1][0]-pts[i-2][0],pts[i-1][1]-pts[i-2][1]),b=Math.atan2(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    worst=Math.max(worst,Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a))));
  }
  assert.ok(worst<.75,'no corner sharper than the car can take in one step: '+worst);
  const start=route.pose(0),next=route.pose(10),h=start.heading;
  // The lane is on her right: east of the centre when she faces north.
  const centre=ROUTE_DATA.points[0];
  assert.ok(Math.abs((start.x-centre[0])*-Math.cos(h)+(start.z-centre[1])*Math.sin(h)-LANE)<1.2,'a lane to the right of the line');
  assert.ok(next.x!==start.x||next.z!==start.z);
  assert.ok(route.speedAt(0)<2&&route.speedAt(route.length)<2,'at rest at both ends');
  let top=0;for(let s=0;s<route.length;s+=10)top=Math.max(top,route.speedAt(s));
  assert.ok(top<=CRUISE+1e-9&&top>CRUISE*.9,'it reaches its cruising speed');
  for(let s=10;s<route.length;s+=10){
    const dv=route.speedAt(s)**2-route.speedAt(s-10)**2;
    assert.ok(dv<=2*ACCEL*10*1.06&&-dv<=2*BRAKE*10*1.06,'acceleration and braking are within reach at '+s);
  }
  const minutes=route.seconds()/60;
  assert.ok(minutes>3&&minutes<7,'a ride of a few minutes: '+minutes);
  assert.equal(route.streetAt(1),'Parkwood Ave');assert.equal(route.streetAt(route.length),'Eireann Quay');
});

test('a corner is rounded and a straight line is left alone',()=>{
  const rounded=roundCorners([[0,0],[100,0],[100,100]],9);
  assert.ok(rounded.length>3&&rounded.every(([x,z])=>x<=100&&z>=0&&!(x>91&&z<9&&Math.hypot(x-100,z)<2)));
  assert.deepEqual(roundCorners([[0,0],[50,0],[100,0]]),[[0,0],[50,0],[100,0]]);
  assert.equal(streetName('St. Clair Avenue West'),'St Clair Ave West');assert.equal(streetName('Fort York Boulevard'),'Fort York Blvd');
});

test('pausing stops the whole ride and it goes on from the same place; a car held by the map creeps and the words wait',()=>{
  const route=createRoute(),trip=createTrip(route);
  trip.step(5);const there=trip.distance;assert.ok(there>0);
  trip.pause();trip.step(5);trip.step(100);
  assert.equal(trip.distance,there,'nothing advances while paused');assert.equal(trip.speed,0);
  trip.resume();trip.step(1);assert.ok(trip.distance>there);
  const before=trip.distance;trip.step(1,0);assert.equal(trip.distance,before,'held completely when the map ahead is not there');
  trip.step(1,.1);assert.ok(trip.distance>before&&trip.distance-before<3);
  assert.equal(trip.toggle().paused,true);assert.equal(trip.toggle().paused,false);
  trip.step(-1);trip.step(NaN);
  for(let i=0;i<4000&&!trip.done;i++)trip.step(.25);
  assert.equal(trip.done,true);assert.equal(trip.share,1);assert.equal(trip.line?.id,'arrived');
});

test('the phone is offered only when the ride is open, and it takes no money',()=>{
  const data=new Map(),gs=createGameState({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}),eco=createEconomy(gs,{now:()=>1e6});
  let open=false;const actions=createHomeActions(eco,gs,{farewellOpen:()=>open}),before=eco.balance();
  assert.equal(actions.at('phone'),null);
  open=true;assert.equal(actions.at('phone').label,ANCHORS.phone.label);
  assert.equal(eco.balance(),before);
  assert.equal(createHomeActions(eco,gs).at('phone'),null,'without the rule it is never offered');
});

test('the phone can be reached on foot, and she does not arrive on top of it',()=>{
  const canWalk=createWalkTest(homeSolids(),HOME_BBOX);
  assert.ok(canWalk(...PHONE_SPAWN.position,HOME_RADIUS));
  assert.equal(nearestAnchor(PHONE_SPAWN.position)?.id,'phone');
  assert.equal(nearestAnchor(HOME_SPAWN.position),null);
  assert.ok(PRODUCTS);
});

test('`?spawn=home-phone` starts at the phone inside the apartment',()=>{
  const landmarks={landmarks:[]};
  const spawn=spawnPoint(landmarks,'home-phone');
  if(spawn)assert.equal(spawn.interiorSpot,'phone');
  else assert.equal(spawnPoint(landmarks,'home'),null,'the same as the plain home link when the building is absent');
});

test('the ride does not save a place, so closing the game halfway brings her back home',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/function currentPlace\(\)\{[^]*?farewellRide[^]*?return undefined/,'a ride is not a place to return to');
  assert.match(main,/async function startFarewell\(\)\{[^]*?metroBusy=true[^]*?leaveHome/,'nothing is saved between the door and the car');
  assert.match(main,/farewellRide\?\.trip\.paused\?0:/,'a paused ride stops the world');
});
