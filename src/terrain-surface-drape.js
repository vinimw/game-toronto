// Subdivide only where a planar road triangle differs from the HRDEM surface.
// X/Z, imported width and boundary stay identical. The vertex map lets review
// recover the same centreline from the actual refined mesh, not a proxy mesh.
export function drapeSurface(vertices,terrain,tolerance=.025){
 const positions=[],sourceVertexMap=[];
 function emit(a,b,c,depth,offset){
   const mid=(p,q)=>{const x=(p.x+q.x)/2,z=(p.z+q.z)/2;return {x,z,y:terrain.at(x,z)+offset};};
   const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
   const centerError=Math.abs(terrain.at((a.x+b.x+c.x)/3,(a.z+b.z+c.z)/3)+offset-(a.y+b.y+c.y)/3);
   const error=Math.max(centerError,Math.abs(ab.y-(a.y+b.y)/2),Math.abs(bc.y-(b.y+c.y)/2),Math.abs(ca.y-(c.y+a.y)/2));
   if(error>tolerance&&depth<6){
     emit(a,ab,ca,depth+1,offset);emit(ab,b,bc,depth+1,offset);
     emit(ca,bc,c,depth+1,offset);emit(ab,bc,ca,depth+1,offset);return;
   }
   for(const p of [a,b,c]){
     if(p.source!==undefined)sourceVertexMap[p.source]=positions.length/3;
     positions.push(p.x,p.y,p.z);
   }
 }
 for(let i=0;i<vertices.length;i+=9){
   const offset=vertices[i+1];
   const points=[0,3,6].map(k=>({x:vertices[i+k],y:terrain.at(vertices[i+k],vertices[i+k+2])+offset,z:vertices[i+k+2],source:(i+k)/3}));
   emit(...points,0,offset);
 }
 return {positions,sourceVertexMap};
}
