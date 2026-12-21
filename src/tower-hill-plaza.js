// Spec 0088: Tower Hill Plaza, the lawn between St Clair Ave W / Walmer Rd and the Tower Hill towers (about 4231 m E · 3578 m N).
// It is not mapped as an area in OSM (its lawn, concrete trail, steps and street trees are the sectors'); the landmark
// `tower-hill-plaza` is a drawn polygon (tools/toronto_corridor.py) and this file is the layout the generator
// (tools/landmarks/tower-hill-plaza.mjs), the runtime obstacles, the discovery point and the tests share.
// SOURCE: the owner's Street View capture of the lawn (stone-block retaining wall, big rocks, shrubs, young trees in mulch beds, a
// concrete trail, black heritage lamp posts, benches, a low fence along the back). ESTIMATED: every position, size and count.
import {polygonObstacle} from './world-obstacles.js';

export const PLAZA_ID='tower-hill-plaza';
const round=p=>p.map(v=>Math.round(v*100)/100);
// The low wall of rough grey blocks along St Clair, open where the steps come down to the trail.
export const WALL_RUNS=[[[4158,-3566],[4171,-3568.6]],[[4193,-3569],[4213,-3571.6],[4229,-3574.6]]];
export const BOULDERS=[ // [x, z, size m]
  [4204,-3574.6,1.3],[4206.4,-3575.4,.9],[4202,-3575.2,.7],[4166,-3571,1.1],[4168.5,-3572.2,.8],[4223,-3578,1.2],[4220.6,-3577.4,.7],[4180,-3590,.9],[4178.2,-3591.4,.6]];
export const SHRUBS=[[4208,-3575,1.5],[4210.2,-3576.2,1.2],[4162,-3571,1.2],[4219,-3580,1.1],[4176,-3573.5,1],[4228,-3584,1.2]];
export const SAPLINGS=[[4196,-3576],[4183,-3575.5],[4212,-3579],[4170,-3581],[4226,-3590],[4190,-3596],[4207,-3600]];
export const MULCH=[[4199,-3578,4.6,2],[4186,-3577,3.4,1.6],[4218,-3583,3.6,1.8]]; // [x, z, long axis, short axis]
export const LAMPS=[[4190,-3575],[4204,-3582],[4222,-3580],[4174,-3583],[4198,-3594]];
export const BENCHES=[[4194,-3580.6,.2],[4211,-3585,-.1],[4177,-3585,.2],[4202,-3598,.3]]; // [x, z, yaw]
export const FENCE=[[4176,-3615],[4192,-3617],[4210,-3616],[4228,-3610]]; // the low fence along the back of the lawn
// The discovery point: on the trail by the lawn (reached within 12 m).
export const PLAZA_SPOT={point:[4212,-3580.5],look:[4204,-3596]};
export const plazaArrival=()=>({destination:round(PLAZA_SPOT.point),arrivalRadius:12});
export function plazaAnchors(landmarks){
  if(!landmarks?.some(l=>l.id===PLAZA_ID))return [];
  const [x,z]=PLAZA_SPOT.point,[lx,lz]=PLAZA_SPOT.look;
  return [{id:'tower-hill-plaza:entrance',label:'Tower Hill Plaza · St Clair Ave W at Walmer Rd',landmark:PLAZA_ID,position:round([x,z]),yaw:Math.round(Math.atan2(-(lx-x),-(lz-z))*1000)/1000,content:'pending'}];
}
const ring=(x,z,r)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*r,z+b*r]);
// Solid parts: the boulders, the lamp posts, the wall's blocks and the fence's posts. Benches, shrubs and saplings are walked through.
export function plazaObstacles(){
  const out=[];
  BOULDERS.forEach(([x,z,s],i)=>out.push({...polygonObstacle(`landmark:${PLAZA_ID}:rock:${i}`,ring(x,z,s*.45),{kind:'furniture',landmark:PLAZA_ID}),height:s*.8}));
  LAMPS.forEach(([x,z],i)=>out.push({...polygonObstacle(`landmark:${PLAZA_ID}:lamp:${i}`,ring(x,z,.18),{kind:'furniture',landmark:PLAZA_ID}),height:3.8}));
  WALL_RUNS.forEach((run,r)=>run.slice(1).forEach((b,i)=>{const a=run[i],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz),nx=-dz/n*.3,nz=dx/n*.3;
    out.push({...polygonObstacle(`landmark:${PLAZA_ID}:wall:${r}:${i}`,[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],{kind:'furniture',landmark:PLAZA_ID}),height:.55});}));
  FENCE.slice(1).forEach((b,i)=>{const a=FENCE[i],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz),nx=-dz/n*.08,nz=dx/n*.08;
    out.push({...polygonObstacle(`landmark:${PLAZA_ID}:fence:${i}`,[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],{kind:'furniture',landmark:PLAZA_ID}),height:1.4});});
  return out;
}
