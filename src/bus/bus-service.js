// Spec 0204: the bus line in the scene. It owns the two stops' furniture and the buses that roll in, stand with their doors open and roll out
// again every minute (bus-line.js `busAt`), keeps the line's clock (it moves with the scene's time, so a paused ride stops it too) and says
// what the action button offers near a stop. The ride itself (the car she rides in, the camera) is the game's, like the farewell ride.
import * as THREE from 'three';
import {groundY} from '../toronto-ground.js';
import {STOPS,STOP_IDS,busRoute,stopPose,otherStop,busAt,waitText,arriveS,leaveS,standPoint,LEAD,ARRIVING,LEAVING,HEADWAY,DWELL,BOARD_RADIUS,SEE_RADIUS} from './bus-line.js';
import {buildBusStops} from './bus-stops.js';
import {createBusVehicle} from './bus-vehicle.js';

const DRAW_RADIUS=260;
const QUEUE_GAP=16,QUEUE_RAMP=44; // metres between two bus centres when one waits behind the other, and the run over which it slows to them // a stop's bus is only drawn this close to her

export function createBusService({scene,obstacles,height=groundY,quality='high',clock=0}){
  const stops=buildBusStops({quality,height});scene.add(stops.root);
  for(const o of stops.obstacles)obstacles?.add?.(o);
  const buses={},taken={},placed={},last={},events=[];let ridingTo=null;
  for(const id of STOP_IDS){const bus=createBusVehicle({destination:STOPS[id].towards});bus.show(false);scene.add(bus.root);buses[id]=bus;}
  const cycle=id=>Math.floor((clock-STOPS[id].phase)/HEADWAY);
  // The bus's pose and the slope under it from a route and a distance along it.
  const pose=(route,s)=>{
    const p=route.pose(s),a=route.pose(Math.max(0,s-2.5)),b=route.pose(Math.min(route.length,s+2.5));
    const y=height(p.x,p.z);return {p,y,pitch:Math.atan2(height(b.x,b.z)-height(a.x,a.z),5)};
  };
  const state=id=>{const bus=busAt(id,clock);if(taken[id]===cycle(id)&&bus.state!=='away'&&bus.state!=='arriving')return {...bus,state:'gone'};return bus;};
  // How fast a stop's bus rolls (m/s) in each state: the derivative of the way it rolls in or out.
  const speedOf=bus=>bus.state==='arriving'?2*LEAD*(1-bus.u)/ARRIVING:bus.state==='leaving'?2*LEAD*bus.u/LEAVING:0;
  function sync(id,position){
    const bus=state(id),vehicle=buses[id];
    const near=position&&Math.hypot(position[0]-stops.stops[id].pose.x,position[1]-stops.stops[id].pose.z)<DRAW_RADIUS;
    // A bus of the stop she is riding to waits out of sight while she rolls in: it is the one she is on (and it never drives through her).
    const hidden=ridingTo===id&&bus.state==='arriving';
    const before=last[id];last[id]=bus.state;
    if(near&&before&&before!==bus.state){
      const d=Math.hypot(position[0]-stops.stops[id].pose.x,position[1]-stops.stops[id].pose.z);
      if(before==='arriving'&&bus.state==='boarding'&&!hidden)events.push({name:'arrive',distance:d});
      else if(before==='boarding'&&bus.state==='leaving')events.push({name:'leave',distance:d});
    }
    if(!near||hidden||bus.state==='away'||bus.state==='gone'){vehicle.show(false);placed[id]=null;return;}
    let route,s;
    if(bus.state==='arriving'){route=busRoute(STOPS[otherStop(id)].ride);s=arriveS(bus.u,route);}
    else if(bus.state==='leaving'){route=busRoute(STOPS[id].ride);s=leaveS(bus.u);}
    else{route=busRoute(STOPS[id].ride);s=0;}
    const {p,y,pitch}=pose(route,s);vehicle.place(p,y,pitch);vehicle.show(true);
    placed[id]={x:p.x,z:p.z,heading:p.heading,v:speedOf(bus)};
  }
  return {
    stops:stops.stops,
    get clock(){return clock;},
    set clock(value){clock=value;},
    update(dt,position){clock+=dt;for(const id of STOP_IDS)sync(id,position);},
    // What she may do at a stop within reach: `canBoard` only while the bus stands with its doors open. null when no stop is near.
    offer(position){
      let best=null;
      for(const id of STOP_IDS){
        const [x,z]=standPoint(id),d=Math.hypot(position[0]-x,position[1]-z);
        if(d>SEE_RADIUS||best&&d>=best.d)continue;
        const bus=state(id);best={id,stop:STOPS[id],d,bus,near:d<=BOARD_RADIUS,canBoard:d<=BOARD_RADIUS&&bus.state==='boarding',text:waitText(bus.state==='gone'?{...bus,next:HEADWAY-((clock-STOPS[id].phase)%HEADWAY+HEADWAY)%HEADWAY}:bus)};
      }
      return best;
    },
    // She stepped in: this stop's bus is hers until the cycle ends, so the stop does not show a second one.
    take(id){taken[id]=cycle(id);buses[id].show(false);},
    stand:id=>standPoint(id),
    // The stops' buses she can hear: [{distance, v}] from `position`.
    audible(position){return STOP_IDS.filter(id=>placed[id]).map(id=>({distance:Math.hypot(placed[id].x-position[0],placed[id].z-position[1]),v:placed[id].v}));},
    // The doors and brakes of the stops' buses since the last call: [{name:'arrive'|'leave', distance}].
    drainCues(){return events.splice(0);},
    // She is riding to stop `id` (or to none): its arriving bus waits out of sight, and her bus queues behind one that stands in the way.
    setRide(id){ridingTo=id;},
    // How much of its speed a bus at `pose` may keep with the stops' buses in the road ahead: 1 with the lane free, 0 when one stands within a bus's length.
    queue(pose){
      let k=1;const f=[Math.sin(pose.heading),Math.cos(pose.heading)],r=[-f[1],f[0]];
      for(const id of STOP_IDS){
        const o=placed[id];if(!o)continue;
        const dx=o.x-pose.x,dz=o.z-pose.z,along=dx*f[0]+dz*f[1],across=Math.abs(dx*r[0]+dz*r[1]);
        if(along>0&&across<3.4)k=Math.min(k,Math.max(0,Math.min(1,(along-QUEUE_GAP)/QUEUE_RAMP)));
      }
      return k;
    },
    stats:{get clock(){return clock;}},
    dispose(){stops.dispose();for(const id of STOP_IDS)buses[id].dispose();},
  };
}
