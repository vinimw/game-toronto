import * as THREE from 'three';
import {createCoyoteDemo} from './coyote-demo.js';

// Fictional wildlife dressing on the imported Montclair Avenue segment.
// Coordinates are already in the map's local projected space.
export const montclairCoyoteSite={x:4168,z:-3927,angle:-2.8613};

export function createMontclairCoyotes(){
  const root=new THREE.Group();root.name='montclair-coyotes';
  let animals=[],pending=false,failed=false,sampleGround=()=>0,encounter=null,wasEncounter=false;
  const {x,z,angle}=montclairCoyoteSite;
  return {
    root,
    detach(){encounter?.cancel();root.removeFromParent();},
    snapshot(){return {loaded:animals.length,pending,encounter:encounter?.snapshot(),animals:animals.map(({root:r})=>({
      x:r.position.x,y:r.position.y,z:r.position.z,yaw:r.rotation.y,visible:root.visible&&r.visible,
    }))};},
    update(dt,scene,position,ground,ready=true,context=null){
      encounter=context?.encounter??null;
      if(!scene){encounter?.cancel();root.removeFromParent();return;}
      if(root.parent!==scene)scene.add(root);
      sampleGround=ground;
      const near=Math.hypot(position.x-x,position.z-z)<85;
      root.visible=(near&&ready)||Boolean(encounter?.active);
      if(near&&ready&&!animals.length&&!pending&&!failed){
        pending=true;
        (async()=>{
          for(let i=0;i<2;i++){
            const lane=(i===0?-1:1)*1.15;
            const origin=new THREE.Vector3(x+lane*Math.sin(angle),0,z+lane*Math.cos(angle));
            const animal=await createCoyoteDemo(root,origin,(px,pz)=>sampleGround(px,pz),{
              name:'montclair-coyote-'+(i+1),walkOnly:true,label:false,fading:true,
              straight:12,turnRadius:.6,angle,offsetZ:0,progress:i*.5,
            });
            animal.update(0);animals.push(animal);
          }
        })().catch(error=>{failed=true;root.visible=false;console.warn('Montclair coyotes failed to load:',error);})
          .finally(()=>{pending=false;});
      }
      const poses=encounter?.update(dt,{active:Math.hypot(position.x-x,position.z-z)<170,
        blocked:Boolean(context?.blocked),ready:animals.length===2&&ready,
        positions:animals.map(a=>({x:a.root.position.x,z:a.root.position.z,yaw:a.root.rotation.y})),
        player:[position.x,position.z],canWalk:context?.canWalk??(()=>true)});
      if(poses){root.visible=true;animals.forEach((animal,i)=>animal.update(context?.blocked?0:dt,poses[i]));}
      else if(root.visible){for(const animal of animals)animal.update(wasEncounter?0:dt);}
      wasEncounter=Boolean(poses);
    },
  };
}
