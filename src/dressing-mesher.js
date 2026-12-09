import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Surface kinds read by the props shader (grain, scratches, glow, ...).
export const KIND={iron:0,wood:1,stone:2,grass:3,glass:4,cloth:5,fur:6};
const keep=new Set(['position','normal','uv','color','aKind','skinIndex','skinWeight']);

// Accumulates vertex-coloured primitives into one non-indexed geometry.
// Every vertex also carries a surface kind and metric uvs (x, y+z in metres
// scaled by the piece), so the shader can paint wood grain along a slat.
export function createMesher(){
  const parts=[];
  const colour=new THREE.Color(),position=new THREE.Vector3(),normal=new THREE.Vector3(),scale=new THREE.Vector3();
  return {
    // `ground` darkens vertices near the soil (a cheap contact shadow); `paint`
    // may replace the colour per vertex from world position and normal.
    add(source,matrix,color,{ground=null,paint=null,tone=0,kind=KIND.iron,bone}={}){
      const geometry=source.index?source.toNonIndexed():source.clone();
      scale.setFromMatrixScale(matrix);
      const count=geometry.attributes.position.count;
      const uvs=new Float32Array(count*2);
      for(let i=0;i<count;i++){
        position.fromBufferAttribute(geometry.attributes.position,i);
        uvs[i*2]=position.x*scale.x;uvs[i*2+1]=position.y*scale.y+position.z*scale.z;
      }
      geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
      geometry.applyMatrix4(matrix);
      const colors=new Float32Array(count*3);
      colour.set(color);
      for(let i=0;i<count;i++){
        position.fromBufferAttribute(geometry.attributes.position,i);
        normal.fromBufferAttribute(geometry.attributes.normal,i);
        let r=colour.r,g=colour.g,b=colour.b;
        if(paint)[r,g,b]=paint(position,normal,[r,g,b]);
        let shade=1+tone;
        if(ground!==null)shade*=.64+.36*THREE.MathUtils.clamp((position.y-ground)/.8,0,1);
        colors[i*3]=r*shade;colors[i*3+1]=g*shade;colors[i*3+2]=b*shade;
      }
      geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      geometry.setAttribute('aKind',new THREE.BufferAttribute(new Float32Array(count).fill(kind),1));
      // Rigid skinning: every vertex follows exactly one bone (animated animals).
      if(bone!==undefined){
        const indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
        for(let i=0;i<count;i++){indices[i*4]=bone;weights[i*4]=1;}
        geometry.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
        geometry.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
      }
      for(const name of Object.keys(geometry.attributes))if(!keep.has(name))geometry.deleteAttribute(name);
      parts.push(geometry);
    },
    build:()=>parts.length?mergeGeometries(parts):null,
  };
}

const unit=new THREE.BoxGeometry(1,1,1);
export function compose(base,[x,y,z],[rx,ry,rz]=[0,0,0],[sx,sy,sz]=[1,1,1]){
  const local=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));
  return base.clone().multiply(local);
}
export const box=(mesher,base,at,size,color,context,rotation)=>mesher.add(unit,compose(base,at,rotation,size),color,context);
// A lathe turned from [radius, height] pairs: posts, lanterns, bins and lids.
export function lathe(mesher,base,at,profile,segments,color,context,rotation){
  mesher.add(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments),compose(base,at,rotation),color,context);
}
// A bent iron or wooden rod through local points (a straight one needs two).
export function rod(mesher,base,points,radius,color,context,{sides=6,segments=Math.max(1,points.length*3)}={}){
  const curve=points.length>2?new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'catmullrom',.5)
    :new THREE.LineCurve3(new THREE.Vector3(...points[0]),new THREE.Vector3(...points[1]));
  mesher.add(new THREE.TubeGeometry(curve,points.length>2?segments:1,radius,sides,false),base,color,context);
}
