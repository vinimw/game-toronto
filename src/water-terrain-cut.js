import * as THREE from 'three';

const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function split(poly,a,b){
  const inside=[],outside=[];
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],dp=cross(a,b,p),dq=cross(a,b,q);
    (dp>=0?inside:outside).push(p);
    if((dp>=0)!==(dq>=0)){
      const t=dp/(dp-dq),hit=p.map((v,k)=>v+(q[k]-v)*t);
      inside.push(hit);outside.push(hit);
    }
  }
  return {inside,outside};
}
// Subtract convex water triangles; vertices retain interpolated HRDEM elevation.
export function subtractTriangle(poly,clip){
  if(cross(clip[0],clip[1],clip[2])<0)clip=[...clip].reverse();
  const result=[];let remaining=poly;
  for(let i=0;i<3&&remaining.length>=3;i++){
    const part=split(remaining,clip[i],clip[(i+1)%3]);
    if(part.outside.length>=3)result.push(part.outside);
    remaining=part.inside;
  }
  return result;
}
const triangulations=new WeakMap();
export function waterTerrainCut(geometry,waters){
  if(!waters.length)return geometry;
  geometry.computeBoundingBox();
  const bounds=geometry.boundingBox;
  const cutters=waters.flatMap(w=>{
    if(triangulations.has(w))return triangulations.get(w);
    const points=w.points.map(p=>new THREE.Vector2(...p));
    const cuts=THREE.ShapeUtils.triangulateShape(points,[]).map(face=>{
      const tri=face.map(i=>w.points[i]);
      return {tri,minX:Math.min(...tri.map(p=>p[0])),maxX:Math.max(...tri.map(p=>p[0])),
        minZ:Math.min(...tri.map(p=>p[1])),maxZ:Math.max(...tri.map(p=>p[1]))};
    });
    triangulations.set(w,cuts);return cuts;
  }).filter(c=>c.minX<=bounds.max.x&&c.maxX>=bounds.min.x&&c.minZ<=bounds.max.z&&c.maxZ>=bounds.min.z);
  if(!cutters.length)return geometry;
  geometry.computeVertexNormals();
  const source=geometry.index?geometry.toNonIndexed():geometry;
  const p=source.attributes.position,c=source.attributes.color,n=source.attributes.normal,positions=[],colors=[],normals=[];
  for(let i=0;i<p.count;i+=3){
    const triangle=[0,1,2].map(k=>[p.getX(i+k),p.getZ(i+k),p.getY(i+k),c.getX(i+k),c.getY(i+k),c.getZ(i+k),n.getX(i+k),n.getY(i+k),n.getZ(i+k)]);
    const xs=triangle.map(v=>v[0]),zs=triangle.map(v=>v[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    let fragments=[triangle];
    for(const cut of cutters){
      if(cut.minX>maxX||cut.maxX<minX||cut.minZ>maxZ||cut.maxZ<minZ)continue;
      fragments=fragments.flatMap(poly=>subtractTriangle(poly,cut.tri));
      if(!fragments.length)break;
    }
    for(const poly of fragments)for(let j=1;j<poly.length-1;j++){
      if(Math.abs(cross(poly[0],poly[j],poly[j+1]))<1e-9)continue;
      for(const v of [poly[0],poly[j],poly[j+1]]){
        positions.push(v[0],v[2],v[1]);colors.push(...v.slice(3,6));normals.push(...v.slice(6,9));
      }
    }
  }
  const result=new THREE.BufferGeometry();
  result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  result.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  result.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));result.normalizeNormals();
  if(source!==geometry)source.dispose();geometry.dispose();
  return result;
}
