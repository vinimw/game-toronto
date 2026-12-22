export {backpackAsset} from '../preload-plan.js';

// Spec 0103: authored in the avatar's bind space, then converted to Spine space.
// No per-frame rotation overrides: the existing skeleton carries the accessory.
export function attachBackpack(model,spine,source){
  if(!spine)throw new Error('Backpack requires the Spine bone');
  const backpack=source.clone(true);
  backpack.name='woman-backpack';
  backpack.scale.setScalar(.33);
  backpack.rotation.y=Math.PI;
  backpack.position.set(0,.56,-.14);
  backpack.traverse(object=>{
    if(object.isMesh){object.castShadow=false;object.receiveShadow=true;}
  });
  model.add(backpack);
  model.updateWorldMatrix(true,true);
  spine.attach(backpack);
  return backpack;
}
