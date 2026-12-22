// Spec 0107: how the streetcar of the loading screen drives. The measured progress arrives in jumps
// and stops while the world is built; a streetcar has mass. So the progress only sets where it has to
// go, and this file plans the way there: it picks up speed, rolls and brakes, always from the exact
// position and speed it already has. A plan lasts several seconds and is handed to the browser as one
// animation, which keeps playing while the main thread is busy.
export const STEP=1/15;
const SECONDS=14;
const FOLLOW=1.9;     // how firmly it follows the progress (1/s)
const AHEAD=.05;      // it may roll this far past the last measurement, so a long step does not freeze it
const ROLL_SECONDS=6; // time it takes to use that margin
const SUBSTEPS=4;

export const restAt=x=>({x,v:0,a:0,odometer:0});

// States every STEP seconds, starting with `state` itself.
export function planRide(state,progress){
  const states=[{...state}],dt=STEP/SUBSTEPS;
  let {x,v,a,odometer}=state;
  for(let i=1;i<=Math.round(SECONDS/STEP);i++){
    for(let k=0;k<SUBSTEPS;k++){
      const time=((i-1)*SUBSTEPS+k)*dt;
      const target=Math.min(1,progress+AHEAD*(1-Math.exp(-time/ROLL_SECONDS)));
      // Third order, critically damped: position, speed and acceleration all stay continuous.
      const jerk=FOLLOW**3*(target-x)-3*FOLLOW**2*v-3*FOLLOW*a;
      a+=jerk*dt;v+=a*dt;
      if(v<0){v=0;a=Math.max(0,a);} // it never rolls backwards
      x=Math.min(1,x+v*dt);
      odometer+=v*dt;
    }
    states.push({x,v,a,odometer});
  }
  return states;
}

export function stateAt(states,seconds){
  const at=Math.min(states.length-1,Math.max(0,seconds/STEP)),i=Math.min(states.length-2,Math.floor(at)),f=at-i;
  const mix=key=>states[i][key]+(states[i+1][key]-states[i][key])*f;
  return {x:mix('x'),v:mix('v'),a:mix('a'),odometer:mix('odometer')};
}

// Every metre closer enlarges it by the same ratio: slow far away, faster as it arrives.
export const rideScale=(x,from,to)=>from*(to/from)**x;

// The body rocks with the distance it has covered and only while it rolls.
export function rideSway({v,odometer}){
  const strength=Math.min(1,v/.06);
  return {
    lift:strength*(.16*Math.sin(odometer*95)+.1*Math.sin(odometer*151+1)),   // % of its height
    roll:strength*(.13*Math.sin(odometer*61)+.06*Math.sin(odometer*113+2)),  // degrees
  };
}
