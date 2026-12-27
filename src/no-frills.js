// Spec 0096: No Frills, 755 Mount Pleasant Rd (OSM outline 110480787, shop node 754637562, main entrance 11961682097), the
// supermarket south of Eglinton Ave E. Shared by the generator (tools/landmarks/no-frills.mjs), the runtime and the tests.
// World metres (x east, z south). Its front is the run of outline edges facing Mount Pleasant Rd (west-north-west); the
// entrance stands where OSM puts the `entrance=main` node.
import {edges} from './the-parker.js';

export const NO_FRILLS_ID='no-frills-mount-pleasant';
const WEST=[-.96,-.27];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]));
const project=(p,e)=>Math.max(0,Math.min(e.length,(p[0]-e.a[0])*e.d[0]+(p[1]-e.a[1])*e.d[1]));
const dist=(p,e)=>{const t=project(p,e);return Math.hypot(p[0]-e.a[0]-e.d[0]*t,p[1]-e.a[1]-e.d[1]*t);};
// Spec 0192: measured against a public street-level photo of the store (May 2026): the grey precast wall is about 4.4 m high, the yellow sign
// panel stands 3.3 to 5.7 m and 11.6 m wide over the middle of the front, the entrance set (sliding doors and side lights) is 3.4 m wide and a shallow
// grey canopy runs over it. The front is the 16.8 m the OSM outline draws as two collinear edges meeting at the `entrance=main` node: the door is dead centre.
export const NF={ground:4.4,parapet:4.9,band:2.4,signBottom:3.3,signTop:5.7,signWidth:11.6,door:3.4,vestibule:1.4,canopy:3.0,canopyDepth:1.2,glass:2.5};
export function noFrillsLayout(l){
  const all=edges(l.points).filter(e=>e.length>=3&&e.normal[0]*WEST[0]+e.normal[1]*WEST[1]>.75);
  const door=l.entrances?.[0]?.point??all.reduce((b,e)=>e.length>b.length?e:b).mid;
  const near=all.reduce((b,e)=>dist(door,e)<dist(door,b)-.01||(Math.abs(dist(door,e)-dist(door,b))<=.01&&e.length>b.length)?e:b);
  // The wall of the door: every edge that continues `near` in a straight line, as one edge.
  const wall=[near],rest=all.filter(e=>e!==near);
  let a=near.a,b=near.b;
  for(let grew=true;grew;){grew=false;
    for(const e of rest.slice()){
      if(Math.abs(e.normal[0]*near.normal[0]+e.normal[1]*near.normal[1])<=.9997)continue;
      if(Math.hypot(e.a[0]-b[0],e.a[1]-b[1])<.05){b=e.b;wall.push(e);rest.splice(rest.indexOf(e),1);grew=true;}
      else if(Math.hypot(e.b[0]-a[0],e.b[1]-a[1])<.05){a=e.a;wall.push(e);rest.splice(rest.indexOf(e),1);grew=true;}}}
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/length,(b[1]-a[1])/length];
  const edge={a,b,d,length,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],normal:near.normal};
  const t=Math.min(edge.length-NF.door/2-.3,Math.max(NF.door/2+.3,project(door,edge)));
  return {front:[edge,...rest],entrance:{edge,t}};
}
export function noFrillsAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===NO_FRILLS_ID);if(!l)return [];
  const {entrance:{edge:e,t}}=noFrillsLayout(l),door=[e.a[0]+e.d[0]*t,e.a[1]+e.d[1]*t];
  const at=(k,s=0)=>[door[0]+e.normal[0]*k+e.d[0]*s,door[1]+e.normal[1]*k+e.d[1]*s];
  const anchor=(id,label,position,look)=>({id,label,landmark:NO_FRILLS_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  return [anchor(`${NO_FRILLS_ID}:entrance`,'No Frills · 755 Mount Pleasant Rd',at(5),door),
    anchor(`${NO_FRILLS_ID}:street-view`,'No Frills from across Mount Pleasant Rd',at(22,-8),door)];
}
