import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {assets} from '../asset-fetch.js';
import {assetUrl} from '../asset-url.js';
import {backpackAsset} from '../preload-plan.js';
export {backpackAsset} from '../preload-plan.js';

// Spec 0107: both avatars share the source mesh/textures; each action clones its material.
let source;
export function loadBackpack({onBytes,signal}={}){
  return source??=assets.load(backpackAsset,{onBytes,signal})
    .then(bytes=>new GLTFLoader().parseAsync(bytes,assetUrl('assets/characters/')))
    .then(gltf=>gltf.scene).catch(error=>{source=undefined;throw error;});
}

// Spec 0103: authored in the avatar's bind space, then converted to Spine space.
// No per-frame rotation overrides: the existing skeleton carries the accessory.
export function attachBackpack(model,spine,source,{name='woman-backpack',scale=.33,position=[0,.56,-.14]}={}){
  if(!spine)throw new Error('Backpack requires the Spine bone');
  const backpack=source.clone(true);
  backpack.name=name;
  backpack.scale.setScalar(scale);
  backpack.rotation.y=Math.PI;
  backpack.position.fromArray(position);
  backpack.traverse(object=>{
    if(object.isMesh){object.castShadow=false;object.receiveShadow=true;}
  });
  model.add(backpack);
  model.updateWorldMatrix(true,true);
  spine.attach(backpack);
  return backpack;
}
