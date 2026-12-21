// Spec 0085 (V15.02): 6 Parkwood Ave to Casa Loma (1 Austin Terrace) on foot.
// Shared by the landmark generator (tools/landmarks/casa-loma.mjs), the runtime and the tests, so the castle's
// parts, its entrance, its anchors, the walking routes and the discovery point come from the same numbers. World
// metres (x east, z south), from the landmark record in toronto-landmarks.json: the OSM outline 198471666
// (`building:material=stone`, `roof:colour=#b22222`) and its ~100 building:part ways (heights, min heights,
// pyramidal and skillion roofs, the porte-cochère columns). Exterior only: no rooms, tours, tickets or memories.
import {edges} from './the-parker.js';

export const CASA_LOMA_ID='casa-loma';
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const centre=r=>{const o=open(r);return o.reduce((a,q)=>[a[0]+q[0]/o.length,a[1]+q[1]/o.length],[0,0]);};
export const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// The district (west, north, east, south): St Clair Ave W at Spadina Rd down the escarpment to Davenport Rd, Walmer
// Rd to the Baldwin Steps. Same box as CASA_LOMA_BOX in tools/toronto_corridor.py (its sectors carry `casaLoma`).
export const CASA_LOMA_BOUNDS=[4250,-3620,4700,-2690];

// The verified public junctions of the three routes (OSM nodes of the street centrelines, spec 0085). Each anchor
// stands on the corner's sidewalk (see CASA_LOMA_CORNERS), never in the carriageway.
// Route A (direct, ~0.9 km): Parkwood Ave → St Clair Ave W west → Spadina Rd south → Austin Terrace.
// Route B (residential, ~1.1 km): St Clair Ave W → Spadina Rd → Russell Hill Dr west → Walmer Rd south → Austin Terrace.
// Route C (scenic, from Austin Terrace): Walmer Rd down the escarpment → Davenport Rd east → up the Baldwin Steps
//   (110 steps, 1913) → Spadina Rd at Austin Terrace. A loop round the castle's hill; the steps have a street way round.
export const CASA_LOMA_ROUTES={
  A:{label:'Route A · St Clair Ave W and Spadina Rd',via:['Parkwood Avenue','St. Clair Avenue West','Spadina Road','Austin Terrace'],
    points:[[4482,-3645],[4338,-3594],[4401,-3394],[4432,-3291],[4463,-3185],[4526,-2950],[4490,-2930]]},
  B:{label:'Route B · Russell Hill Dr and Walmer Rd',via:['Parkwood Avenue','St. Clair Avenue West','Spadina Road','Russell Hill Drive','Walmer Road','Austin Terrace'],
    points:[[4482,-3645],[4338,-3594],[4401,-3394],[4437,-3276],[4305,-3265],[4295,-3294],[4385,-2991],[4410,-2907],[4460,-2915]]},
  C:{label:'Route C · Walmer Rd, Davenport Rd and the Baldwin Steps',via:['Austin Terrace','Walmer Road','Davenport Road','Baldwin Steps','Spadina Road'],
    points:[[4410,-2907],[4369,-2889],[4400,-2728],[4583,-2792],[4574,-2805],[4567,-2843],[4530,-2943],[4526,-2950]]},
};
// Corners where she can change route: a vertex of the corner's mapped sidewalk (or of the steps' path), clear of
// buildings and kerbs, looking at the junction.
export const CASA_LOMA_CORNERS={
  'st-clair-spadina':{label:'St Clair Ave W & Spadina Rd',point:[4340.37,-3609.28],look:[4338,-3594]},
  'spadina-russell-hill':{label:'Spadina Rd & Russell Hill Dr',point:[4431.91,-3268.43],look:[4437,-3276]},
  'walmer-russell-hill':{label:'Walmer Rd & Russell Hill Dr',point:[4312.26,-3270.92],look:[4305,-3265]},
  'walmer-castle-view':{label:'Walmer Rd & Castle View Ave',point:[4381.55,-2985.06],look:[4385,-2991]},
  'spadina-austin':{label:'Spadina Rd & Austin Terrace',point:[4523.06,-2953.07],look:[4526,-2950]},
  'walmer-davenport':{label:'Walmer Rd & Davenport Rd',point:[4393.9,-2714.72],look:[4400,-2728]},
  'baldwin-steps':{label:'Baldwin Steps · Spadina Rd & Davenport Rd',point:[4576.59,-2794.68],look:[4567,-2843]},
};

// The castle's massing: OSM building:part ways with heights (metres above its lowest ground). A part whose height is
// 0.5 m or less is a terrace; `column` parts are the porte-cochère and loggia columns.
export function castleParts(l){
  return (l?.parts??[]).filter(p=>p.height>0).map(p=>({osmId:p.osmId,kind:p.part==='column'?'column':p.height<=.6?'terrace':'block',
    base:p.minHeight??0,top:p.height,roof:p.roof??null,roofHeight:p.roofHeight??null,ring:open(p.points),centre:centre(p.points)}));
}
// The main entrance: the porte-cochère on the north front, over the forecourt off Austin Terrace. Its three columns
// (column parts 3 m tall) stand on the outline's north edge; the door is behind them.
export function entranceLayout(l){
  const cols=castleParts(l).filter(p=>p.kind==='column'),mid=centre(l.points);
  const north=cols.filter(p=>p.centre[1]<mid[1]-15);
  const c=north.length?north.reduce((a,p)=>[a[0]+p.centre[0]/north.length,a[1]+p.centre[1]/north.length],[0,0]):mid;
  const front=edges(l.points).filter(e=>e.length>=2).reduce((b,e)=>Math.hypot(e.mid[0]-c[0],e.mid[1]-c[1])+(e.normal[1]>-.5?50:0)<Math.hypot(b.mid[0]-c[0],b.mid[1]-c[1])+(b.normal[1]>-.5?50:0)?e:b);
  return {porch:c,normal:front.normal,along:front.d,front};
}
// Stable ids for future interactions (V17 engine; owner content); `content: 'pending'`: nothing invented. Safe standing
// points: the forecourt in front of the porte-cochère, the forecourt fountain's lawn edge (the north front), Austin
// Terrace at Walmer Rd (the west towers), the top of the Baldwin Steps (the east side), and the route corners.
export function casaLomaAnchors(landmarks){
  const l=landmarks?.find(x=>x.id===CASA_LOMA_ID);if(!l)return [];
  const E=entranceLayout(l),mid=centre(l.points),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:CASA_LOMA_ID,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('casa-loma:entrance','Casa Loma · porte-cochère, 1 Austin Terrace',add(E.porch,E.normal,6),E.porch);
  anchor('casa-loma:front-view','Casa Loma from Austin Terrace',[4472.56,-2923.13],[mid[0],mid[1]]);
  anchor('casa-loma:west-view','Casa Loma from Walmer Rd',[4400,-2898.88],[mid[0],mid[1]]);
  anchor('casa-loma:east-view','Casa Loma from the top of the Baldwin Steps',[4566.73,-2842.97],[mid[0],mid[1]]);
  for(const [id,c] of Object.entries(CASA_LOMA_CORNERS))anchor(`casa-loma:${id}`,c.label,c.point,c.look);
  return out;
}
// The discovery point: in front of the porte-cochère, from outside (a landmark arrival is reached within 7 m).
export const casaLomaEntrance=l=>l?{point:round(add(entranceLayout(l).porch,entranceLayout(l).normal,4))}:null;

// Spec 0085 (revisão 2, owner): a black vintage touring car parked at the porte-cochère, on the forecourt's paved aisle
// (OSM 'service=parking_aisle', its east-west run from 4480 to 4488 E at 2910 N), its bonnet towards the castle door. The
// castle shows its period cars to visitors; which car, and that it stands here, is ESTIMATED. 4.9 × 1.85 m. World metres;
// `ring` is its solid footprint.
export const CAR_SIZE={length:4.9,width:1.85};
const CAR_AT=[4485.2,-2909.7],CAR_DIR=[-1,0];
export function casaLomaCar(l){
  if(!l)return null;
  const along=CAR_DIR,normal=[along[1],-along[0]],point=CAR_AT,h=[CAR_SIZE.length/2,CAR_SIZE.width/2];
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>round([point[0]+along[0]*a*h[0]+normal[0]*b*h[1],point[1]+along[1]*a*h[0]+normal[1]*b*h[1]]));
  return {point,along,normal,ring};
}
