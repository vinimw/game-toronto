// Spec 0083 (V15): Street Grill Bar, 20 Baldwin St (Baldwin Village, Chinatown), named by the owner.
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

// Revisão 1 (owner's street-level photo, observed only, described in our words): a ONE-storey box of grey
// stucco with a straight parapet; a tall black sign with white lettering at its left end, the name in black
// letters on the parapet to the right; two bays of dark shop glass, each with a glass door, a dark pier between
// them; a low black canopy over the front with lanterns under it; in front, a patio of brick paving behind a
// low fence of horizontal wooden slats, with a menu easel. Heights are ESTIMATED from the photo's proportions.
export const GRILL={ground:3.4,parapet:4.6,canopy:2.75,forecourt:3.6,doorAt:.27,gap:[.43,.58]};

// The Baldwin front: the outline edge facing most nearly south.
export function frontOf(l){
  return edges(l.points).filter(e=>e.length>=5).reduce((best,e)=>
    e.normal[0]*SOUTH[0]+e.normal[1]*SOUTH[1]>best.normal[0]*SOUTH[0]+best.normal[1]*SOUTH[1]?e:best);
}
// A patio fence in front of a shop: runs along the front `deep` m out, with a gap [g0,g1] (fractions of the
// front) for the way in, and returns to the wall at both ends. Segments in world metres.
export function patioFence(front,deep,[g0,g1]){
  const P=(t,o)=>add(add(front.a,front.d,t),front.normal,o),L=front.length;
  return [[P(0,.25),P(0,deep)],[P(0,deep),P(L*g0,deep)],[P(L*g1,deep),P(L,deep)],[P(L,deep),P(L,.25)]];
}
// Thin solid boxes along fence segments (0.16 m thick).
export function fenceObstacles(id,segments,landmark){
  return segments.map(([a,b],i)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/l*.08,(b[0]-a[0])/l*.08];
    return {...polygonObstacle(`${id}:fence:${i}`,[[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]],{kind:'furniture',landmark}),height:.9};});
}
export function grillLayout(l){
  const front=frontOf(l),ring=l.points.slice(0,-1);
  const depth=Math.max(...ring.map(p=>-((p[0]-front.a[0])*front.normal[0]+(p[1]-front.a[1])*front.normal[1])));
  const door=add(front.a,front.d,front.length*GRILL.doorAt);
  const fence=patioFence(front,GRILL.forecourt,GRILL.gap);
  // The menu easel stands inside the patio, beside the way in.
  const easel=add(add(front.a,front.d,front.length*GRILL.gap[1]+.45),front.normal,GRILL.forecourt-.5);
  return {front,depth,door,normal:front.normal,along:front.d,fence,easel};
}
// Stable ids for future interactions (V17 engine, V19 owner content); `content: 'pending'`: nothing invented.
// Safe standing points: the forecourt in front of the door (inside the property line, on open paving) and the
// far sidewalk of Baldwin St, looking at the front (the camera-friendly view).
export function streetGrillAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===STREET_GRILL_ID);if(!l)return [];
  const G=grillLayout(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:STREET_GRILL_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('street-grill-bar:entrance','Street Grill Bar · 20 Baldwin St',add(G.door,G.normal,2.0),G.door);
  // East of the two street trees on the far boulevard, so the follow camera behind her looks past them.
  anchor('street-grill-bar:street-view','Street Grill Bar from across Baldwin St',add(add(G.front.mid,G.along,7),G.normal,15.5),G.front.mid);
  return out;
}
// The discovery point: on the forecourt just outside the door (reached within 7 m, from outside).
export const streetGrillEntrance=l=>l?{point:round(add(grillLayout(l).door,grillLayout(l).normal,1.4))}:null;
// Solid things of the landmark besides its outline: the patio fence and the menu easel.
export function streetGrillObstacles(l){
  const G=grillLayout(l);
  return [...fenceObstacles(`landmark:${STREET_GRILL_ID}`,G.fence,STREET_GRILL_ID),
    {...polygonObstacle(`landmark:${STREET_GRILL_ID}:easel`,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[G.easel[0]+(G.along[0]*a+G.normal[0]*b)*.3,G.easel[1]+(G.along[1]*a+G.normal[1]*b)*.25]),{kind:'furniture',landmark:STREET_GRILL_ID}),height:1}];
}
export {inPoly};
