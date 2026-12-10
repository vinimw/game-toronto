// Spec 0043: each landmark model is built in its own frame, shared by the generator
// (tools/landmarks/) and the runtime: origin at the mean of its OSM outline's vertices
// (closing vertex excluded), +x east, +z south, y up from the ground, metres. The runtime only
// translates it there and sets y to the HRDEM ground at the origin: no scale, no rotation, no
// arbitrary vertical offset.
export function landmarkOrigin(landmark){
  const ring=landmark.points;
  const n=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.length-1:ring.length;
  let x=0,z=0;for(let i=0;i<n;i++){x+=ring[i][0];z+=ring[i][1];}
  return [x/n,z/n];
}
export const toLandmark=(landmark,[x,z])=>{const [ox,oz]=landmarkOrigin(landmark);return [x-ox,z-oz];};
