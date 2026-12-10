import * as THREE from 'three';
import {createGridIndex,pointsBounds} from './spatial-index.js';

const cross=([ax,az],[bx,bz],[x,z])=>(bx-ax)*(z-az)-(bz-az)*(x-ax);
const EPSILON=1e-7;

function clipAgainstEdge(polygon,a,b,winding){
  const out=[];
  let previous=polygon.at(-1),previousSide=winding*cross(a,b,previous);
  for(const point of polygon){
    const side=winding*cross(a,b,point);
    const inside=side>=0,wasInside=previousSide>=0;
    if(inside!==wasInside){
      const t=previousSide/(previousSide-side);
      out.push(previous.map((value,i)=>value+(point[i]-value)*t));
    }
    if(inside)out.push(point);
    previous=point;previousSide=side;
  }
  return out;
}

// Clip decals to the exact triangles being drawn, then interpolate both the
// asphalt height and the decal's UVs on each clipped piece. Independent terrain
// subdivisions can disagree inside a triangle even when their vertices agree.
export function roadPaintProjector(asphalt){
  const source=asphalt.getAttribute('position'),triangles=[];
  for(let i=0;i<source.count;i+=3){
    const points=[0,1,2].map(k=>[source.getX(i+k),source.getZ(i+k),source.getY(i+k)]);
    const area=cross(...points);
    if(Math.abs(area)>EPSILON)triangles.push({points,area,bounds:pointsBounds(points)});
  }
  const index=createGridIndex(triangles,triangle=>triangle.bounds,4);
  return paint=>{
    const position=paint.getAttribute('position'),color=paint.getAttribute('color'),uv=paint.getAttribute('uv');
    const vertices=[],colors=[],uvs=[],normals=[];
    for(let i=0;i<position.count;i+=3){
      const marks=[0,1,2].map(k=>[position.getX(i+k),position.getZ(i+k),uv.getX(i+k),uv.getY(i+k)]);
      const [w,n,e,s]=pointsBounds(marks),lift=position.getY(i),rgb=[color.getX(i),color.getY(i),color.getZ(i)];
      for(const id of index.near([(w+e)/2,(n+s)/2],Math.max(e-w,s-n)/2)){
        const {points:[a,b,c],area,bounds:[aw,an,ae,as]}=triangles[id];
        if(e<aw||w>ae||s<an||n>as)continue;
        const winding=Math.sign(area);
        let polygon=clipAgainstEdge(marks,a,b,winding);
        if(polygon.length<3)continue;
        polygon=clipAgainstEdge(polygon,b,c,winding);
        if(polygon.length<3)continue;
        polygon=clipAgainstEdge(polygon,c,a,winding);
        for(let k=2;k<polygon.length;k++){
          const face=[polygon[0],polygon[k-1],polygon[k]];
          if(Math.abs(cross(...face))<=EPSILON)continue;
          for(const point of face){
            const h=(cross(b,c,point)*a[2]+cross(c,a,point)*b[2]+cross(a,b,point)*c[2])/area;
            vertices.push(point[0],h+lift,point[1]);
            uvs.push(point[2],point[3]);colors.push(...rgb);normals.push(0,1,0);
          }
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    return geometry;
  };
}
