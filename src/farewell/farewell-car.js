// Spec 0129: the car of the farewell ride. The game's own sedan (toronto-traffic.js), alone, dark grey, moved by the ride each frame.
import * as THREE from 'three';
import {parkedCarGroup} from '../toronto-traffic.js';

export function createFarewellCar(){
  const body=parkedCarGroup([{x:0,z:0,heading:0,model:0,tone:3}],{ground:()=>0,name:'farewell:car'});
  const root=new THREE.Group();root.name='farewell:car-root';root.rotation.order='YXZ';root.add(body);
  return {
    root,
    // `heading`: atan2(dx,dz) of the way it goes; `pitch`: positive when the road climbs ahead of it.
    place({x,z,heading},y,pitch=0){root.position.set(x,y+.02,z);root.rotation.set(-pitch,heading,0);},
    dispose(){root.removeFromParent();body.userData.dispose?.();},
  };
}
