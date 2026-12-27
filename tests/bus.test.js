import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBusGate,busGate,STOPS,STOP_IDS,HEADWAY,DWELL,FARE,busAt,waitText,busRoute,stopPose,arrivalPose,busAnchors,standPoint,createBusTrip,otherStop,BUS_CRUISE} from '../src/bus/bus-line.js';
import {PRICES} from '../src/economy.js';

const data=JSON.parse(readFileSync(new URL('../src/bus/bus-route.json',import.meta.url)));

test('the fare is the price list\'s and two dollars',()=>{assert.equal(FARE,PRICES.bus);assert.equal(FARE,2);});
test('a bus every minute at each stop, standing with its doors open for a while',()=>{
  for(const id of STOP_IDS){
    const at=t=>busAt(id,STOPS[id].phase+t);
    assert.equal(at(0).state,'boarding');assert.equal(at(DWELL-1).state,'boarding');assert.notEqual(at(DWELL+.5).state,'boarding');
    assert.equal(at(HEADWAY).state,'boarding'); // and the next one, a minute after
    const waits=[];for(let t=0;t<HEADWAY*3;t+=1){const bus=at(t);assert.ok(bus.next>=0&&bus.next<=HEADWAY);if(bus.state!=='boarding')waits.push(bus.next);}
    assert.ok(Math.max(...waits)<=HEADWAY);
  }
});
test('the wait counts down to the next bus and the words say so',()=>{
  const bus=busAt('union',DWELL+10);assert.equal(waitText(bus),`Next bus in ${Math.ceil(bus.next)} s`);
  assert.equal(waitText(busAt('union',3)),'Bus at the stop · doors open');
});
test('the two stops are not served at the same moment',()=>{for(let t=0;t<HEADWAY;t++)assert.ok(!(busAt('union',t).state==='boarding'&&busAt('coliseum',t).state==='boarding')||t>=0&&t<DWELL-HEADWAY/2);});
test('each way starts at its stop and ends at the other stop, at rest',()=>{
  for(const id of STOP_IDS){
    const route=busRoute(STOPS[id].ride),start=route.pose(0),stop=stopPose(id),end=route.pose(route.length),there=stopPose(otherStop(id));
    assert.ok(Math.hypot(start.x-stop.x,start.z-stop.z)<1e-6);
    assert.ok(Math.hypot(end.x-there.x,end.z-there.z)<12,'the way ends at the stop of the other end, on its kerb');
    assert.ok(route.speedAt(0)<=2&&route.speedAt(route.length)<=2);
  }
});
test('the ways are continuous roads: no jump, no turn back on itself',()=>{
  for(const way of ['out','back']){
    const route=busRoute(way);
    for(let i=1;i<route.points.length;i++)assert.ok(Math.hypot(route.points[i][0]-route.points[i-1][0],route.points[i][1]-route.points[i-1][1])<3.2);
    const raw=data[way].points;
    for(let i=1;i<raw.length-1;i++){
      const a=Math.atan2(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]),b=Math.atan2(raw[i+1][0]-raw[i][0],raw[i+1][1]-raw[i][1]);
      assert.ok(Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))<2.6,`${way}: a U-turn at ${raw[i]}`);
    }
  }
});
test('a ride takes minutes, not a quarter of an hour',()=>{
  for(const id of STOP_IDS){const seconds=busRoute(STOPS[id].ride).seconds();assert.ok(seconds>120&&seconds<420,`${id}: ${seconds}`);}
});
test('the trip follows the route to its end and can be paused',()=>{
  const trip=createBusTrip('union');trip.step(1);const d=trip.distance;trip.pause();trip.step(1);assert.equal(trip.distance,d);trip.resume();
  for(let i=0;i<4000&&!trip.done;i++)trip.step(.25);assert.ok(trip.done);
});
test('every stop has a test link and a standing place on its kerb',()=>{
  const anchors=busAnchors();assert.deepEqual(anchors.map(a=>a.id),['bus-union','bus-coliseum']);
  for(const id of STOP_IDS){const pose=stopPose(id),[x,z]=standPoint(id);assert.ok(Math.hypot(x-pose.x,z-pose.z)<8);}
});
test('arriving at a stop ends at the end of the other way',()=>{for(const id of STOP_IDS){const p=arrivalPose(id),q=busRoute(STOPS[otherStop(id)].ride).pose(busRoute(STOPS[otherStop(id)].ride).length);assert.equal(p.x,q.x);}});
test('the signal hook is free by default, takes a number from 0 to 1 and ignores nonsense',()=>{
  const pose={x:0,z:0,heading:0};
  assert.equal(busGate('out',10,pose),1);
  setBusGate(()=>0);assert.equal(busGate('out',10,pose),0);
  setBusGate(()=>3);assert.equal(busGate('out',10,pose),1);
  setBusGate(()=>NaN);assert.equal(busGate('out',10,pose),1);
  setBusGate(null);assert.equal(busGate('out',10,pose),1);
});
test('the game text of the bus is English',()=>{
  const text=readFileSync(new URL('../src/bus/bus-line.js',import.meta.url),'utf8')+readFileSync(new URL('../src/bus/bus-stops.js',import.meta.url),'utf8');
  assert.ok(!/[ãõçáéíóúâêô]/i.test(text));
});

test('the way out of each stop leaves along the road, with no half turn after boarding',()=>{
  for(const id of STOP_IDS){
    const route=busRoute(STOPS[id].ride),start=route.pose(0),later=route.pose(180);
    const dh=Math.abs(Math.atan2(Math.sin(later.heading-start.heading),Math.cos(later.heading-start.heading)));
    assert.ok(dh<1.2,`${id}: heading 180 m on is ${dh.toFixed(2)} rad from the stop's`);
    assert.ok(Math.hypot(later.x-start.x,later.z-start.z)>150,`${id}: 180 m of road ends within 150 m of the stop (a loop)`);
  }
});
test('the bus is quick on a straight',()=>{assert.ok(BUS_CRUISE>=30);});
