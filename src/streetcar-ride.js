// Spec 0099: riding the 512. A small state machine over the cars of streetcar-line.js: she steps in through an open door at a stop, is
// carried along the aisle, and steps out through an open door at a later stop. Never through a closed door or while the car moves; at the
// last stop before the tunnel she always gets off. Pure (no Three.js): main.js moves the character, the camera and the labels.
import {boardable,nearestDoor,doorPoint,carPose,DOORS,PLATFORM} from './streetcar-line.js';

const STEP_IN=.9,FLOOR=.38,AISLE=.25; // seconds to step through a door; the car's floor; where she stands, metres right of its middle
// Aboard she walks to the third door: the shelter stands between the second and the third, so there the camera behind her sees her get off.
const SPOT=2,WALK=2.5; // the door, and her pace in the car (m/s)
const mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);

export function createStreetcarRide(line,cars,{landing=null}={}){
  let car=null,phase=null,timer=0,from=null,to=null,boardedAt=null,place=1,along=0;
  const aboardAt=(s,r)=>{const p=line.route.at(s,r);return {x:p.x,z:p.z,y:carPose(line,car.s).y+FLOOR,heading:Math.atan2(p.dx,p.dz)};};
  const seat=()=>aboardAt(car.s+along-.2,AISLE);
  // Where she steps off: in front of the nearest door the platform has room at (`landing` checks a point), any door otherwise.
  const exit=()=>{
    place=DOORS.reduce((best,at,k)=>Math.abs(at-along)<Math.abs(DOORS[best]-along)?k:best,0);
    const order=[place,...[2,1,3,0].filter(k=>k!==place)];
    for(const out of [2.45,2.1,2.8])for(const k of order){const p=doorPoint(line,car,k,out);if(!landing||landing(p))return {door:k,point:p};}
    return {door:place,point:doorPoint(line,car,place,2.1)};
  };
  return {
    get active(){return Boolean(car);},get car(){return car;},get phase(){return phase;},
    // The car she could step into from here, or null.
    offer(position){return car?null:boardable(line,cars,position);},
    board(position){
      const found=this.offer(position);if(!found)return false;
      car=found.car;boardedAt=found.stop;place=nearestDoor(line,car,position);along=DOORS[place];phase='boarding';timer=0;from={x:position[0],z:position[1]};
      return true;
    },
    // She may get off now: doors fully open, standing still, at a stop other than the one she got on at.
    get canAlight(){return Boolean(car)&&phase==='riding'&&car.state==='open'&&car.v===0&&car.stop!==null&&car.stop!==boardedAt;},
    alight(){
      if(!this.canAlight)return false;
      const e=exit();place=e.door;to=e.point;phase='alighting';timer=0;return true;
    },
    // Advances the ride: where she is ({x, y, z, heading}), and `done` on the frame she is back on the platform.
    step(dt){
      if(!car)return null;
      if(phase==='boarding'||phase==='alighting'){
        timer+=dt;if(car.state==='open')car.timer=Math.max(car.timer,.6); // the doors wait for her
        const t=ease(Math.min(1,timer/STEP_IN)),s=seat();
        if(phase==='boarding'){
          if(timer>=STEP_IN)phase='riding';
          const y0=line.stand(from.x,from.z,line.ground(from.x,from.z));
          return {x:mix(from.x,s.x,t),z:mix(from.z,s.z,t),y:mix(y0,s.y,Math.min(1,t*1.6)),heading:Math.atan2(s.x-from.x,s.z-from.z),walking:true};
        }
        const y1=line.stand(to[0],to[1],line.ground(to[0],to[1])),pose={x:mix(s.x,to[0],t),z:mix(s.z,to[1],t),y:mix(s.y,y1,Math.max(0,t*1.6-.6)),heading:Math.atan2(to[0]-s.x,to[1]-s.z),walking:true};
        if(timer>=STEP_IN){car=null;phase=null;return {...pose,done:true};}
        return pose;
      }
      if(car.stop!==boardedAt)boardedAt=null;
      along+=Math.max(-WALK*dt,Math.min(WALK*dt,DOORS[SPOT]-along));
      if(car.stop?.last&&this.canAlight){this.alight();}
      return seat();
    },
    // The stop ahead (or the one she is at), for the label.
    get next(){return car?car.stop??line.stops[car.next]??null:null;},
    // Out of the car at once (leaving the scene).
    cancel(){car=null;phase=null;},
  };
}
// Which platform she is waiting on: its stop, or null.
export function waitingAt(line,[x,z]){
  for(const stop of line.stops){
    const p=stop.platform;
    if(p.s){const q=line.axis.project([x,z]),r=q.r*p.side,[r0,r1]=p.r??[PLATFORM.inner,PLATFORM.outer]; // spec 0196: OSM's own strip on a street that is not finished
      if(r>r0-.3&&r<r1+.2&&q.s>p.s[0]&&q.s<p.s[1])return stop;}
    else{const q=line.route.project([x,z],stop.s-p.half,stop.s+p.half);if(q.r>0&&q.d<5)return stop;}
  }
  return null;
}
export const waitLabel=seconds=>seconds<12?'arriving now':seconds<55?`in ${Math.round(seconds/10)*10} s`:`in ${Math.round(seconds/60)} min`;
