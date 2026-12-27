// Spec 0204: the bus line in the scene. It owns the two stops' furniture and the buses that roll in, stand with their doors open and roll out
// again every minute (bus-line.js `busAt`), keeps the line's clock (it moves with the scene's time, so a paused ride stops it too) and says
// what the action button offers near a stop. The ride itself (the car she rides in, the camera) is the game's, like the farewell ride.
import * as THREE from 'three';
import {groundY} from '../toronto-ground.js';
import {STOPS,STOP_IDS,busRoute,stopPose,otherStop,busAt,waitText,arriveS,leaveS,standPoint,HEADWAY,DWELL,BOARD_RADIUS,SEE_RADIUS} from './bus-line.js';
import {buildBusStops} from './bus-stops.js';
import {createBusVehicle} from './bus-vehicle.js';

const DRAW_RADIUS=260; // a stop's bus is only drawn this close to her

export function createBusService({scene,obstacles,height=groundY,quality='high',clock=0}){
  const stops=buildBusStops({quality,height});scene.add(stops.root);
  for(const o of stops.obstacles)obstacles?.add?.(o);
  const buses={},taken={};
  for(const id of STOP_IDS){const bus=createBusVehicle({destination:STOPS[id].towards});bus.show(false);scene.add(bus.root);buses[id]=bus;}
  const cycle=id=>Math.floor((clock-STOPS[id].phase)/HEADWAY);
  // The bus's pose and the slope under it from a route and a distance along it.
  const pose=(route,s)=>{
    const p=route.pose(s),a=route.pose(Math.max(0,s-2.5)),b=route.pose(Math.min(route.length,s+2.5));
    const y=height(p.x,p.z);return {p,y,pitch:Math.atan2(height(b.x,b.z)-height(a.x,a.z),5)};
  };
  const state=id=>{const bus=busAt(id,clock);if(taken[id]===cycle(id)&&bus.state!=='away'&&bus.state!=='arriving')return {...bus,state:'gone'};return bus;};
  function sync(id,position){
    const bus=state(id),vehicle=buses[id];
    const near=position&&Math.hypot(position[0]-stops.stops[id].pose.x,position[1]-stops.stops[id].pose.z)<DRAW_RADIUS;
    if(!near||bus.state==='away'||bus.state==='gone'){vehicle.show(false);return;}
    let route,s;
    if(bus.state==='arriving'){route=busRoute(STOPS[otherStop(id)].ride);s=arriveS(bus.u,route);}
    else if(bus.state==='leaving'){route=busRoute(STOPS[id].ride);s=leaveS(bus.u);}
    else{route=busRoute(STOPS[id].ride);s=0;}
    const {p,y,pitch}=pose(route,s);vehicle.place(p,y,pitch);vehicle.show(true);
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
    stats:{get clock(){return clock;}},
    dispose(){stops.dispose();for(const id of STOP_IDS)buses[id].dispose();},
  };
}
