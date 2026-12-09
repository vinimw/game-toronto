import * as THREE from 'three';
import {parkSurfaceFinish} from './park-surface-finish.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {applyFacadeShader} from './facade-shader.js';

// Every part of a merged batch must expose the same attributes. Parts that do
// not describe a facade (foundations, landmarks, boxes) get neutral values,
// which the facade shader treats as "no pattern".
function ensureFacadeAttributes(geometry){
  const count=geometry.attributes.position.count;
  if(!geometry.getAttribute('aFacade'))geometry.setAttribute('aFacade',new THREE.BufferAttribute(new Float32Array(count*4),4));
  if(!geometry.getAttribute('aSurface'))geometry.setAttribute('aSurface',new THREE.BufferAttribute(new Float32Array(count*3),3));
}

// Generic context buildings share one draw call per visible spatial batch.
// Custom landmarks keep their original meshes and material controls.
export function terrainBuildingBatches(scene){
  const chunks=new Map(),identities=new Map();
  return {
    add(group,point){
      const key=point.map(value=>Math.floor(value/160)).join(':');
      const parts=chunks.get(key)??[];
      chunks.set(key,parts);
      group.updateMatrixWorld(true);
      for(const mesh of group.children){
        const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
        // The merged material is untextured. Retain a common vertex layout
        // for the roof, walls and independently generated foundation.
        geometry.deleteAttribute('uv');
        ensureFacadeAttributes(geometry);
        geometry.applyMatrix4(mesh.matrixWorld);
        const colors=new Float32Array(geometry.attributes.position.count*3);
        const {r,g,b}=mesh.material.color;
        const tint=mesh.material.vertexColors?geometry.getAttribute('color'):null;
        for(let i=0;i<colors.length;i+=3){
          const vertex=i/3;
          colors[i]=r*(tint?.getX(vertex)??1);
          colors[i+1]=g*(tint?.getY(vertex)??1);
          colors[i+2]=b*(tint?.getZ(vertex)??1);
        }
        geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
        const records=identities.get(key)??[];records.push({firstTriangle:parts.reduce((n,g)=>n+g.attributes.position.count/3,0),triangles:geometry.attributes.position.count/3,...group.userData});identities.set(key,records);
        parts.push(geometry);
        mesh.geometry.dispose();mesh.material.dispose();
      }
    },
    dispose(){
      for(const parts of chunks.values())for(const part of parts)part.dispose();
      chunks.clear();
    },
    attach(){
      const material=applyFacadeShader(parkSurfaceFinish(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.91}),'wall'));
      for(const [key,parts] of chunks){
        const mesh=new THREE.Mesh(mergeGeometries(parts),material);
        mesh.name='terrain-buildings:'+key;mesh.userData={system:'terrain-building-batches',sector:key,features:identities.get(key)};
        scene.add(mesh);
        for(const part of parts)part.dispose();
      }
      if(!chunks.size)material.dispose();
      chunks.clear();
    },
  };
}
