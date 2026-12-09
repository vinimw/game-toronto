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

// Same idea, but every triangle is split to one shared depth, so neighbours
// always agree along their common edge: no T-junction cracks that let the
// terrain show through as thin pale lines. The depth is the smallest one that
// keeps every triangle within the tolerance (capped).
export function drapeSurfaceUniform(vertices,terrain,tolerance=.05,cap=4){
 const triangles=[];
 for(let i=0;i<vertices.length;i+=9){
   const offset=vertices[i+1];
   triangles.push([0,3,6].map(k=>({x:vertices[i+k],y:terrain.at(vertices[i+k],vertices[i+k+2])+offset,z:vertices[i+k+2]})).concat(offset));
 }
 const mid=(p,q,offset)=>{const x=(p.x+q.x)/2,z=(p.z+q.z)/2;return {x,z,y:terrain.at(x,z)+offset};};
 const error=(a,b,c,offset)=>Math.max(
   Math.abs(terrain.at((a.x+b.x+c.x)/3,(a.z+b.z+c.z)/3)+offset-(a.y+b.y+c.y)/3),
   Math.abs(mid(a,b,offset).y-(a.y+b.y)/2),Math.abs(mid(b,c,offset).y-(b.y+c.y)/2),Math.abs(mid(c,a,offset).y-(c.y+a.y)/2));
 const split=(a,b,c,offset)=>{const ab=mid(a,b,offset),bc=mid(b,c,offset),ca=mid(c,a,offset);return [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]];};
 const needed=(a,b,c,offset,depth)=>{
   if(depth>=cap||error(a,b,c,offset)<=tolerance)return depth;
   return Math.max(...split(a,b,c,offset).map(t=>needed(...t,offset,depth+1)));
 };
 const target=Math.max(0,...triangles.map(([a,b,c,offset])=>needed(a,b,c,offset,0)));
 const positions=[];
 const emit=(a,b,c,offset,depth)=>{
   if(depth>=target){for(const p of [a,b,c])positions.push(p.x,p.y,p.z);return;}
   for(const t of split(a,b,c,offset))emit(...t,offset,depth+1);
 };
 for(const [a,b,c,offset] of triangles)emit(a,b,c,offset,0);
 return {positions,depth:target};
}
