// Spec 0082 (V15): Street Grill Bar, 20 Baldwin St (Baldwin Village, Chinatown), named by the owner.
// Shared by the landmark generator (tools/landmarks/street-grill-bar.mjs) and the runtime, so the model, its
// anchors, its forecourt planters and its discovery point come from the same numbers. World metres (x east,
// z south), from the landmark record in toronto-landmarks.json: the Bing-traced outline OSM 122168593 that
// holds the OSM node 11800708015 (name "Street Grill Bar", 20 Baldwin Street) and the City address point no. 20.
// Exterior only: no interior, no menu, no memory. The door position and the facade are ESTIMATED until the owner
// sends a preferred reference (see the spec).
import {edges,inPoly} from './eglinton-west.js';
import {polygonObstacle} from './world-obstacles.js';

export const STREET_GRILL_ID='street-grill-bar';
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
// Baldwin St runs east-north-east here (about 16° off the x axis): the even numbers face south onto it.
export const SOUTH=[.29,.957];

// ESTIMATED proportions (no measured drawing): a two-storey brick house-form of the Baldwin row with a front
// gable, the ground floor opened as a restaurant front; eaves at the City 3D Massing's mean height (6.4 m).
export const GRILL={ground:3.7,eaves:6.4,ridge:9.4,forecourt:3.6,doorAt:.3};

// The Baldwin front: the outline edge facing most nearly south.
export function frontOf(l){
  return edges(l.points).filter(e=>e.length>=5).reduce((best,e)=>
    e.normal[0]*SOUTH[0]+e.normal[1]*SOUTH[1]>best.normal[0]*SOUTH[0]+best.normal[1]*SOUTH[1]?e:best);
}
export function grillLayout(l){
  const front=frontOf(l),ring=l.points.slice(0,-1);
  const depth=Math.max(...ring.map(p=>-((p[0]-front.a[0])*front.normal[0]+(p[1]-front.a[1])*front.normal[1])));
  const door=add(front.a,front.d,front.length*GRILL.doorAt);
  // Two planters at the front corners of the forecourt, by the walk-in gap; solid.
  const planters=[.12,.88].map(t=>add(add(front.a,front.d,front.length*t),front.normal,GRILL.forecourt-.45));
  return {front,depth,door,normal:front.normal,along:front.d,planters};
}
// Stable ids for future interactions (V17 engine, V19 owner content); `content: 'pending'`: nothing invented.
// Safe standing points: the forecourt in front of the door (inside the property line, on open paving) and the
// far sidewalk of Baldwin St, looking at the front (the camera-friendly view).
export function streetGrillAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===STREET_GRILL_ID);if(!l)return [];
  const G=grillLayout(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:STREET_GRILL_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('street-grill-bar:entrance','Street Grill Bar · 20 Baldwin St',add(G.door,G.normal,2.4),G.door);
  // East of the two street trees on the far boulevard, so the follow camera behind her looks past them.
  anchor('street-grill-bar:street-view','Street Grill Bar from across Baldwin St',add(add(G.front.mid,G.along,7),G.normal,15.5),G.front.mid);
  return out;
}
// The discovery point: on the forecourt just outside the door (reached within 7 m, from outside).
export const streetGrillEntrance=l=>l?{point:round(add(grillLayout(l).door,grillLayout(l).normal,1.4))}:null;
// Solid things of the landmark besides its outline: the two planters (0.9 m squares, turned with the front).
export function streetGrillObstacles(l){
  const G=grillLayout(l),u=G.along,v=G.normal;
  return G.planters.map((c,i)=>{const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[c[0]+(u[0]*a+v[0]*b)*.45,c[1]+(u[1]*a+v[1]*b)*.45]);
    return {...polygonObstacle(`landmark:${STREET_GRILL_ID}:planter:${i}`,points,{kind:'furniture',landmark:STREET_GRILL_ID}),height:.8};});
}
export {inPoly};
