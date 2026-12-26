// spec 0183: the trees of the snow theme. Broadleaf trees lose their leaves while it snows (conifers keep their needles, as in Toronto's
// winter) and the city gets lighter: the leaf triangles are not drawn at all. The switch is instant and has no cost: every leaf is drawn
// with a material registered here, and "bare" only turns those few materials invisible (`material.visible`), so streamed sectors, shadows and
// every region follow with nothing to rebuild, no new shader and no stutter. Far trees (pictures on two crossed planes) read `bareTrees`,
// a shared uniform, and drop their green pixels.
import * as THREE from 'three';

export const bareTrees={value:0}; // 0 in leaf, 1 bare: the uniform of the far-tree pictures
const leafMaterials=new Set();
let bare=false;

// Marks a material as the leaves of a tree. It follows the season from now on, and leaves the registry when it is disposed.
export function registerLeafMaterial(material){
  if(!material||leafMaterials.has(material))return material;
  leafMaterials.add(material);material.visible=!bare;
  material.addEventListener('dispose',()=>leafMaterials.delete(material));
  return material;
}
export function setBareTrees(on){
  on=Boolean(on);if(on===bare)return;
  bare=on;bareTrees.value=on?1:0;
  for(const material of leafMaterials)material.visible=!on;
}
export const treesAreBare=()=>bare;
export const leafMaterialCount=()=>leafMaterials.size;

// ---- Pack trees (src/toronto-tree-models.js): one mesh and one hand-painted atlas hold the bark and the leaf cards. ----
// Where each part lives in the atlas (UV, v down as in glTF). A triangle is bark when its centre falls in a bark region.
const BARK_REGIONS={
  oak:(u,v)=>u<.49||(u<.6&&v>.9),         // the bark sheet on the left, and the trunk's end cap under the leaves
  birch:(u,v)=>v<.16||(u>.465&&u<.65),    // the bark pieces along the top, and the long strip
};
export const hasLeafSplit=name=>/^(oak|birch)_/.test(name);
// Reorders the index so that the bark triangles come first, then the leaf cards, and adds the two draw groups (0 bark, 1 leaves). Once per
// geometry (the pack's geometry is shared by every tree of a model). Returns the leaf share, or null when the geometry is not split.
export function splitLeafGroups(geometry,name){
  const test=BARK_REGIONS[name.split('_')[0]];
  if(!test||!geometry.index||!geometry.attributes.uv)return null;
  if(geometry.userData.leafSplit)return geometry.userData.leafSplit;
  const index=geometry.index.array,uv=geometry.attributes.uv,bark=[],leaves=[];
  for(let t=0;t<index.length;t+=3){
    const a=index[t],b=index[t+1],c=index[t+2];
    const u=(uv.getX(a)+uv.getX(b)+uv.getX(c))/3,v=(uv.getY(a)+uv.getY(b)+uv.getY(c))/3;
    (test(u,v)?bark:leaves).push(a,b,c);
  }
  const ordered=new index.constructor(index.length);ordered.set(bark,0);ordered.set(leaves,bark.length);
  geometry.setIndex(new THREE.BufferAttribute(ordered,1));
  geometry.clearGroups();
  geometry.addGroup(0,bark.length,0);geometry.addGroup(bark.length,leaves.length,1);
  return geometry.userData.leafSplit={bark:bark.length/3,leaves:leaves.length/3};
}
const LEAF_VARIANTS=new WeakMap();
// The leaf twin of a (lit) bark material: the same texture and look, but a material of its own that the season can hide.
export function leafMaterialOf(material){
  if(!LEAF_VARIANTS.has(material))LEAF_VARIANTS.set(material,registerLeafMaterial(material.clone()));
  return LEAF_VARIANTS.get(material);
}
