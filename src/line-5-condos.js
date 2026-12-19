// Spec 0079 (V13): Line 5 Condos, 117 and 127 Broadway Ave (the owner's "122 Broadway Ave").
// Shared by the landmark generator (tools/landmarks/line-5-condos.mjs) and the runtime, so the model,
// its anchors and the discovery point come from the same numbers. World metres (x east, z south), from
// the landmark record in toronto-landmarks.json: the 117 Broadway tower (outline, OSM 1475933552) and the
// 127 Broadway tower (extra, OSM 1475933553).
import {edges} from './the-parker.js';

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
const NORTH=[-.28,-.96]; // Broadway Ave runs ENE here: the towers' fronts face north-north-west

// ESTIMATED / SOURCED: heights from UrbanToronto (north tower 113.99 m, south tower 106.07 m); the OSM ways carry no height.
export const TOWERS=[
  {id:'117',osmId:1475933552,address:'117 Broadway Ave',height:113.99},
  {id:'127',osmId:1475933553,address:'127 Broadway Ave',height:106.07},
];
export const GROUND_FLOOR=5.2;  // curtain wall and brick piers, then the first balcony floor
export const STOREY=2.95;

export function towersOf(l){
  return TOWERS.map(t=>{
    const points=t.osmId===l.osmId?l.points:l.extras?.find(e=>e.osmId===t.osmId)?.points;
    return points?{...t,ring:open(points)}:null;
  }).filter(Boolean);
}
// The Broadway front of a tower: its longest edge facing most nearly north.
export function frontOf(tower){
  return edges(tower.ring).filter(e=>e.length>=15).reduce((best,e)=>
    e.normal[0]*NORTH[0]+e.normal[1]*NORTH[1]>best.normal[0]*NORTH[0]+best.normal[1]*NORTH[1]?e:best);
}
// The east face of a tower (the 127 Broadway tower's north face is shared with 117's wall: its open side is east).
export function eastOf(tower){
  return edges(tower.ring).filter(e=>e.length>=15).reduce((best,e)=>e.normal[0]>best.normal[0]?e:best);
}
// The lobby of 117 Broadway: on the front, 40 % of the way from its east end, with the granite drive court
// (a 20 x 4.5 m paved strip) in front of it. Returns the door, the strip's four corners and the front's frame.
export function entranceLayout(l){
  const t=towersOf(l)[0],front=frontOf(t);
  const east=front.a[0]>front.b[0]?front.a:front.b,toWest=front.a[0]>front.b[0]?front.d:[-front.d[0],-front.d[1]];
  const door=add(east,toWest,front.length*.4),n=front.normal;
  const court=[add(door,toWest,-10),add(door,toWest,10)].flatMap(p=>[p]).reduce((acc,p,i)=>i?[...acc,add(p,n,4.5),add(add(door,toWest,-10),n,4.5)]:[p],[]);
  return {door,normal:n,along:toWest,court:[add(door,toWest,-10),add(door,toWest,10),add(add(door,toWest,10),n,4.5),add(add(door,toWest,-10),n,4.5)],front};
}
// Stable ids for future memory interactions. `content: 'pending'`: nothing is invented; the owner's memories go here
// later. Safe standing points on the street side, facing their subject; `line-5-condos:entrance` is also the spawn point.
export function line5Anchors(landmarks){
  const l=landmarks?.find(x=>x.id==='line-5-condos');if(!l)return [];
  const E=entranceLayout(l),tower=towersOf(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:'line-5-condos',position:position.map(v=>Math.round(v*100)/100),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('line-5-condos:entrance','Line 5 Condos · 117 Broadway Ave entrance',add(E.door,E.normal,3.6),E.door);
  const mid=frontOf(tower[0]).mid;
  anchor('line-5-condos:broadway-view','Line 5 Condos from across Broadway Ave',add(mid,E.normal,21),mid);
  if(tower[1]){const f=eastOf(tower[1]);anchor('line-5-condos:127-east','Line 5 Condos · 127 Broadway Ave, east side',add(f.mid,f.normal,3.4),f.mid);}
  return out;
}
// The discovery point: just outside the lobby (a landmark arrival is reached within 7 m, from outside).
export const line5Entrance=l=>l?{point:add(entranceLayout(l).door,entranceLayout(l).normal,1.2).map(v=>Math.round(v*100)/100)}:null;
