// Spec 0204: the Union Station <-> Coca-Cola Coliseum bus, as plain data and plain functions: the two stops, the road each way (made by
// tools/build_bus_route.py from the roads of the map), the timetable (a bus every minute at each end), the fare and the ride itself.
// Nothing here touches the page, the scene or the save: the scene, the game and the tests read the same line.
import data from './bus-route.json' with {type:'json'};
import {createRoute} from '../farewell/farewell-route.js';
import {createTrip} from '../farewell/farewell-trip.js';
import {PRICES} from '../economy.js';

export const FARE=PRICES.bus;
export const HEADWAY=60;     // seconds between two buses at a stop
export const DWELL=24;       // seconds a bus stands at the kerb with its doors open: the time she has to step in
export const ARRIVING=9;     // seconds it takes to roll in
export const LEAVING=9;      // and to roll out again
export const LEAD=46;        // metres of road it uses to arrive at a stop and to leave it
export const BUS_CRUISE=32;  // m/s on a straight (about 115 km/h): quick on purpose, so the ride is minutes
export const BUS_LANE=1.7;   // metres right of the road's centre line

// `ride`: the way that leaves the stop. The bus that arrives at a stop is the end of the other way.
export const STOPS=Object.freeze({
  union:Object.freeze({id:'union',name:'Union Station',ride:'out',towards:'Coca-Cola Coliseum',phase:0,address:'Front St W'}),
  coliseum:Object.freeze({id:'coliseum',name:'Coca-Cola Coliseum',ride:'back',towards:'Union Station',phase:HEADWAY/2,address:'Manitoba Dr'}),
});
export const STOP_IDS=Object.freeze(Object.keys(STOPS));
export const otherStop=id=>id==='union'?'coliseum':'union';

const routes={};
export function busRoute(way,source=data){
  const key=source===data?way:null;
  if(key&&routes[key])return routes[key];
  const route=createRoute(source[way],{lane:BUS_LANE,radius:10,cruise:BUS_CRUISE,narrow:false});
  if(key)routes[key]=route;
  return route;
}
// Where the bus stands at a stop, with its doors on the kerb side: {x,z,heading,yaw}.
export const stopPose=(id,source=data)=>busRoute(STOPS[id].ride,source).pose(0);
// Where she stands to step out at the end of the way that arrives at `id`: the end of the other stop's way.
export const arrivalPose=(id,source=data)=>{const route=busRoute(STOPS[otherStop(id)].ride,source);return route.pose(route.length);};
// The unit vector of the kerb side (the bus's right) and of its way, from a pose's heading.
export const rightOf=pose=>[-Math.cos(pose.heading),Math.sin(pose.heading)];
export const forwardOf=pose=>[Math.sin(pose.heading),Math.cos(pose.heading)];

// What a stop's bus is doing at `clock` seconds of game time: still away, rolling in (`u` 0 to 1 of the way), standing with its doors open
// (boardable), or rolling out. `next` is the wait until it can be boarded (0 while it stands there).
export function busAt(id,clock){
  const t=((clock-STOPS[id].phase)%HEADWAY+HEADWAY)%HEADWAY;
  if(t<DWELL)return {state:'boarding',next:0,left:DWELL-t,u:1};
  if(t<DWELL+LEAVING)return {state:'leaving',next:HEADWAY-t,left:0,u:(t-DWELL)/LEAVING};
  if(t>=HEADWAY-ARRIVING)return {state:'arriving',next:HEADWAY-t,left:0,u:(t-(HEADWAY-ARRIVING))/ARRIVING};
  return {state:'away',next:HEADWAY-t,left:0,u:0};
}
// The words of the line above the action button and of the kerb's sign.
export const waitText=bus=>bus.state==='boarding'?'Bus at the stop · doors open':`Next bus in ${Math.max(1,Math.ceil(bus.next))} s`;

// A bus rolling in is the end of the other way, slowing; a bus rolling out is the start of its own way, speeding up.
export const arriveS=(u,route)=>route.length-LEAD*(1-u)*(1-u);
export const leaveS=u=>LEAD*u*u;

// The ride: the bus follows `way` at the route's own speeds from rest to rest. `step` and the pause are the farewell trip's.
export const createBusTrip=(id,source=data)=>createTrip(busRoute(STOPS[id].ride,source),{lines:[]});
export const rideName=id=>`${STOPS[id].name} → ${STOPS[id].towards}`;

// Where the furniture stands, in metres from the bus's middle (u along its way, v toward the kerb): `curb` is the way across to the kerb's edge,
// `pole` the sign pole and `shelter` the glass shelter (u, v beyond the kerb), `pad` the paved strip (half length, width).
export const FURNITURE=Object.freeze({curb:2.35,pole:[5.2,.55],shelter:[-.8,1.15],pad:[5.4,1.9]});
export const SHELTER_HALF=2.3;
export const localPoint=(id,u,v,source=data)=>{const pose=stopPose(id,source),r=rightOf(pose),f=forwardOf(pose);return [pose.x+f[0]*u+r[0]*v,pose.z+f[1]*u+r[1]*v];};
// Where she stands to take the bus: on the pad beside the shelter's end, under the pole's board, a step from the kerb.
export const standPoint=(id,source=data)=>localPoint(id,FURNITURE.shelter[0]+SHELTER_HALF+1.2,FURNITURE.curb+.9,source);
// Her yaw to face the bus from there: across the kerb toward the road (the game's yaw is atan2 of the way she looks, x then z).
export const facingBus=(id,source=data)=>{const r=rightOf(stopPose(id,source));return Math.round(Math.atan2(-r[0],-r[1])*1000)/1000;};
export const BOARD_RADIUS=6.5,SEE_RADIUS=16;
export function busAnchors(source=data){
  return STOP_IDS.map(id=>({id:'bus-'+id,label:`${STOPS[id].name} · bus stop`,position:standPoint(id,source).map(v=>Math.round(v*10)/10),yaw:facingBus(id,source),landmark:'bus-'+id}));
}
// Traffic signals (a later spec): the one place to plug them in. `setBusGate(fn)` gives the ride a function of `{way,distance,pose}` that returns how
// much of its speed the bus may keep there, from 0 (a red light or a car stopped across the lane ahead: it waits) to 1 (free road). With no gate set the
// road is always free, so the ride does not depend on signals existing.
let gate=null;
// To plug the city's signals in once they are merged (spec 0202's `lightNear(x, z, dx, dz)` of src/traffic-signals.js), set the gate from the scene:
//   setBusGate(({pose})=>lightNear(pose.x,pose.z,Math.sin(pose.heading),Math.cos(pose.heading))?.stop?0:1)
// (whatever that function returns for a red light ahead); nothing else here has to change.
export const setBusGate=fn=>{gate=typeof fn==='function'?fn:null;};
export const busGate=(way,distance,pose)=>{if(!gate)return 1;const k=Number(gate({way,distance,pose}));return Number.isFinite(k)?Math.max(0,Math.min(1,k)):1;};
export const ROUTE_DATA=data;
