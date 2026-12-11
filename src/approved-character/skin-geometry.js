import {BufferGeometry} from 'three';

// Keep the mesh, UVs and morph data shared. Only the skin weights and joint
// indices differ between the authored rig and the floor-contact skin.
export function withSkinAttributes(source,indices,weights){
  const geometry=new BufferGeometry();
  geometry.name=source.name;
  geometry.setIndex(source.index);
  for(const [name,attribute] of Object.entries(source.attributes))geometry.setAttribute(name,attribute);
  geometry.setAttribute('skinIndex',indices);
  geometry.setAttribute('skinWeight',weights);
  geometry.morphAttributes=source.morphAttributes;
  geometry.morphTargetsRelative=source.morphTargetsRelative;
  for(const {start,count,materialIndex} of source.groups)geometry.addGroup(start,count,materialIndex);
  geometry.setDrawRange(source.drawRange.start,source.drawRange.count);
  geometry.boundingBox=source.boundingBox?.clone()??null;
  geometry.boundingSphere=source.boundingSphere?.clone()??null;
  geometry.userData=source.userData;
  return geometry;
}
