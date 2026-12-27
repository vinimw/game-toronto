// Spec 0214: the bus keeps to the traffic lights of the map (src/traffic-signals.js). Pure (no three.js), tested in Node.
// The way a bus rolls is a route (farewell-route.js) and the ride scales the route's own speed by a number from 0 to 1 (`gate`). Here that number comes
// from the lights ahead: the crossings the route passes are found once (where the route enters and leaves each one), and every frame the nearest ones
// within the braking distance say how fast the bus may still be going so that it can stop at the line for a red light, never inside the crossing.
import {signals,signalNow,groupState} from '../traffic-signals.js';

// The player's bus has priority at the lights (owner's decision on spec 0214): every light is green for it, so it never waits. The braking rules below stay
// for any bus that has no priority (and for a later change of mind): turn this off to make it stop at the reds again.
export const BUS_PRIORITY=true;
export const DECEL=4;          // m/s²: how hard the bus brakes for a red light (a comfortable stop; the road it takes is v² / 2a)
export const LINE_GAP=7.5;     // m between the bus's middle and the crossing's edge when it stands at the line (the bus is 11.6 m long: its nose is ~1.7 m before the edge)
export const MAX_DECEL=6.5;    // m/s²: the hardest stop it counts as possible; closer than that to the line at an amber it goes on through
export const COMMIT_SPEED=14;  // m/s: below this the bus can always stop at its line
export const SPEED_TOP=40;     // m/s: the fastest the bus rolls (the route's cruise speed is 38)
export const LOOKAHEAD=Math.ceil(SPEED_TOP**2/(2*DECEL))+LINE_GAP+30; // metres of route looked at: the braking road at top speed plus a margin
export const BUS_LENGTH=11.6;
export const EXIT_PAST=7,EXIT_LOOK=90; // m past the crossing's far edge where the road must be clear, and how far ahead the bus checks it
const STEP=3,SLACK=2;          // m: the route is sampled this often to find the crossings; a crossing also owns SLACK m beyond its reach

const cache=new WeakMap(); // route -> {registry, list}
// The crossings a route passes through, in order: [{crossing, enter, leave}] with `enter`/`leave` the distances where the route comes into and goes out of
// the crossing's reach (a wide avenue's carriageways lie 10 to 20 m from its middle, so `covering` and not a circle of 30 m).
export function crossingsAlong(route,registry=signals()){
  const hit=cache.get(route);if(hit&&hit.registry===registry)return hit.list;
  const list=[];let open=null;
  for(let s=0;s<=route.length+STEP;s+=STEP){
    const p=route.pose(Math.min(s,route.length)),c=registry.covering(p.x,p.z,SLACK);
    if(open&&c!==open.crossing){open.leave=s-STEP;list.push(open);open=null;}
    if(c&&!open)open={crossing:c,enter:s,leave:route.length};
  }
  if(open)list.push(open);
  // The same crossing met twice in a row (a bend inside it) is one crossing.
  const merged=[];
  for(const e of list){const last=merged[merged.length-1];if(last&&last.crossing===e.crossing&&e.enter-last.leave<=STEP*2)last.leave=e.leave;else merged.push(e);}
  cache.set(route,{registry,list:merged});return merged;
}

// How much of its own speed the bus may keep at `distance` along `route` going `speed` m/s, with the lights as they are at time `t`:
// 1 on a free road or a green; less as a red light comes up so that it stops with its middle `LINE_GAP` m before the crossing; 0 at the line.
// `blocked(x, z)` says whether something stands at a place on the road; a bus does not enter a crossing whose far side is blocked (it would stop in it).
export function signalGate(route,distance,{speed=0,t=signalNow(),registry=signals(),blocked=null,priority=false}={}){
  if(priority)return 1;
  const list=crossingsAlong(route,registry);let k=1;
  const lightOf=e=>{ // the light the bus will meet at crossing `e`, read when it will get there
    const there=route.pose(e.enter),toLine=e.enter-LINE_GAP-distance;
    return registry.lightAt(e.crossing,Math.sin(there.heading),Math.cos(there.heading),t+Math.max(0,toLine)/Math.max(speed,7)).light;
  };
  let committed=-1; // index of the last crossing of the run the bus has entered: the rest of that run is gone through
  for(let i=0;i<list.length;i++){
    if(i<=committed)continue;
    const e=list[i],{enter,leave}=e;
    if(leave<distance||enter-distance>LOOKAHEAD)continue;
    const line=enter-LINE_GAP,toLine=line-distance;
    if(distance>=enter-.5||toLine<-3){
      if(distance>=enter-.5&&distance<=leave){let j=i;while(j+1<list.length&&list[j+1].enter-list[j].leave<BUS_LENGTH+2)j++;committed=j;}
      continue;
    }           // already past its line or in the crossing: it goes through, it never stops inside
    // A crossing right after another (a divided avenue's two halves, 3 m apart) is one junction: the bus takes the light of the first (the two have their own
    // cycles, so waiting for both to be green at once could take minutes) and, once in, goes through the whole run without stopping in the gap.
    let light=lightOf(e),shutBeyond=false,far=e;
    for(let j=i+1;j<list.length&&list[j].enter-far.leave<BUS_LENGTH+2;j++){far=list[j];committed=j;} // the rest of the run is this junction, not another one
    // A green with no room beyond the crossing is a red for a bus: it waits at the line rather than stand across the road.
    if(light==='green'&&blocked&&toLine<EXIT_LOOK){const out=route.pose(Math.min(route.length,far.leave+EXIT_PAST));shutBeyond=blocked(out.x,out.z);}
    if(light==='green'&&!shutBeyond)continue;
    // Too close to stop at the line even braking hard: the light was green when it was too late to brake, so it clears the crossing.
    // (Only at speed: a bus that is already crawling up to its line is never 'too fast to stop'.)
    if(speed>COMMIT_SPEED&&toLine<speed*speed/(2*MAX_DECEL))continue;
    const room=Math.max(0,toLine);
    const allowed=Math.sqrt(2*DECEL*Math.max(0,room-.3));
    k=Math.min(k,Math.max(0,Math.min(1,allowed/Math.max(route.speedAt(distance),1))));
  }
  return k;
}
export {groupState};
