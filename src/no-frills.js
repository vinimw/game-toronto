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
// ESTIMATED: the heights (sales floor 5.2 m, parapet 7.4 m), the sign band, the entrance width and the canopy.
export const NF={ground:5.2,parapet:7.4,band:1.9,door:5,vestibule:2.4,canopy:3.4,canopyDepth:2.4};
export function noFrillsLayout(l){
  const front=edges(l.points).filter(e=>e.length>=3&&e.normal[0]*WEST[0]+e.normal[1]*WEST[1]>.75);
  const door=l.entrances?.[0]?.point??front.reduce((b,e)=>e.length>b.length?e:b).mid;
  const edge=front.reduce((b,e)=>dist(door,e)<dist(door,b)-.01||(Math.abs(dist(door,e)-dist(door,b))<=.01&&e.length>b.length)?e:b);
  const t=Math.min(edge.length-NF.door/2-.3,Math.max(NF.door/2+.3,project(door,edge)));
  return {front,entrance:{edge,t}};
}
export function noFrillsAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===NO_FRILLS_ID);if(!l)return [];
  const {entrance:{edge:e,t}}=noFrillsLayout(l),door=[e.a[0]+e.d[0]*t,e.a[1]+e.d[1]*t];
  const at=(k,s=0)=>[door[0]+e.normal[0]*k+e.d[0]*s,door[1]+e.normal[1]*k+e.d[1]*s];
  const anchor=(id,label,position,look)=>({id,label,landmark:NO_FRILLS_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  return [anchor(`${NO_FRILLS_ID}:entrance`,'No Frills · 755 Mount Pleasant Rd',at(5),door),
    anchor(`${NO_FRILLS_ID}:street-view`,'No Frills from across Mount Pleasant Rd',at(22,-8),door)];
}
