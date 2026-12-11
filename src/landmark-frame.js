// Spec 0043: each landmark model is built in its own frame, shared by the generator
// (tools/landmarks/) and the runtime: origin at the mean of its OSM outline's vertices
// (closing vertex excluded), +x east, +z south, y up from the ground, metres. The runtime only
// translates it there and sets y to `landmarkBaseY`: no scale, no rotation, no arbitrary vertical
// offset.
export function landmarkOrigin(landmark){
  const ring=landmark.points;
  const n=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.length-1:ring.length;
  let x=0,z=0;for(let i=0;i<n;i++){x+=ring[i][0];z+=ring[i][1];}
  return [x/n,z/n];
}
export const toLandmark=(landmark,[x,z])=>{const [ox,oz]=landmarkOrigin(landmark);return [x-ox,z-oz];};

// Spec 0043 (revisão): the model's y = 0 is the LOWEST HRDEM ground under its outline. The ground at
// the outline's mean left the Rogers Centre up to 6 m in the air on its low side (10 m of slope
// under it) and Ripley's 2 m. These landmarks are built into the slope that rises from Bremner Blvd
// to the tower, with their entrances and steps on the low street side, so the low side is the
// floor and the higher ground covers the back. Same rule in the generator and in the runtime.
export function landmarkBaseY(landmark,at){
  const ring=landmark.points;let low=Infinity;
  for(const [x,z] of ring)low=Math.min(low,at(x,z));
  return Number.isFinite(low)?low:at(...landmarkOrigin(landmark));
}
