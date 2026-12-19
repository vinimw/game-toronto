// Spec 0074 (V8): the ferry in the scene. It owns the one vessel, the terminals' auras and where the
// boat lies; the transport state machine (ferry-transport.js) and main.js drive it through `pose`
// and `dock`. Geometry of the docks comes from centre-island.js, the routes from ferry.js.
import {buildGateAura} from './gate-aura.js';
import {insideAura} from './regions.js';
import {createFerryVessel} from './ferry-vessel.js';
import {ferryRegistry} from './ferry.js';
import {headingYaw} from './ferry-route.js';

export function createFerryService({scene,city,ground,groundY,standY,waterY,quality='balanced'}){
  // The registry sees the same water as the waterfront module, so the berth is on the same side in both.
  const terminals=ferryRegistry({...city,ground});
  const docks=terminals.find(t=>t.docks)?.docks??null;
  const auras=terminals.filter(t=>t.ready&&t.aura).map(t=>{
    const aura=buildGateAura(t.aura);aura.root.position.y+=standY(...t.aura.center);aura.root.name='toronto:ferry-aura:'+t.id;scene.add(aura.root);
    return {id:t.id,box:t.aura,aura};
  });
  let vessel=null,docked=docks?'mainland':null,time=0,sailing=false,lastPose=null;
  const dockPose=side=>{const b=docks[side==='mainland'?'mainland':'island'].berth;return {x:b.centre[0],z:b.centre[1],yaw:headingYaw(b.heading[0],b.heading[1])};};
  if(docks){
    vessel=createFerryVessel({quality});scene.add(vessel.root,vessel.wake);
    vessel.setPose({...dockPose('mainland'),y:waterY},0);
  }
  return {
    terminals,docks,vessel,
    get docked(){return docked;},get sailing(){return sailing;},
    // The boat's pose while it sails, and its rider point (where she stands) in the world.
    // dt is the real time since the previous pose (the wake and the rocking depend on it).
    pose(sample){const now=performance.now(),dt=lastPose===null?0:Math.min(.1,(now-lastPose)/1000);lastPose=now;sailing=true;vessel?.setPose({x:sample.x,z:sample.z,yaw:sample.yaw,y:waterY},time,dt,true);},
    dock(side){sailing=false;lastPose=null;docked=side;vessel?.setPose({...dockPose(side),y:waterY},time,0,false);},
    rider(){return vessel?.riderAt()??null;},
    update(dt,position){
      time+=dt;
      for(const a of auras)a.aura.setTouching(Boolean(position)&&insideAura(position,a.box)),a.aura.tick(dt);
      if(vessel&&!sailing&&docked)vessel.setPose({...dockPose(docked),y:waterY},time,0,false);
      if(vessel&&position){
        const d=Math.hypot(vessel.root.position.x-position[0],vessel.root.position.z-position[1]);
        vessel.show(sailing||d<1500);
      }
    },
    dispose(){vessel?.dispose();for(const a of auras)a.aura.dispose();},
  };
}
