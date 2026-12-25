// spec 0147: the St. George campus of the University of Toronto. Shared by the landmark generator (tools/landmarks/uoft-campus.mjs),
// the runtime obstacles, the test links and the tests, so what is drawn and what blocks her come from the same numbers.
// World metres (x east, z south), from the landmark records of public/data/toronto-landmarks.json (OSM ways listed in tools/toronto_corridor.py).
// SOURCE: OSM outlines, courtyards (inner ways), building:part heights and roofs, the pitches and the running track. ESTIMATED: the storey height,
// windows, colours of stone and turf, the passage widths and every passage that OSM does not map (see docs/art/uoft-campus.md).
import * as THREE from 'three';
import {polygonObstacle} from './world-obstacles.js';

export const CAMPUS_BUILDINGS=['university-college','hart-house','soldiers-tower','trinity-college','knox-college','convocation-hall','simcoe-hall',
  'robarts-library','massey-college','wycliffe-college','sanford-fleming'];
export const CAMPUS_FIELDS=['varsity-stadium','back-campus-fields'];
export const CAMPUS_IDS=[...CAMPUS_BUILDINGS,...CAMPUS_FIELDS];

export const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
export const area=r=>{const o=open(r);let s=0;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];s+=a[0]*b[1]-b[0]*a[1];}return s/2;};
export const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// Passages through a building. `a`→`b` is the centre line (the walk goes along it), `width` the clear width, `clear` the clear height under
// the arch. The soldiers' arch and University College's tower entrance come from OSM `tunnel=building_passage` footways (1228561405, 204340806);
// the University College passage runs on through the south wing to the quadrangle and Hart House's west arch into its quadrangle are ESTIMATED.
export const PASSAGES={
  'soldiers-tower':[{id:'arch',a:[5618.0,-1251.0],b:[5621.4,-1240.9],width:3.6,clear:5.4}],
  'university-college':[{id:'tower-arch',a:[5598.3,-1132.6],b:[5599.8,-1162.2],width:3.8,clear:4.6}],
  'hart-house':[{id:'west-arch',a:[5622.5,-1279.2],b:[5649.5,-1271.1],width:3.8,clear:4.6}],
};
// The passage as a rectangle (four points) from a to b, `grow` metres wider and `reach` metres longer at each end.
export function passageRing(p,grow=0,reach=0){
  const dx=p.b[0]-p.a[0],dz=p.b[1]-p.a[1],len=Math.hypot(dx,dz),d=[dx/len,dz/len],n=[-d[1],d[0]],h=p.width/2+grow;
  const a=[p.a[0]-d[0]*reach,p.a[1]-d[1]*reach],b=[p.b[0]+d[0]*reach,p.b[1]+d[1]*reach];
  return [[a[0]+n[0]*h,a[1]+n[1]*h],[b[0]+n[0]*h,b[1]+n[1]*h],[b[0]-n[0]*h,b[1]-n[1]*h],[a[0]-n[0]*h,a[1]-n[1]*h]];
}

// Sutherland–Hodgman: the part of `poly` on the left (or on the right) of the line p→q.
function halfPlane(poly,p,q,keepLeft){
  const side=v=>((q[0]-p[0])*(v[1]-p[1])-(q[1]-p[1])*(v[0]-p[0]))*(keepLeft?1:-1);
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],sa=side(a),sb=side(b);
    if(sa>=0)out.push(a);
    if((sa>0&&sb<0)||(sa<0&&sb>0)){const t=sa/(sa-sb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  return out;
}
// `poly` clipped to the convex rectangle `rect` (the part of a ground plan under a passage).
export function clipToRect(poly,rect){
  const orient=area(rect)>0;let rest=poly;
  for(let i=0;i<4&&rest.length>=3;i++)rest=halfPlane(rest,rect[i],rect[(i+1)%4],orient);
  return rest.length>=3&&Math.abs(area(rest))>.02?rest:null;
}
// `poly` without the convex rectangle `rect`: up to four convex-clipped pieces that do not overlap.
export function subtractRect(poly,rect){
  const pieces=[];let rest=poly;
  const orient=area(rect)>0;
  for(let i=0;i<4&&rest.length>=3;i++){
    const p=rect[i],q=rect[(i+1)%4];
    // The inside of the rectangle is on the left of each edge when the ring winds one way, on the right when it winds the other.
    const outside=halfPlane(rest,p,q,!orient);
    if(outside.length>=3&&Math.abs(area(outside))>.02)pieces.push(outside);
    rest=halfPlane(rest,p,q,orient);
  }
  return pieces;
}

// The ground plan of a building as simple pieces: the outline with its courtyards cut out (triangles), minus the passages.
export function campusSolids(l){
  const ring=open(l.points);
  let polys;
  if(l.holes?.length){
    const v=p=>new THREE.Vector2(p[0],p[1]),holes=l.holes.map(open);
    const all=[...ring,...holes.flat()],tris=THREE.ShapeUtils.triangulateShape(ring.map(v),holes.map(h=>h.map(v)));
    polys=tris.map(t=>t.map(i=>all[i]));
  }else polys=[ring];
  for(const p of PASSAGES[l.id]??[]){
    const rect=passageRing(p);
    polys=polys.flatMap(poly=>subtractRect(poly,rect));
  }
  return polys.filter(p=>p.length>=3&&Math.abs(area(p))>.02);
}
// Everything solid that is not the building: the stands and the fences of the stadium, the goals and the light masts of the fields.
export function campusObstacles(l){
  const out=campusSolids(l).map((r,i)=>polygonObstacle(`landmark:${l.id}:${i}`,r,{kind:'building',osmId:l.osmId,landmark:l.id}));
  return out;
}

// ---- Varsity Stadium and Back Campus Fields: shared frames -------------------------------------------------------------------------------
// The oriented rectangle of a ring: centre, unit axes (`u` along the long side, pointing south; `v` across it, pointing east) and the two sizes.
export function orientedFrame(ring){
  const r=open(ring);let best=null;
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<2)continue;
    const u=[(b[0]-a[0])/len,(b[1]-a[1])/len],v=[-u[1],u[0]];
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(const p of r){const pu=p[0]*u[0]+p[1]*u[1],pv=p[0]*v[0]+p[1]*v[1];u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv);}
    const box=(u1-u0)*(v1-v0);
    if(!best||box<best.box)best={box,u,v,u0,u1,v0,v1};
  }
  let {u,v}=best,length=best.u1-best.u0,width=best.v1-best.v0,cu=(best.u0+best.u1)/2,cv=(best.v0+best.v1)/2;
  if(width>length){[u,v]=[v,u];[length,width]=[width,length];[cu,cv]=[cv,cu];}
  const centre=[u[0]*cu+v[0]*cv,u[1]*cu+v[1]*cv];
  if(u[1]<0)u=[-u[0],-u[1]];
  if(v[0]<0)v=[-v[0],-v[1]];
  return {centre,u,v,length,width,at:(s,t)=>[centre[0]+u[0]*s+v[0]*t,centre[1]+u[1]*s+v[1]*t],
    to:([x,z])=>[(x-centre[0])*u[0]+(z-centre[1])*u[1],(x-centre[0])*v[0]+(z-centre[1])*v[1]]};
}
export const byOsmId=(l,id)=>l.extras?.find(e=>e.osmId===id);

// Varsity Stadium: the Canadian-football pitch (OSM 235859937) gives the frame; the running track is the band between 235859934 and 235859935.
export const VARSITY={pitch:235859937,soccer:306463941,trackOuter:235859935,trackInner:235859934,stands:58741954};
export function varsityFrame(l){const e=byOsmId(l,VARSITY.pitch);return e?orientedFrame(e.points):null;}
// Floodlight masts (ESTIMATED: four, outside the track corners), the scoreboard behind the south end zone, and the grandstand's footprint.
export function varsityLayout(l){
  const F=varsityFrame(l);if(!F)return null;
  const hl=F.length/2+14,hw=F.width/2+22;
  return {F,lights:[[-hl,-hw],[-hl,hw],[hl,-hw],[hl,hw]].map(([s,t])=>F.at(s,t)),scoreboard:{at:F.at(F.length/2+26,0),width:12,height:5},
    stands:byOsmId(l,VARSITY.stands)?.points??null};
}
// Back Campus Fields: two pitches (91.4 m x 55 m, the field-hockey size; ESTIMATED to fit) side by side across the recreation ground (OSM 890560465).
// Their length runs across the ground's long axis `u`, so the pair sits side by side along it.
export function backCampusLayout(l){
  const F=orientedFrame(l.points),gap=6;
  const fit=Math.min(1,(F.length-10)/(55*2+gap),(F.width-8)/91.4),pl=91.4*fit,pw=55*fit;
  return {F,pitchLength:pl,pitchWidth:pw,gap,pitches:[-1,1].map(side=>({side,centre:F.at(side*(pw+gap)/2,0)})),
    // Pitch frame: `s` along the pitch's length (the ground's v axis), `t` across it (the ground's u axis).
    at:(pitch,s,t)=>F.at(pitch.side*(pw+gap)/2+t,s)};
}

// ---- fences, stands, masts and goals of the two fields ----------------------------------------------------------------------------------
// Varsity Stadium's perimeter fence runs along the landmark outline; each edge of 30 m or more has a 6 m gate at its middle (ESTIMATED: gates and 2.4 m height).
export const GATE=6,FENCE_HEIGHT=2.4;
export function fenceRuns(l){
  const ring=open(l.points),runs=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.5)continue;
    const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    if(len>=30){const g=GATE/2/len;runs.push([a,at(.5-g)],[at(.5+g),b]);}else runs.push([a,b]);
  }
  return runs;
}
export const gates=l=>{
  const ring=open(l.points),out=[];
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if(Math.hypot(b[0]-a[0],b[1]-a[1])>=30)out.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);}
  return out;
};
const boxRing=(c,d,len,wid)=>{const n=[-d[1],d[0]],h=len/2,w=wid/2;
  return [[c[0]-d[0]*h-n[0]*w,c[1]-d[1]*h-n[1]*w],[c[0]+d[0]*h-n[0]*w,c[1]+d[1]*h-n[1]*w],[c[0]+d[0]*h+n[0]*w,c[1]+d[1]*h+n[1]*w],[c[0]-d[0]*h+n[0]*w,c[1]-d[1]*h+n[1]*w]];};
const circleRing=(c,r,n=8)=>Array.from({length:n},(_,i)=>[c[0]+Math.cos(i/n*Math.PI*2)*r,c[1]+Math.sin(i/n*Math.PI*2)*r]);
export function fieldObstacles(l){
  const out=[],add=(name,ring,extra={})=>out.push({...polygonObstacle(`landmark:${l.id}:${name}`,ring,{kind:'furniture',landmark:l.id}),...extra});
  if(l.id==='varsity-stadium'){
    const V=varsityLayout(l);if(!V)return out;
    fenceRuns(l).forEach(([a,b],i)=>{const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len>.3)add(`fence-${i}`,boxRing([(a[0]+b[0])/2,(a[1]+b[1])/2],[(b[0]-a[0])/len,(b[1]-a[1])/len],len,.3),{height:FENCE_HEIGHT});});
    if(V.stands)out.push(polygonObstacle(`landmark:${l.id}:stands`,open(V.stands),{kind:'building',osmId:VARSITY.stands,landmark:l.id}));
    V.lights.forEach((p,i)=>add(`mast-${i}`,circleRing(p,.7),{height:28}));
    add('scoreboard',boxRing(V.scoreboard.at,V.F.v,V.scoreboard.width,.8),{height:10});
    for(const s of [-1,1]){const c=V.F.at(s*(V.F.length/2-4),0);add(`goal-${s}`,boxRing(c,V.F.v,5.6,.3),{height:2});}
  }
  if(l.id==='back-campus-fields'){
    const B=backCampusLayout(l);
    B.pitches.forEach((p,i)=>{for(const s of [-1,1]){const c=B.at(p,s*B.pitchLength/2,0);add(`goal-${i}-${s}`,boxRing(c,B.F.u,3.7,.4),{height:2});}});
    for(const s of [-1,1])for(const t of [-1,1]){const p=B.F.at(s*(B.F.length/2-3),t*(B.F.width/2-3));add(`mast-${s}-${t}`,circleRing(p,.6),{height:22});}
  }
  return out;
}

// ---- test links (`?spawn=<id>`, src/spawn-link.js): every point stands outside the obstacles above and faces its subject ------------------------
const yawTo=(from,to)=>Math.round(Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]))*1000)/1000;
const CAMPUS_SPOTS=[
  ['university-college','University College, from King\'s College Circle',[5575,-1088],'university-college'],
  ['university-college:tower-arch','University College · the tower arch',[5598.3,-1124],[5599.8,-1162.2]],
  ['soldiers-tower','Soldiers\' Tower, from the south',[5622,-1228],'soldiers-tower'],
  ['soldiers-tower:arch','Soldiers\' Tower · the arch',[5617.4,-1262],[5621.4,-1240.9]],
  ['hart-house','Hart House, from Hart House Circle',[5657,-1232],'hart-house'],
  ['hart-house:arch','Hart House · the west arch',[5614.8,-1281.5],[5649.5,-1271.1]],
  ['trinity-college','Trinity College, from Hoskin Ave',[5580,-1526],'trinity-college'],
  ['knox-college','Knox College, from Spadina Cres',[5445,-1010],'knox-college'],
  ['convocation-hall','Convocation Hall, from King\'s College Circle',[5602,-985],'convocation-hall'],
  ['robarts-library','Robarts Library, from St George St',[5345,-1340],'robarts-library'],
  ];
export const campusSpots=()=>CAMPUS_SPOTS;
export function campusAnchors(landmarks){
  const list=landmarks??[],at=id=>list.find(l=>l.id===id);if(!at('university-college'))return [];
  const centre=l=>{const r=open(l.points);return [r.reduce((s,p)=>s+p[0],0)/r.length,r.reduce((s,p)=>s+p[1],0)/r.length];};
  const extra=[];const vs=at('varsity-stadium'),bc=at('back-campus-fields');
  if(vs){const V=varsityLayout(vs);if(V)extra.push(['varsity-stadium','Varsity Stadium, on the pitch',V.F.at(-25,0),V.stands?centre({points:V.stands}):V.F.at(0,40)]);}
  if(bc){const G=backCampusLayout(bc);extra.push(['back-campus-fields','Back Campus Fields, between the pitches',G.F.centre,centre(at('hart-house')??bc)]);}
  return [...CAMPUS_SPOTS,...extra].map(([id,label,position,look])=>{const lm=typeof look==='string'?at(look):null;
    return {id,label,landmark:id.split(':')[0],position,yaw:yawTo(position,lm?centre(lm):look)};});
}
