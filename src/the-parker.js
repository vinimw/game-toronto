// Spec 0078 (V12): The Parker (200 Redpath Ave) and Redpath Avenue Parkette (revisão 2).
// Shared by the landmark generator (tools/landmarks/the-parker.mjs) and the runtime, so the model,
// its obstacles, the discovery door and the interaction anchors come from the same numbers.
// Everything is in world metres (x east, z south) and derived from the OSM outlines in
// toronto-landmarks.json; the parkette's trees and lamps are an illustrative estimate.
import {polygonObstacle} from './world-obstacles.js';

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const unit=([x,z])=>{const l=Math.hypot(x,z)||1;return [x/l,z/l];};
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const signedArea=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;

// The outline's edges with their outward normals (x east, z south: for a ring with positive
// signed area the outward normal of a→b is (dz, −dx)).
export function edges(points){
  const r=open(points),sign=signedArea(r)>0?1:-1;
  return r.map((a,i)=>{const b=r[(i+1)%r.length],d=unit([b[0]-a[0],b[1]-a[1]]);
    return {a,b,d,length:Math.hypot(b[0]-a[0],b[1]-a[1]),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],normal:[d[1]*sign,-d[0]*sign]};});
}
// The edge whose outward normal points most along `dir` (among edges at least `min` m long).
const facing=(points,dir,min=8)=>edges(points).filter(e=>e.length>=min).reduce((best,e)=>
  (e.normal[0]*dir[0]+e.normal[1]*dir[1])>(best.normal[0]*dir[0]+best.normal[1]*dir[1])?e:best);

const EAST=[.96,-.28],NORTH=[-.28,-.96]; // the Toronto grid: Redpath Ave runs NNW, Broadway Ave ENE
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (−z)

// The Parker's street fronts: the lobby ("200") on Redpath Ave, the café (10 DEAN) at the Broadway corner.
export function parkerFronts(parker){
  const redpath=facing(parker.points,EAST),broadway=facing(parker.points,NORTH);
  // The corner shared by both fronts (Redpath & Broadway).
  const corner=[redpath.a,redpath.b].reduce((best,p)=>Math.min(Math.hypot(p[0]-broadway.a[0],p[1]-broadway.a[1]),Math.hypot(p[0]-broadway.b[0],p[1]-broadway.b[1]))<
    Math.min(Math.hypot(best[0]-broadway.a[0],best[1]-broadway.a[1]),Math.hypot(best[0]-broadway.b[0],best[1]-broadway.b[1]))?p:best);
  // From `from` along the edge's line toward its far end.
  const along=(e,from,k)=>{const far=[e.a,e.b].reduce((m,p)=>Math.hypot(p[0]-from[0],p[1]-from[1])>Math.hypot(m[0]-from[0],m[1]-from[1])?p:m);
    const s=Math.sign((far[0]-from[0])*e.d[0]+(far[1]-from[1])*e.d[1])||1;return add(from,e.d,k*s);};
  // The lobby door: on the Redpath front, 60 % of the way from the corner (the "200" bays).
  const door=along(redpath,corner,redpath.length*.6);
  return {redpath,broadway,corner,door,cafe:along(broadway,corner,7)};
}

const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const segDist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
const lineDist=(p,line)=>Math.min(Infinity,...line.slice(1).map((q,i)=>segDist(p,line[i],q)));

// Spec 0078 (revisão 2): Redpath Avenue Parkette (OSM 115224384, 130 Erskine Ave), the park at the north end of
// Redpath Ave. Its lawn, its mapped paths and its (estimated) trees are drawn by the sectors (PARK_TREES in
// tools/toronto_corridor.py); the landmark adds the playground (way 105782064, structure node 9102642276), lamps
// along the paths and two benches by the playground. Bench, drinking water and bins are OSM points the sectors draw.
export function parketteLayout(park){
  const ring=open(park.points),paths=(park.paths??[]).map(p=>p.points);
  const playground=open(park.extras?.find(e=>e.tags?.leisure==='playground')?.points??[]);
  const structure=park.features?.find(f=>f.tags?.playground==='structure')?.point??null;
  // Lamps every ~22 m along the paths inside the park, 1.4 m off the walk.
  const lamps=[];
  for(const line of paths){let run=11;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(;run<L;run+=22){const t=run/L,q=[a[0]+(b[0]-a[0])*t+(b[1]-a[1])/L*1.4,a[1]+(b[1]-a[1])*t-(b[0]-a[0])/L*1.4];if(inPoly(q,ring))lamps.push(q);}run-=L;}}
  const benches=playground.length?[[0.2,1.6],[0.6,1.6]].map(([f,o])=>{const e=edges(playground).reduce((m,e)=>e.length>m.length?e:m);return {at:add(add(e.a,e.d,e.length*f),e.normal,o),yaw:Math.atan2(e.d[1],e.d[0])};}):[];
  return {ring,paths,playground,structure,lamps,benches};
}
const edgeDist=(p,ring)=>Math.min(...ring.map((a,i)=>segDist(p,a,ring[(i+1)%ring.length])));
// Solid parts of the parkette: the play structure (the trees are the sectors' own obstacles).
export function parkObstacles(park){
  const L=parketteLayout(park),out=[],hex=(c,r)=>Array.from({length:6},(_,k)=>[c[0]+Math.cos(k*Math.PI/3)*r,c[1]+Math.sin(k*Math.PI/3)*r]);
  if(L.structure)out.push(polygonObstacle(`landmark:${park.id}:play-structure`,hex(L.structure,2.6),{kind:'furniture',landmark:park.id}));
  return out;
}

// Spec 0078: stable ids for future memory interactions at The Parker. `content: 'pending'`: the
// owner's own memories go here later; nothing is invented. Each is a safe standing point outside
// every obstacle, on the street side, facing its subject.
export function parkerAnchors(landmarks){
  const parker=landmarks?.find(l=>l.id==='the-parker'),park=landmarks?.find(l=>l.id==='redpath-parkette');
  if(!parker)return [];
  const fr=parkerFronts(parker),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:id.split(':')[0],position:position.map(v=>Math.round(v*100)/100),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('the-parker:lobby','The Parker · 200 Redpath Ave entrance',add(fr.door,fr.redpath.normal,2.2),fr.door);
  anchor('the-parker:cafe-corner','The Parker · Broadway corner',add(fr.cafe,fr.broadway.normal,3),fr.cafe);
  const mid=fr.broadway.mid;anchor('the-parker:broadway-view','The Parker from across Broadway Ave',add(mid,fr.broadway.normal,21),mid);
  if(park){
    const L=parketteLayout(park),near=(pts,t)=>pts.reduce((m,q)=>Math.hypot(q[0]-t[0],q[1]-t[1])<Math.hypot(m[0]-t[0],m[1]-t[1])?q:m);
    // The entrance from Erskine Ave at the head of Redpath Ave: the park corner nearest The Parker, then the first path point inside.
    const gateCorner=near(L.ring,fr.door),entry=near(L.paths.flat().filter(q=>inPoly(q,L.ring)),gateCorner);
    // On the entrance path from Erskine Ave, 6 m in, looking into the park; by the playground, facing the structure.
    const line=L.paths.find(l=>l.includes(entry))??[entry],i=line.indexOf(entry),next=[line[i+1],line[i-1]].filter(Boolean).reduce((m,q)=>edgeDist(q,L.ring)>edgeDist(m,L.ring)?q:m),d=unit([next[0]-entry[0],next[1]-entry[1]]);
    const gate=add(entry,d,Math.min(6,Math.hypot(next[0]-entry[0],next[1]-entry[1])*.6));anchor('redpath-parkette:entrance','Redpath Avenue Parkette · Erskine Ave entrance',gate,add(gate,d,10));
    if(L.structure){const c=L.playground.reduce((m,p)=>[m[0]+p[0]/L.playground.length,m[1]+p[1]/L.playground.length],[0,0]),e=edges(L.playground).reduce((m,e)=>e.length>m.length?e:m);
      const stand=add(e.mid,e.normal,2.2);anchor('redpath-parkette:playground','Redpath Avenue Parkette · playground',stand,c);}
    anchor('redpath-parkette:lawn','Redpath Avenue Parkette · lawn',[5702,-6684],[5681,-6680]);
  }
  return out;
}
// The discovery door of The Parker (the lobby on Redpath Ave), as a landmark entrance.
export function parkerEntrance(parker){return parker?{point:add(parkerFronts(parker).door,parkerFronts(parker).redpath.normal,1.2).map(v=>Math.round(v*100)/100)}:null;}
