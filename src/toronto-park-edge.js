import * as THREE from 'three';
import {entranceTrees} from './north-entrance-art.js';
import {leafGlow} from './park-surface-finish.js';
import {nearSegment} from './geo.js';
import {groundY} from './toronto-ground.js';
import {pathWidth} from './visual-settings.js';

// High Park as seen from the Toronto scene (docs/specs/0016): the park's own trees, at the
// park's own positions, drawn with the park's maple and oak GLBs.
// - `public/data/toronto-park-edge.json` (tools/build_toronto_park_edge.mjs) holds the band of
//   High Park's tree layout south of Bloor St W: OSM natural=tree points and the woodland fill.
// - The 11 north-entrance trees (spec 0006) come from the entrance art itself.
export const TORONTO_PARK_EDGE_DATA='data/toronto-park-edge.json';
export const EDGE_VARIANTS=['maple-43','maple-79','oak-31','oak-67'];
// Mobile Low keeps the nearer rows; the far trees there are lost in the fog anyway.
const LOW_REACH=[-200,-118,110,40];

export function validParkEdge(data){
  return data?.dataset==='toronto-park-edge'&&Array.isArray(data.trees)&&data.trees.every(tree=>
    tree.length===6&&tree.slice(0,5).every(Number.isFinite)&&EDGE_VARIANTS[tree[2]]);
}

// Trees whose trunk would stand on a street or sidewalk of the Toronto scene are left out: the
// park's art trees sit where the park scene draws no Bloor St W.
export function clearOfStreets(trees,features=[]){
  const segments=features.filter(feature=>feature.kind==='path').flatMap(feature=>feature.points.slice(1).map((b,index)=>
    ({a:feature.points[index],b,clearance:pathWidth(feature)/2+1.2})));
  return trees.filter(tree=>segments.every(({a,b,clearance})=>nearSegment([tree.x,tree.z],a,b)>=clearance));
}

export function parkEdgeTrees(edge,features=[]){
  const fromData=(edge?.trees??[]).map(([x,z,variant,scale,yaw,osmId])=>
    ({id:osmId?'osm-tree:'+osmId:`park-edge:${x}:${z}`,x,z,variant,scale,yaw,osmId:osmId||null}));
  const entrance=entranceTrees.map(([osmId,x,z,variant,scale,yaw],index)=>
    ({id:'north-tree:'+index,x,z,variant:EDGE_VARIANTS.indexOf(variant),scale,yaw,osmId}));
  return clearOfStreets([...entrance,...fromData],features);
}

// The trunk is solid only where the player can reach it: inside the scene's data box.
export function parkEdgeObstacles(trees,bbox){
  const [minX,minZ,maxX,maxZ]=bbox;
  return trees.filter(tree=>tree.x>minX&&tree.x<maxX&&tree.z>minZ&&tree.z<maxZ).map(tree=>({
    id:'toronto-edge:'+tree.id,sector:'toronto-park-edge',kind:'tree',x:tree.x,z:tree.z,osmId:tree.osmId,
    radius:(tree.variant<2?.64:.55)*tree.scale,height:(tree.variant<2?13.8:11.7)*tree.scale,
  }));
}

export function selectEdgeTrees(trees,quality){
  if(quality!=='low')return trees;
  const [a,b,c,d]=LOW_REACH;
  return trees.filter(tree=>tree.x>=a&&tree.x<c&&tree.z>=b&&tree.z<d);
}

// One InstancedMesh per variant and part (bark, leaf cards); `models` maps variant index → GLB scene.
export function buildEdgeForest(trees,models){
  const root=new THREE.Group();root.name='toronto:high-park-edge';
  const pose=new THREE.Object3D(),matrix=new THREE.Matrix4(),tint=new THREE.Color(),owned=[];
  for(const [variant,model] of models){
    const selection=trees.filter(tree=>tree.variant===variant);
    if(!selection.length)continue;
    model.updateMatrixWorld(true);
    model.traverse(part=>{
      if(!part.isMesh)return;
      const leaf=part.material.name?.startsWith('LeafCards');
      const material=leaf?part.material.clone():part.material;
      if(leaf){material.alphaTest=.33;material.transparent=false;material.side=THREE.DoubleSide;leafGlow(material);owned.push(material);}
      const batch=new THREE.InstancedMesh(part.geometry,material,selection.length);
      batch.name='edge:'+EDGE_VARIANTS[variant]+(leaf?':foliage':':bark');
      batch.castShadow=true;batch.receiveShadow=false;
      selection.forEach((tree,index)=>{
        pose.position.set(tree.x,groundY(tree.x,tree.z),tree.z);pose.rotation.y=tree.yaw;pose.scale.setScalar(tree.scale);pose.updateMatrix();
        batch.setMatrixAt(index,matrix.multiplyMatrices(pose.matrix,part.matrixWorld));
        const variation=.91+(index%7)*.018;
        // Street trees may carry their own leaf tint (purple-leaved maples, spec 0017); bark stays plain.
        if(tree.tint&&leaf)batch.setColorAt(index,tint.setRGB(...tree.tint));
        else batch.setColorAt(index,tint.setRGB(variation,variation*1.015,variation*.94));
      });
      batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true;
      batch.computeBoundingSphere();root.add(batch);
    });
  }
  let triangles=0;
  root.traverse(mesh=>{if(mesh.isInstancedMesh){
    const g=mesh.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3*mesh.count;}});
  return {root,triangles,trees:trees.length,dispose(){
    root.removeFromParent();
    root.traverse(mesh=>{if(mesh.isInstancedMesh)mesh.dispose();});
    for(const material of owned)material.dispose();
  }};
}
