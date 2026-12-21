// Spec 0085 (revisão 2): Loblaws, 396 St Clair Ave W, built over St Clair West Station (OSM 20344182). Shared by the
// generator (tools/landmarks/loblaws.mjs), the runtime and the tests. World metres (x east, z south). Its St Clair front
// is the run of outline edges facing south-south-east; on it stand the store's entrance (the Loblaws node 12566554506),
// the station's north entrance (node 209248121) and the bus driveway through the building (OSM 249217447).
import {edges} from './the-parker.js';

export const LOBLAWS_ID='loblaws-st-clair';
const SOUTH=[.27,.96];
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]));
const project=(p,e)=>Math.max(0,Math.min(e.length,(p[0]-e.a[0])*e.d[0]+(p[1]-e.a[1])*e.d[1]));
const dist=(p,e)=>{const t=project(p,e);return Math.hypot(p[0]-e.a[0]-e.d[0]*t,p[1]-e.a[1]-e.d[1]*t);};
// ESTIMATED: the heights (ground level 4.6 m, glass band to 11.4 m, parapet 12.6 m, the entrance bay 15 m), the bays.
export const LOB={ground:4.6,glassTop:11.4,parapet:12.6,bay:15,bayWidth:13,canopy:3.7,canopyDepth:2.6,passage:7.5};
export function loblawsLayout(l){
  const front=edges(l.points).filter(e=>e.length>=5&&e.normal[0]*SOUTH[0]+e.normal[1]*SOUTH[1]>.8);
  const on=p=>{const e=front.reduce((b,e)=>dist(p,e)<dist(p,b)?e:b);return {edge:e,t:project(p,e)};};
  const feature=name=>l.features?.find(f=>f.tags?.name?.startsWith(name))?.point;
  const store=on(feature('Loblaws')??front[0].mid),station=on(feature('St. Clair Av West')??front.at(-1).a);
  const ref=l.refs?.find(r=>r.osmId===249217447),passage=ref?on(ref.points.reduce((b,p)=>dist(p,on(p).edge)<dist(b,on(b).edge)?p:b)):null;
  return {front,store,station,passage};
}
export function loblawsAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===LOBLAWS_ID);if(!l)return [];
  const L=loblawsLayout(l),e=L.store.edge,door=add(e.a,e.d,L.store.t),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:LOBLAWS_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('loblaws-st-clair:entrance','Loblaws · 396 St Clair Ave W',add(door,e.normal,5),door);
  anchor('loblaws-st-clair:street-view','Loblaws and St Clair West Station from St Clair Ave W',add(add(door,e.normal,38),e.d,18),add(door,e.d,26));
  return out;
}
