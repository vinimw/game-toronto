// Spec 0081 (V14): 6 Parkwood Ave and its district.
// Shared by the landmark generator (tools/landmarks/parkwood-6.mjs) and the runtime, so the model, its anchors,
// the discovery point and the future home-entry contract come from the same numbers. World metres (x east,
// z south), from the landmark record in toronto-landmarks.json (outline OSM 106100836, its building:part
// ways and the neighbouring houses as `refs`). Exterior only: nothing here describes a unit or an interior.
import {edges} from './the-parker.js';

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
const EAST=[.96,-.28]; // Parkwood Ave runs NNE-SSW along the east side of the building: its front faces east

export const PARKWOOD_ID='parkwood-6';
export const STOREY=3; // ESTIMATED: OSM carries building:levels only
export const BAY=3.2;  // ESTIMATED window bay

// The district's bounds (world metres, west/north/east/south): St Clair Ave W to the south, the Parkwood Ave
// houses to the north (no. 17 and the park-side lanes), Shorncliffe Ave to the west and the Parkwood east side.
// Inside the Midtown boxes of spec 0077; nothing outside it is expanded by this version.
export const PARKWOOD_BOUNDS=[4380,-3790,4560,-3600];

const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// The building's massing: the tiling building:part ways, with storeys. The part 1018887362 (8 storeys) is the
// band around the 9-storey core; the low part 1018887360 (1 storey) is the street-level bay.
export function massing(l){
  return (l.parts??[]).filter(p=>p.levels).map(p=>({osmId:p.osmId,levels:p.levels,height:p.levels*STOREY,ring:open(p.points)}));
}
// Height of the building at a point (0 outside any part).
export const heightAt=(l,p)=>Math.max(0,...massing(l).filter(m=>inRing(p,m.ring)).map(m=>m.height));

// The Parkwood front: the longest outline edge facing most nearly east.
export function frontOf(l){
  return edges(l.points).filter(e=>e.length>=12).reduce((best,e)=>
    e.normal[0]*EAST[0]+e.normal[1]*EAST[1]>best.normal[0]*EAST[0]+best.normal[1]*EAST[1]?e:best);
}
// The entrance: on the Parkwood front, 45 % of the way along. ESTIMATED: no owner reference for the exact
// facade was received, so the door position and size are an interpretation (see the spec).
export function entranceLayout(l){
  const f=frontOf(l),door=add(f.a,f.d,f.length*.45);
  return {door,normal:f.normal,along:f.d,front:f};
}
// Stable ids for future memory interactions; `content: 'pending'` (nothing invented). Safe standing points on
// the street side, facing their subject; `parkwood-6:entrance` is also the exterior arrival of the home entry.
export function parkwoodAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===PARKWOOD_ID);if(!l)return [];
  const E=entranceLayout(l),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:PARKWOOD_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('parkwood-6:entrance','6 Parkwood Ave · front entrance',add(E.door,E.normal,2.2),E.door);
  anchor('parkwood-6:street-view','6 Parkwood Ave from across Parkwood Ave',add(E.front.mid,E.normal,15),E.front.mid);
  const south=edges(l.points).filter(e=>e.length>=12).reduce((b,e)=>e.normal[1]>b.normal[1]?e:b);
  anchor('parkwood-6:st-clair-side',"6 Parkwood Ave from St Clair Ave W's side",add(south.mid,south.normal,5),south.mid);
  return out;
}
// The discovery point: just outside the front door (a landmark arrival is reached within 7 m, from outside).
export const parkwoodEntrance=l=>l?{point:round(add(entranceLayout(l).door,entranceLayout(l).normal,1.4))}:null;

// The home-entry contract (spec 0081): everything a future interior scene needs from the exterior, and nothing
// more. The entry is registered but LOCKED: `enabled` stays false until the owner approves the interior (V20).
// Nothing reads `interiorScene` yet, and the initial spawn of the game is not changed by this version.
export const HOME_ENTRY_ID='parkwood-6:home-entry';
export function homeEntry(landmarks){
  const l=landmarks?.find(x=>x.id===PARKWOOD_ID);if(!l)return null;
  const E=entranceLayout(l),arrival=add(E.door,E.normal,2.2),exit=add(E.door,E.normal,2.8);
  return {
    id:HOME_ENTRY_ID,landmark:PARKWOOD_ID,
    enabled:false,                 // no fake transition: nothing opens, nothing loads
    blockedBy:'interior-v20',      // the interior is not built or approved yet
    trigger:{point:round(E.door),radius:1.6,from:'outside'},
    exteriorArrival:{position:round(arrival),yaw:Math.round(yawTo(arrival,E.door)*1000)/1000},   // walking up to the door
    exteriorExit:{position:round(exit),yaw:Math.round(yawTo(exit,add(exit,E.normal,10))*1000)/1000}, // coming back out, facing the street
    interiorScene:null,            // a future scene id, set by V20
    saveKey:'homeEntry',           // reserved in the versioned save; nothing is written yet
  };
}
