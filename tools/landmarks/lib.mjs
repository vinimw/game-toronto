// Shared helpers of the landmark generator (docs/specs/0043). Everything here is plain
// Three.js geometry, exported to GLB in Node; no textures (colour, roughness and metalness
// only), so the files stay small and need no image decoding at runtime.
import {writeFile,mkdir} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

globalThis.FileReader??=class{ // GLTFExporter reads Blobs through FileReader (absent in Node).
  readAsArrayBuffer(blob){blob.arrayBuffer().then(buffer=>{this.result=buffer;this.onloadend?.();});}
  readAsDataURL(blob){blob.arrayBuffer().then(buffer=>{this.result='data:application/octet-stream;base64,'+Buffer.from(buffer).toString('base64');this.onloadend?.();});}
};

// The Toronto scene has no environment map, so metalness only darkens a surface (it reflects
// nothing): metal and glass are capped at .15 and get their brightness from the colour instead.
export const mat=(name,color,extra={})=>Object.assign(new THREE.MeshStandardMaterial({color,roughness:.85,...extra,metalness:Math.min(.15,extra.metalness??0)}),{name});

// Collects geometry per material and merges it into one mesh each (one draw call per material).
export class Batch{
  constructor(){this.parts=new Map();}
  add(material,geometry,matrix=null){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone();
    for(const key of Object.keys(g.attributes))if(!['position','normal'].includes(key))g.deleteAttribute(key);
    if(matrix)g.applyMatrix4(matrix);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!this.parts.has(material))this.parts.set(material,[]);
    this.parts.get(material).push(g);
    return this;
  }
  meshes(prefix){
    const out=[];
    for(const [material,list] of this.parts){
      // Indexed: vertices equal in position and normal are shared (about half the bytes).
      const merged=mergeVertices(mergeGeometries(list,false),1e-4);
      merged.computeBoundingBox();merged.computeBoundingSphere();
      const mesh=new THREE.Mesh(merged,material);mesh.name=`${prefix}:${material.name}`;out.push(mesh);
    }
    return out;
  }
}

// Flat-shaded triangle soup from a list of quads/triangles (each face a list of [x,y,z]).
export function faces(list){
  const positions=[];
  for(const f of list){
    for(let i=1;i<f.length-1;i++)positions.push(...f[0],...f[i],...f[i+1]);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.computeVertexNormals();
  return g;
}

// Loft through horizontal slices that share a vertex count (each slice: list of [x,z] at y).
// `smooth`: shared normals around the ring (curved surfaces); otherwise flat faces.
export function loft(slices,{closed=true,smooth=false,capTop=false,capBottom=false}={}){
  const n=slices[0].ring.length,positions=[],indices=[];
  for(const {y,ring} of slices)for(const [x,z] of ring)positions.push(x,y,z);
  const m=closed?n:n-1;
  for(let s=0;s<slices.length-1;s++)for(let i=0;i<m;i++){
    const a=s*n+i,b=s*n+(i+1)%n,c=(s+1)*n+(i+1)%n,d=(s+1)*n+i;
    indices.push(a,c,b,a,d,c);
  }
  let g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
  if(!smooth)g=g.toNonIndexed();
  g.computeVertexNormals();
  const out=[g];
  const cap=(slice,up)=>{const shape=new THREE.Shape(slice.ring.map(([x,z])=>new THREE.Vector2(x,-z)));
    const c=new THREE.ShapeGeometry(shape);c.deleteAttribute("uv");c.rotateX(-Math.PI/2);c.translate(0,slice.y,0);if(!up){c.scale(1,-1,1);c.translate(0,2*slice.y,0);}return c;};
  if(capTop)out.push(cap(slices.at(-1),true));
  if(capBottom)out.push(cap(slices[0],false));
  return out.length>1?mergeGeometries(out.map(x=>x.index?x.toNonIndexed():x),false):g;
}

// Ring (polygon in XZ, counter-clockwise or not) as a vertical prism from y0 to y1.
export function prism(ring,y0,y1,{top=true,bottom=false}={}){
  const r=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
  return loft([{y:y0,ring:r},{y:y1,ring:r}],{capTop:top,capBottom:bottom});
}

// Surface of revolution around y from a profile of [radius,y] (radius ≥ 0), `segments` around.
export function lathe(profile,segments,{phase=0}={}){
  const g=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments,phase);
  g.deleteAttribute('uv');
  return g;
}

export const ringAround=(r,segments,phase=0)=>Array.from({length:segments},(_,i)=>{const a=phase+i/segments*Math.PI*2;return [Math.cos(a)*r,Math.sin(a)*r];});

export function triangles(object){
  let n=0;object.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3;});return Math.round(n);
}

export async function exportGlb(scene,path){
  scene.updateMatrixWorld(true);
  const glb=await new GLTFExporter().parseAsync(scene,{binary:true});
  await mkdir(path.split('/').slice(0,-1).join('/'),{recursive:true});
  await writeFile(path,Buffer.from(glb));
  return glb.byteLength;
}
