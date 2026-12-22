// Spec 0074 (V8): the ferry in the scene. It owns the one vessel, the terminals' auras and where the
// boat lies; the transport state machine (ferry-transport.js) and main.js drive it through `pose`
// and `dock`. Geometry of the docks comes from centre-island.js, the routes from ferry.js.
import * as THREE from 'three';
import {buildPortal} from './portal-arch.js';
import {createFerryVessel} from './ferry-vessel.js';
import {ferryRegistry} from './ferry.js';
import {headingYaw} from './ferry-route.js';

export function createFerryService({scene,city,ground,groundY,standY,waterY,quality='balanced'}){
  // The registry sees the same water as the waterfront module, so the berth is on the same side in both.
  const terminals=ferryRegistry({...city,ground});
  const docks=terminals.find(t=>t.docks)?.docks??null;
  // Spec 0115: the ticket counter is a shop-like action (gold marker, spec 0106), not a travel portal: no blue aura there.
  const auras=terminals.filter(t=>t.ready&&t.aura&&t.kind!=='counter').map(t=>{
    const aura=buildPortal({box:t.aura,variant:'ferry',label:t.kind==='dock'?'Back to Toronto':null});aura.root.position.y+=standY(...t.aura.center);aura.root.name='toronto:ferry-aura:'+t.id;scene.add(aura.root);
    return {id:t.id,box:t.aura,aura};
  });
  // Spec 0075 (V9): each boarding gate has a barrier arm across its opening. It lies closed (red, solid) unless she holds a
  // valid ticket and the island is running; a route that is not built yet (V10) stays closed for good.
  const barriers=terminals.filter(t=>t.kind==='gate'&&t.barrier).map(t=>{
    const b=t.barrier,y=standY(b.x,b.z);
    const geometry=new THREE.BoxGeometry(b.halfX*2,.09,.09),material=new THREE.MeshStandardMaterial({color:t.available?0xb3261e:0x6b6f73,roughness:.55});
    const arm=new THREE.Mesh(geometry,material);arm.position.set(b.x,y+1.0,b.z);arm.rotation.y=b.yaw;arm.name='toronto:ferry-barrier:'+t.id;
    scene.add(arm);
    return {id:t.id,available:Boolean(t.available),arm,geometry,material,
      obstacle:{id:'ferry:gate-barrier:'+t.id,sector:'toronto-waterfront',kind:'furniture',x:b.x,z:b.z,halfX:b.halfX,halfZ:b.halfZ,yaw:b.yaw,height:b.height}};
  });
  let vessel=null,docked=docks?'mainland':null,time=0,sailing=false,lastPose=null;
  const dockPose=side=>{const b=(side==='mainland'?docks.mainland:docks.islands?.[side]??docks.island).berth;return {x:b.centre[0],z:b.centre[1],yaw:headingYaw(b.heading[0],b.heading[1])};};
  if(docks){
    vessel=createFerryVessel({quality});scene.add(vessel.root,vessel.wake);
    vessel.setPose({...dockPose('mainland'),y:waterY},0);
  }
  return {
    terminals,docks,vessel,barriers,
    // open: she may pass the gates (a valid ticket). A route that is not running never opens.
    setGatesOpen(open){for(const b of barriers)b.arm.visible=!(open&&b.available);},
    get docked(){return docked;},get sailing(){return sailing;},
    // The boat's pose while it sails, and its rider point (where she stands) in the world.
    // dt is the real time since the previous pose (the wake and the rocking depend on it).
    pose(sample){const now=performance.now(),dt=lastPose===null?0:Math.min(.1,(now-lastPose)/1000);lastPose=now;sailing=true;vessel?.setPose({x:sample.x,z:sample.z,yaw:sample.yaw,y:waterY},time,dt,true);},
    dock(side){sailing=false;lastPose=null;docked=side;vessel?.setPose({...dockPose(side),y:waterY},time,0,false);},
    rider(){return vessel?.riderAt()??null;},
    update(dt,position){
      time+=dt;
      for(const a of auras)a.aura.update(dt,position??null);
      if(vessel&&!sailing&&docked)vessel.setPose({...dockPose(docked),y:waterY},time,0,false);
      if(vessel&&position){
        const d=Math.hypot(vessel.root.position.x-position[0],vessel.root.position.z-position[1]);
        vessel.show(sailing||d<1500);
      }
    },
    dispose(){for(const b of barriers){b.arm.removeFromParent();b.geometry.dispose();b.material.dispose();}vessel?.dispose();for(const a of auras)a.aura.dispose();},
  };
}
