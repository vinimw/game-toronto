// Spec 0129: the farewell ride to the airport, as plain data and plain functions: when the phone offers it, where it ends, and the ride
// itself, a car that follows the route at the speed the route sets and that she can pause. Nothing here touches the page, the scene or
// the save, so the game, the screen and the tests share it.
import {FAREWELL_LINES} from './farewell-lines.js';

// When the phone offers the ride: she has unlocked all of the memories but `missingAllowed`. Provisional: the owner sets the rule.
// `final:true` on a memory (the airport's, later) keeps it out of the count, since it is the one she finds at the end.
export const FAREWELL_RULE={missingAllowed:1};
export function farewellOpen(unlocked,memories,{rule=FAREWELL_RULE,override=false}={}){
  if(override)return true;
  const needed=memories.filter(m=>!m.final).length-rule.missingAllowed,have=new Set(unlocked);
  return memories.filter(m=>!m.final&&have.has(m.id)).length>=Math.max(1,needed);
}
// `?farewell=open` opens the phone and `?farewell=ride` starts the ride at once (owner test links).
export const farewellFlag=value=>value==='open'||value==='ride'?value:null;

// Where the ride ends: the airport's drop-off loop at the end of Eireann Quay, in the city's own coordinates (metres, x east, z south).
// The airport map (spec 0131) draws the loop and gives it the entry `drop-off`; the ride only needs the point and the way the car faces.
export const DROP_OFF={position:[5452,2020],yaw:Math.PI};
export const ARRIVAL_PLACE_ID='billy-bishop:drop-off';

export const lineAt=(share,lines=FAREWELL_LINES)=>lines.find(line=>share>=line.from&&share<line.to)??null;

// The ride's clock is the car: `distance` along `route` (farewell-route.js). `step` moves it at the route's speed, scaled by `ease`
// (0 to 1: the car slows to a crawl when the map ahead is not built yet) and only while it is not paused, so the car, the words and
// everything else that follows it stop together and go on from the same place.
export function createTrip(route,{lines=FAREWELL_LINES}={}){
  let distance=0,seconds=0,paused=false,speed=0;
  return {
    route,
    get distance(){return distance;},
    get seconds(){return seconds;},
    get speed(){return paused?0:speed;},
    get share(){return Math.min(1,distance/route.length);},
    get paused(){return paused;},
    get done(){return distance>=route.length-.05;},
    get line(){return lineAt(this.share,lines);},
    get place(){return route.streetAt(distance);},
    get pose(){return route.pose(distance);},
    step(dt,ease=1){
      if(paused||!Number.isFinite(dt)||dt<=0)return this;
      const k=Math.max(0,Math.min(1,Number.isFinite(ease)?ease:1));
      speed=route.speedAt(distance)*k;
      distance=Math.min(route.length,distance+speed*dt);seconds+=dt;
      return this;
    },
    // Jumps to a place on the route (review tools and tests); nothing in the game calls it.
    seek(to){distance=Math.max(0,Math.min(route.length,Number(to)||0));return this;},
    pause(){paused=true;return this;},
    resume(){paused=false;return this;},
    toggle(){paused=!paused;return this;},
  };
}
