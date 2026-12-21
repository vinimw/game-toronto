// Spec 0085 (revisão 1): Spadina House (Spadina Museum), 285 Spadina Rd, east of Casa Loma across Spadina Rd. Exterior only:
// no rooms, tours, tickets or memories. Shared by the generator (tools/landmarks/spadina-house.mjs), the runtime and the
// tests. World metres (x east, z south), from the OSM outline 22480718 (`building:levels=2`, `roof:levels=1`).
import {edges} from './the-parker.js';

export const SPADINA_HOUSE_ID='spadina-house';
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]));
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const centre=r=>{const o=open(r);return o.reduce((a,q)=>[a[0]+q[0]/o.length,a[1]+q[1]/o.length],[0,0]);};
// Among the edges facing `dir` (within ~25°), the longest.
const facing=(points,dir,min)=>{const score=e=>(e.normal[0]*dir[0]+e.normal[1]*dir[1]>.9?100:0)+e.length;
  return edges(points).filter(e=>e.length>=min).reduce((b,e)=>score(e)>score(b)?e:b);};
// The front door faces the forecourt at the end of the driveway from Spadina Rd (west); the verandah runs along the
// garden front (east, over the lawn). Both are the outline's longest edge facing that way.
export function spadinaLayout(l){
  return {centre:centre(l.points),front:facing(l.points,[-1,0],6),garden:facing(l.points,[1,0],8)};
}
export function spadinaAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===SPADINA_HOUSE_ID);if(!l)return [];
  const L=spadinaLayout(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:SPADINA_HOUSE_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('spadina-house:front','Spadina Museum · front door, 285 Spadina Rd',add(L.front.mid,L.front.normal,7),L.front.mid);
  anchor('spadina-house:garden','Spadina Museum · garden front',add(L.garden.mid,L.garden.normal,14),L.garden.mid);
  return out;
}
// The discovery point: in front of the door, from outside.
export const spadinaEntrance=l=>l?{point:round(add(spadinaLayout(l).front.mid,spadinaLayout(l).front.normal,5))}:null;
// The verandah along the garden front (2.6 m deep, ESTIMATED) blocks like the house: its deck stands 0.6 m up.
export const VERANDAH_DEPTH=2.6;
export function verandahRing(l){
  const g=spadinaLayout(l).garden;
  return [g.a,g.b,add(g.b,g.normal,VERANDAH_DEPTH),add(g.a,g.normal,VERANDAH_DEPTH)].map(round);
}
