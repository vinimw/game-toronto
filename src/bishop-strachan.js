// Spec 0104: The Bishop Strachan School, 298 Lonsdale Rd, and its forecourt (about 4500 m E · 4180 m N). Shared by the generator
// (tools/landmarks/bishop-strachan.mjs), the runtime obstacles, the discovery point and the tests. World metres (x east, z south).
// SOURCE: OSM outline 43886053 (outer ring of relation 312479), courtyards, north wing parts, drive, lawn, beds, fences, hedges,
// field and courts. ESTIMATED: the gate piers, the steps, the furniture and every height (docs/art/bishop-strachan.md).
import {polygonObstacle} from './world-obstacles.js';
import {dressingLayout,dressingObstacles} from './park-dressing.js';

export const BSS_ID='bishop-strachan';
// The school stands square to its own axes: `u` runs east along the front, `v` out of the front towards Lonsdale Rd, from the
// mapped main entrance (OSM node 10235038286). The mapped outline is parallel to them within .3 m over 50 m.
export const AXIS_U=[.96351,-.26768],AXIS_V=[.26768,.96351];
export function schoolFrame(l){
  const o=l.entrances[0].point;
  return {origin:o,
    at:(u,v)=>[o[0]+u*AXIS_U[0]+v*AXIS_V[0],o[1]+u*AXIS_U[1]+v*AXIS_V[1]],
    to:([x,z])=>[(x-o[0])*AXIS_U[0]+(z-o[1])*AXIS_U[1],(x-o[0])*AXIS_V[0]+(z-o[1])*AXIS_V[1]]};
}
export const COURTYARDS=[43805372,1119099420],NORTH_WING=1119099476,GREEN_ROOF_WING=1119099477;
export const DRIVE=280033097,LAWN=1118986264,FIELD=1118986275,COURTS=[87481961,1118986241,1118986242];
export const IRON_FENCES=new Set([1118986265,1119099432,1119099465,1119099466]);
export const TOWER={u:[-7.9,0],v:[-3,5],height:17.6};
// The stone steps down from the drive to the lawn, on the tower's axis between the two mapped beds: v of the first riser, tread, count.
export const STEPS={u:-3.7,half:6.2,from:13,tread:1,count:6};
// Gate piers either side of the two drive mouths, and the low walls that run from the outer ones to the walks.
export const PIERS=[[-34.4,38.9],[-27.2,38.9],[18.7,38.9],[25.9,38.9]];
export const WING_WALLS=[[[-38.6,38.9],[-35,38.9]],[[26.5,38.9],[30.9,38.9]]];
export const SIGN={u:-3.7,v:36.4,width:6.4,height:1.35};
export const FLAGPOLE=[-3.3,26.5]; // OSM node 10235038259
export const BENCHES=[[-13,23.5,.5],[5.6,23.2,-.5],[-15,31,.9],[8,31,-.9]]; // [u, v, turn]
export const URNS=[[-10.4,12],[3,12],[-9.4,5.6],[1.5,5.6]];
export const LAMPS=[[-18,8.6],[13,8.2],[-29.8,17.6],[22.5,16.4],[-9.2,21.2],[1.8,21.2]];

const box=(u,v,hu,hv)=>[[u-hu,v-hv],[u+hu,v-hv],[u+hu,v+hv],[u-hu,v+hv]];
// The fences, hedges and beds that src/park-dressing.js understands; courts, field and lawns are drawn by the school's own model.
export const schoolDressing=(l,keep=()=>true)=>({...l,refs:[],features:[],
  extras:l.extras.filter(e=>(e.tags.barrier||e.tags.leisure==='garden'||e.tags.leisure==='playground')&&keep(e))});
export function schoolObstacles(l){
  const F=schoolFrame(l),out=[],id=`landmark:${BSS_ID}`;
  const add=(name,ring,height)=>out.push({...polygonObstacle(`${id}:${name}`,ring.map(([u,v])=>F.at(u,v)),{kind:'furniture',landmark:l.id}),height});
  for(const wing of [NORTH_WING,GREEN_ROOF_WING]){const e=l.extras.find(e=>e.osmId===wing);
    if(e)out.push(polygonObstacle(`${id}:${wing}`,e.points.slice(0,-1),{kind:'building',osmId:wing,landmark:l.id}));}
  out.push(...dressingObstacles(l,dressingLayout(schoolDressing(l))));
  PIERS.forEach(([u,v],i)=>add('pier:'+i,box(u,v,.6,.6),3.2));
  WING_WALLS.forEach(([a,b],i)=>add('wall:'+i,box((a[0]+b[0])/2,a[1],(b[0]-a[0])/2,.25),1.3));
  add('sign',box(SIGN.u,SIGN.v,SIGN.width/2,.3),SIGN.height);
  add('flagpole',box(...FLAGPOLE,.18,.18),9);
  URNS.forEach(([u,v],i)=>add('urn:'+i,box(u,v,.45,.45),1));
  LAMPS.forEach(([u,v],i)=>add('lamp:'+i,box(u,v,.15,.15),4));
  return out;
}
// Safe standing points, clear of every obstacle (tests/bishop-strachan.test.js).
export const SCHOOL_SPOTS={
  'bishop-strachan:entrance':{label:'The Bishop Strachan School · 298 Lonsdale Rd',uv:[-31.5,27.5],look:[-10,3]}, // inside the west gate, the whole front in view
  'bishop-strachan:forecourt':{label:'The Bishop Strachan School · forecourt steps',uv:[-6.4,20.2],look:[-4,4]},
  'bishop-strachan:lonsdale':{label:'The Bishop Strachan School from Lonsdale Rd',uv:[-29.5,43],look:[-4,0]},
  'bishop-strachan:field':{label:'The Bishop Strachan School · playing field',uv:[2,-206],look:[-10,-164]},
};
export function schoolAnchors(landmarks){
  const l=landmarks?.find(l=>l.id===BSS_ID);if(!l)return [];
  const F=schoolFrame(l),r=v=>Math.round(v*100)/100;
  return Object.entries(SCHOOL_SPOTS).map(([id,s])=>{const p=F.at(...s.uv),q=F.at(...s.look);
    return {id,label:s.label,landmark:BSS_ID,position:p.map(r),yaw:Math.round(Math.atan2(-(q[0]-p[0]),-(q[1]-p[1]))*1000)/1000,content:'pending'};});
}
export function schoolArrival(landmarks){
  const a=schoolAnchors(landmarks).find(a=>a.id==='bishop-strachan:forecourt');
  return a?{destination:a.position,entrance:a.position,arrivalRadius:12}:null;
}
