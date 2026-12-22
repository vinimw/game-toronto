// Spec 0108: how the streetcar of the loading screen drives. The measured progress arrives in jumps
// and stops while the world is built; a streetcar has mass. So the progress only sets where it has to
// go: it picks up speed, rolls and brakes, one small step per frame that is really drawn.
const FOLLOW=1.9;       // how firmly it follows its goal (1/s)
// Building the world takes most of a load and reports nothing meanwhile, so it may roll this far past
// the last measurement, slower and slower. The bar always shows the measurement itself.
export const AHEAD=.3;
const ROLL_SPEED=.055;  // of the whole trip per second, while it uses that margin
export const TOP_SPEED=.15; // a big jump becomes a longer drive, not a faster one
export const LONGEST_FRAME=1/30; // after a stall it goes on from where it was instead of catching up

export const restAt=x=>({x,v:0,a:0,goal:x,odometer:0});

// Moves `state` by one drawn frame.
export function stepRide(state,progress,seconds){
  const steps=4,dt=Math.min(LONGEST_FRAME,Math.max(0,seconds))/steps;
  let {x,v,a,goal,odometer}=state;
  for(let i=0;i<steps;i++){
    const limit=Math.min(1,progress+AHEAD),speed=goal<progress?TOP_SPEED:ROLL_SPEED*(1-(goal-progress)/AHEAD);
    goal=Math.max(goal,Math.min(limit,goal+speed*dt));
    // Third order, critically damped: position, speed and acceleration all stay continuous.
    a+=(FOLLOW**3*(goal-x)-3*FOLLOW**2*v-3*FOLLOW*a)*dt;
    v+=a*dt;
    if(v<0){v=0;a=Math.max(0,a);} // it never rolls backwards
    x=Math.min(1,x+v*dt);
    odometer+=v*dt;
  }
  return {x,v,a,goal,odometer};
}

// It grows slowly far away and faster as it arrives. Real perspective would keep it tiny for most of
// the way, so this is halfway between that and an even growth.
export const rideScale=(x,from,to)=>(from*(to/from)**x+from+(to-from)*x)/2;

// The body rocks with the distance it has covered and only while it rolls.
export function rideSway({v,odometer}){
  const strength=Math.min(1,v/.06);
  return {
    lift:strength*(.16*Math.sin(odometer*95)+.1*Math.sin(odometer*151+1)),   // % of its height
    roll:strength*(.13*Math.sin(odometer*61)+.06*Math.sin(odometer*113+2)),  // degrees
  };
}
