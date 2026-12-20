// Spec 0082 (revisão 1): 23 Baldwin St, across the street from Street Grill Bar. OSM maps two points inside its
// Bing outline (109200491): node 11800668431 `name=Japanese Yakitori Izakaya`, `addr:housenumber=23`, and node
// 5755339813 `name=Light café`; the owner's street-level photo shows both names on the front. The landmark carries
// the OSM name of no. 23. Shared by the generator (tools/landmarks/baldwin-23.mjs) and the runtime. Exterior only:
// no interior, no menu, no memory.
import {edges} from './eglinton-west.js';
import {patioFence,fenceObstacles} from './street-grill-bar.js';

export const IZAKAYA_ID='japanese-yakitori-izakaya';
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
// The odd numbers of Baldwin St face north onto it.
export const NORTH=[-.29,-.957];
// From the owner's photo (observed, described in our words): two storeys with a dark front; a screen of white
// square panels across the top; a round window; a black rounded (barrel) awning over the entrance at the left;
// a glazed ground floor; a deck of dark slats with plants in front; the number 23. Heights ESTIMATED.
export const IZAKAYA={ground:3.5,top:7.2,deck:3.0,doorAt:.2,gap:[.08,.32]};

export function frontOf(l){
  return edges(l.points).filter(e=>e.length>=5).reduce((best,e)=>
    e.normal[0]*NORTH[0]+e.normal[1]*NORTH[1]>best.normal[0]*NORTH[0]+best.normal[1]*NORTH[1]?e:best);
}
export function izakayaLayout(l){
  const front=frontOf(l),door=add(front.a,front.d,front.length*IZAKAYA.doorAt);
  // The deck's edge: planter boxes along it, open in front of the door.
  const fence=patioFence(front,IZAKAYA.deck,IZAKAYA.gap);
  return {front,door,normal:front.normal,along:front.d,fence};
}
export function izakayaAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===IZAKAYA_ID);if(!l)return [];
  const Z=izakayaLayout(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:IZAKAYA_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor(`${IZAKAYA_ID}:entrance`,'Japanese Yakitori Izakaya · 23 Baldwin St',add(Z.door,Z.normal,1.9),Z.door);
  anchor(`${IZAKAYA_ID}:street-view`,'23 Baldwin St from across the street',add(add(Z.front.mid,Z.normal,10),Z.front.d,-6),Z.front.mid);
  return out;
}
export const izakayaEntrance=l=>l?{point:round(add(izakayaLayout(l).door,izakayaLayout(l).normal,1.2))}:null;
export const izakayaObstacles=l=>fenceObstacles(`landmark:${IZAKAYA_ID}`,izakayaLayout(l).fence,IZAKAYA_ID);
