// Spec 0091: Toronto Public Library – Wychwood branch, 1431 Bathurst St (OSM 106976143). From the owner's Street View
// reference: a red-brick Collegiate Gothic front gable with limestone trim, an arched entrance, a tall mullioned window,
// and, set back behind it, a modern wing of dark metal and glass. Shared by the generator (tools/landmarks/wychwood-library.mjs),
// the runtime and the tests. World metres (x east, z south).
import {polygonObstacle} from './world-obstacles.js';

export const LIBRARY_ID='wychwood-library';
const round=p=>p.map(v=>Math.round(v*100)/100);
// The OSM outline splits into two wings: the historic hall (front gable on Bathurst, to the west) and the glass addition (south-east).
export const HALL=[[3828,-3336],[3805,-3330],[3808,-3317],[3815,-3319],[3819,-3320],[3829,-3323],[3831,-3324]];
export const ADDITION=[[3819,-3320],[3820,-3317],[3820,-3314],[3822,-3312],[3826,-3312],[3829,-3314],[3830,-3316],[3830,-3318],[3829,-3323]];
// The front of the hall, from its north corner to its south corner, and the planter that runs south along Bathurst.
export const FRONT=[[3805,-3330],[3808,-3317]];
export const PLANTER=[[3806,-3315],[3814,-3304]];
export const BENCH=[3801.6,-3322.5];
export const LIBRARY_SPOT={point:[3797,-3323.5],look:[3806.5,-3323.5]};
export function libraryAnchors(landmarks){
  if(!landmarks?.some(l=>l.id===LIBRARY_ID))return [];
  const [x,z]=LIBRARY_SPOT.point,[lx,lz]=LIBRARY_SPOT.look;
  return [{id:'wychwood-library:entrance',label:'Wychwood Library · 1431 Bathurst St',landmark:LIBRARY_ID,position:round([x,z]),yaw:Math.round(Math.atan2(-(lx-x),-(lz-z))*1000)/1000,content:'pending'}];
}
// Solid parts outside the footprint: the planter's wall and the monolith sign.
export function libraryObstacles(){
  const [a,b]=PLANTER,dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz),nx=-dz/n*1.1,nz=dx/n*1.1;
  return [{...polygonObstacle(`landmark:${LIBRARY_ID}:planter`,[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],{kind:'furniture',landmark:LIBRARY_ID}),height:.6}];
}
