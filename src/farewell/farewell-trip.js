// Spec 0129: the farewell ride to the airport, as plain data and plain functions: when the trip opens, what each moment shows, and a
// clock that she can pause. Nothing here touches the page, the scene or the save, so tests and the screen share it.
import {FAREWELL_LINES,RIDE_SECONDS,ROUTE} from './farewell-lines.js';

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

// Where the ride ends: a region of the map and one of its entries. `null` until the airport map exists; the ride then ends at home.
export const ARRIVAL={region:'billy-bishop',entry:'drop-off'};
export const arrivalIn=(manifest,arrival=ARRIVAL)=>manifest?.[arrival.region]?.entries?.[arrival.entry]?arrival:null;
export const ARRIVAL_PLACE_ID='billy-bishop:drop-off';

export const lineAt=(seconds,lines=FAREWELL_LINES)=>lines.find(line=>seconds>=line.from&&seconds<line.to)??null;
export const placeAt=(share,route=ROUTE)=>[...route].reverse().find(stop=>share>=stop.at)?.place??route[0].place;

// The ride's clock. `step` only moves while it is not paused, so the car, the words and the sounds that follow it all stop together
// and go on from the same moment. `seconds` is the time of the ride, never the time of the wall.
export function createTrip({duration=RIDE_SECONDS,lines=FAREWELL_LINES}={}){
  let seconds=0,paused=false;
  return {
    get seconds(){return seconds;},
    get share(){return Math.min(1,seconds/duration);},
    get paused(){return paused;},
    get done(){return seconds>=duration;},
    get line(){return lineAt(seconds,lines);},
    get place(){return placeAt(this.share);},
    step(dt){if(!paused&&Number.isFinite(dt)&&dt>0)seconds=Math.min(duration,seconds+dt);return this;},
    pause(){paused=true;return this;},
    resume(){paused=false;return this;},
    toggle(){paused=!paused;return this;},
  };
}
