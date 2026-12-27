import {SUN_BEARING} from './sunset.js';
// Spec 0186: memory 16 at the viewpoint of Riverdale Park East. There is nothing to press here: when she arrives a tip invites her to sit, she walks to
// the seat, sits down on the grass facing the skyline, and the memory opens a moment later (progression.js, an `interaction` trigger).
// The spot is the one the owner chose in the game (8947 m E, 1984 m N); she looks straight at the sun going down beside the towers. In Toronto's local
// metres (x east, z south); a yaw of 0 looks north, and she looks along (-sin yaw, -cos yaw).
export const SEAT={at:[8947,-1984],yaw:-SUN_BEARING*Math.PI/180}; // she faces the setting sun (bearing 237 degrees, sunset.js)
export const SIT_OBJECT='riverdale:sit'; // the `interaction` that unlocks the memory
export const OFFER_RADIUS=3.5;           // the tip comes up this close to the glowing spot where she interacts
export const WALK_SPEED=1.7;             // m/s on her way to the spot
export const ARRIVED=.12;                // m from the spot counts as there
export const MAX_BUSY=25;                // seconds before a walk or a sit that cannot finish is given up
export const SEATED_HOLD=1.6;            // seconds sitting before the memory opens: time to look at the view

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const forward=yaw=>[-Math.sin(yaw),-Math.cos(yaw)];

// A point `ahead` metres in front of the spot (negative: behind it) and `aside` to its right.
export function seatPoint(ahead,aside=0,seat=SEAT){
  const [fx,fz]=forward(seat.yaw);
  return [seat.at[0]+fx*ahead-fz*aside,seat.at[1]+fz*ahead+fx*aside].map(v=>Math.round(v*100)/100);
}

// Where she interacts: five metres up the hill behind the seat. The memory glows here (proximity highlight, spec 0152), the tip comes up here, and
// "Sit down" walks her from here to the seat.
export const OFFER_AT=seatPoint(-5);

// `?spawn=memory-riverdale`: ten metres up the hill from the spot, the glow already showing, looking at it. `?spawn=memory-riverdale-view`: standing on it, facing the view.
export function riverdaleMemoryAnchors(){
  const behind=seatPoint(-10);
  return [{id:'memory-riverdale',landmark:'memory-riverdale',label:'Riverdale Park · a few steps from the view',position:behind,yaw:SEAT.yaw},
    {id:'memory-riverdale-view',landmark:'memory-riverdale-view',label:'Riverdale Park · the view',position:[...SEAT.at],yaw:SEAT.yaw}];
}

// The tip: the other one of the two speaks (she invites him, he invites her), with the card of the tutorial (tutorial/tip-card.js).
export const sitTip=playing=>playing==='man'
  ?{id:'riverdale-sit',who:'her',pose:'playful',side:'right',button:'Take it in',text:['What a view! Let\'s stand here for a moment and take it all in.']}
  :{id:'riverdale-sit',who:'him',pose:'playful',side:'right',button:'Sit down',text:['What a view! Let\'s sit down here for a moment and take it all in.']};

// What happens between arriving and the memory opening, as a small state machine with no scene in it:
//   idle      standing about; the tip is offered while she is near the spot and the memory is still locked
//   approach  she pressed "Sit down" and walks to the spot
//   sitting   she is there; she sits (retried each frame until the character can), then waits for SEATED_HOLD seconds seated
//   done      the memory opened
export function createRiverdaleSit({seat=SEAT,offer=OFFER_AT}={}){
  let phase='idle',held=0,asked=null,busy=0; // `busy`: seconds in the walk or the sit, so a sit that never happens frees her // `asked`: seconds since the character was asked to sit, null before
  const distance=position=>Math.hypot(position[0]-offer[0],position[1]-offer[1]);
  return {
    get phase(){return phase;},
    offering({position,unlocked,blocked,sitPhase}){return phase==='idle'&&!unlocked&&!blocked&&sitPhase==='standing'&&distance(position)<=OFFER_RADIUS;},
    press(){if(phase==='idle'){phase='approach';busy=0;}},
    // She moved on her own (a key, the stick) or something opened: forget the walk.
    cancel(){if(phase==='approach'||phase==='sitting')phase='idle';held=0;asked=null;busy=0;},
    // While she walks to the seat and sits, her controls and the camera are locked (main.js) until the memory opens.
    get locked(){return phase==='approach'||phase==='sitting';},
    // One step towards the spot. Returns {position,yaw,speed,arrived} while she walks, null otherwise.
    approach({position,yaw,dt}){
      if(phase!=='approach')return null;
      busy+=dt;if(busy>MAX_BUSY){phase='idle';busy=0;return null;}
      const dx=seat.at[0]-position[0],dz=seat.at[1]-position[1],d=Math.hypot(dx,dz);
      if(d<=ARRIVED){
        const turn=wrap(seat.yaw-yaw),step=Math.min(Math.abs(turn),dt*4)*Math.sign(turn);
        if(Math.abs(turn)<.04){phase='sitting';held=0;asked=null;return {position:[...seat.at],yaw:seat.yaw,speed:0,arrived:true};}
        return {position:[...seat.at],yaw:yaw+step,speed:0,arrived:false};
      }
      const stride=Math.min(d,WALK_SPEED*dt),heading=Math.atan2(-dx,-dz);
      const turn=wrap(heading-yaw),step=Math.abs(turn)<.001?0:Math.min(Math.abs(turn),dt*7)*Math.sign(turn);
      return {position:[position[0]+dx/d*stride,position[1]+dz/d*stride],yaw:yaw+step,speed:stride/Math.max(dt,1e-3),arrived:false};
    },
    // While she is in the `sitting` phase. `sit` asks the character to sit when it has not started; `open` is true once, when she has been seated long enough.
    sitting({sitPhase,dt,blocked}){
      if(phase!=='sitting')return {sit:false,open:false};
      busy+=dt;if(busy>MAX_BUSY){phase='idle';held=0;asked=null;busy=0;return {sit:false,open:false};}
      if(sitPhase==='standing'){
        // The character takes a moment to start (the woman's sit begins on her next update): ask once, and again only if nothing happened for a while.
        if(asked===null||asked>2){asked=0;return {sit:true,open:false};}
        asked+=dt;return {sit:false,open:false};
      }
      if(sitPhase==='rising'){phase='idle';held=0;asked=null;return {sit:false,open:false};}
      if(sitPhase!=='seated'||blocked)return {sit:false,open:false};
      held+=dt;
      if(held<SEATED_HOLD)return {sit:false,open:false};
      phase='done';
      return {sit:false,open:true};
    },
    // The memory is unlocked (by this or by an earlier visit): nothing more to offer.
    finish(){phase='done';held=0;},
    reset(){phase='idle';held=0;asked=null;},
  };
}

// Until the memory is hers, the light around the viewpoint stays at the golden hour whatever the game hour (spec 0186). 600 m around the seat covers
// the east hill, the track and the lawn; the weight rises to 1 inside 450 m and fades to 0 at 600 m so walking out never snaps.
export const LOCK_FULL=450,LOCK_EDGE=600;
export function goldenHourWeight(position,unlocked,seat=SEAT){
  if(unlocked)return 0;
  const d=Math.hypot(position[0]-seat.at[0],position[1]-seat.at[1]);
  const t=Math.min(1,Math.max(0,(LOCK_EDGE-d)/(LOCK_EDGE-LOCK_FULL)));
  return t*t*(3-2*t);
}
