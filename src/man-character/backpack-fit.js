import {MathUtils} from 'three';

// Spec 0107: the scan's straps were flattened against the empty backpack.
// Open only their forward arc around this torso; retain the bag shell and UVs.
// Own the fitted geometry so neither the woman nor the cached GLB is modified.
export function fitMaleBackpack(backpack){
  backpack.traverse(object=>{
    if(!object.isMesh)return;
    const geometry=object.geometry.clone(),positions=geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      const strap=MathUtils.smoothstep(-z,.18,.32);
      positions.setXYZ(i,x*(1+.15*strap),y*(1-.22*strap),z-(.14+.10*(1-MathUtils.smoothstep(y,.20,.80)))*strap);
    }
    positions.needsUpdate=true;
    geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    object.geometry=geometry;
  });
}
