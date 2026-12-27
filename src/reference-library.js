// Spec 0208: the Toronto Reference Library, 789 Yonge St (OSM 28156063, `building=yes`, `amenity=library`, five levels). Shared by the generator
// (tools/landmarks/reference-library.mjs), the runtime and the tests, so the model, its obstacles and the spawn links come from the same numbers.
// World metres (x east, z south). The library's front is the long west wall on Yonge St; the Coffee Balzac's Roasters and TCAF Shop nodes of OSM
// stand on it, in the south half, which is where the glass entrance pavilion is drawn.
import {edges} from './the-parker.js';

export const REFERENCE_LIBRARY_ID='toronto-reference-library';
const WEST=[-.96,.28];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]));
const along=(p,e)=>(p[0]-e.a[0])*e.d[0]+(p[1]-e.a[1])*e.d[1];
const out=(p,e)=>(p[0]-e.a[0])*e.normal[0]+(p[1]-e.a[1])*e.normal[1];

// What the pavilion on Yonge is made of, measured along the front from its north end (t) and out from the wall.
// The recess is where the entrance is set back: 16.8 m wide, 3.6 m deep, under the floors above; the shops' glass is at its back.
export const RL={recess:{depth:3.6,height:4.7,lower:3.5},doorWidth:3.2,half:8.4,tcaf:[-8.2,-1.8],cafe:[1.8,8.2],height:{ring:10,mid:15,tall:30}};

export function referenceLibraryLayout(l){
  const front=edges(l.points).filter(e=>e.length>20&&e.normal[0]*WEST[0]+e.normal[1]*WEST[1]>.9).reduce((b,e)=>e.length>b.length?e:b);
  const shops=(l.features??[]).filter(f=>f.tags?.name).map(f=>({name:f.tags.name,t:along(f.point,front)}));
  const t=shops.length?shops.reduce((s,f)=>s+f.t,0)/shops.length:front.length*.74; // the door sits between the two shops
  return {front,entrance:{t:Math.min(front.length-9,Math.max(9,t))},shops};
}
export const frontPoint=({front:e},t,k=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*k,e.a[1]+e.d[1]*t+e.normal[1]*k];

// Where memory 25 waits: on the pavement of Yonge St, in front of the library's entrance pavilion.
export function referenceLibraryMemorySpot(landmarks){
  const l=landmarks?.find(x=>x.id===REFERENCE_LIBRARY_ID);if(!l)return null;
  const layout=referenceLibraryLayout(l);
  return round(frontPoint(layout,layout.entrance.t,2.6));
}
export function referenceLibraryAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===REFERENCE_LIBRARY_ID);if(!l)return [];
  const layout=referenceLibraryLayout(l),{front,entrance}=layout,door=frontPoint(layout,entrance.t);
  const anchor=(id,label,position,look)=>({id,label,landmark:REFERENCE_LIBRARY_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  const k=2.6;
  return [anchor(`${REFERENCE_LIBRARY_ID}:entrance`,'Toronto Reference Library · 789 Yonge St',frontPoint(layout,entrance.t,k+3),door),
    // The owner's Street View stands on Yonge St opposite the library's south half and looks east (79°) at the front.
    anchor(`${REFERENCE_LIBRARY_ID}:street-view`,'Toronto Reference Library from across Yonge St',frontPoint(layout,entrance.t-6,k+26),frontPoint(layout,entrance.t+4,6)),
    anchor(`${REFERENCE_LIBRARY_ID}:north`,'Toronto Reference Library, north end of the front',frontPoint(layout,10,k+14),frontPoint(layout,front.length*.45,6))];
}
// The entrance is a recess cut into the building (the outline is already solid), so nothing else stands on the pavement.
export const referenceLibraryObstacles=()=>[];
