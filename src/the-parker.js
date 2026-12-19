// Spec 0078 (V12): The Parker (200 Redpath Ave) and the City's park at 100 Broadway Ave.
// Shared by the landmark generator (tools/landmarks/the-parker.mjs) and the runtime, so the model,
// its obstacles, the discovery door and the interaction anchors come from the same numbers.
// Everything is in world metres (x east, z south) and derived from the OSM outlines in
// toronto-landmarks.json; the park's inner layout follows the City's 2021 concept (paved plaza,
// planted mounds with sculptural seat walls, water play, seating pebbles, bike racks, trees,
// bollard and pole lighting) and is illustrative.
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

// The park's frame: origin at the outline vertex nearest the intersection (its south-west corner),
// `u` along Broadway Ave (east), `v` into the park (north).
export function parkFrame(park){
  const r=open(park.points),edge=facing(park.points,[-NORTH[0],-NORTH[1]],20); // the Broadway (south) front
  const u=edge.d[0]>0?edge.d:[-edge.d[0],-edge.d[1]],v=[-edge.normal[0],-edge.normal[1]];
  const S=r.map(p=>p[0]*u[0]+p[1]*u[1]),T=r.map(p=>p[0]*v[0]+p[1]*v[1]),s0=Math.min(...S),t0=Math.min(...T);
  const west=[u[0]*s0+v[0]*t0,u[1]*s0+v[1]*t0],length=Math.max(...S)-s0,depth=Math.max(...T)-t0; // the frame's south-west corner
  return {origin:west,u,v,length,depth,at:(s,t)=>[west[0]+u[0]*s+v[0]*t,west[1]+u[1]*s+v[1]*t]};
}

// The park's layout (world metres). Mounds are ellipses (planted, with a curved seat wall on the plaza
// side); the water pad is a circle of jets; pebbles are low seats; trees stand on the mounds and edges.
export function parkLayout(park){
  const f=parkFrame(park),L=f.length,D=f.depth;
  const mound=(s,t,a,b)=>({centre:f.at(s,t),a,b,u:f.u,v:f.v});
  const mounds=[mound(L*.5,D*.66,7.2,4.2),mound(L*.82,D*.42,5.6,4.6)];
  const water={centre:f.at(L*.24,D*.55),radius:3.4};
  const pebbles=[[.13,.3],[.17,.78],[.33,.32],[.36,.8],[.62,.22]].map(([s,t],i)=>({at:f.at(L*s,D*t),size:.55+(i%3)*.15}));
  const trees=[...mounds.map(m=>m.centre),f.at(L*.56,D*.9),f.at(L*.93,D*.84),f.at(L*.08,D*.9),f.at(L*.7,D*.12)].map((at,i)=>({at,kind:i<2||i===3?'redwood':'shade',height:i<2?9.5:7.5}));
  const racks=[f.at(L*.06,D*.18),f.at(L*.09,D*.18)];
  const bollards=Array.from({length:8},(_,i)=>f.at(L*(.18+i*.1),D*.08));
  const poles=[f.at(L*.04,D*.06),f.at(L*.45,D*.95),f.at(L*.97,D*.1)];
  return {frame:f,mounds,water,pebbles,trees,racks,bollards,poles};
}
// Ellipse of a mound as a ring (world), `n` points.
export function moundRing(m,n=20,grow=0){
  return Array.from({length:n},(_,i)=>{const t=i/n*Math.PI*2,c=Math.cos(t)*(m.a+grow),s=Math.sin(t)*(m.b+grow);
    return [m.centre[0]+m.u[0]*c+m.v[0]*s,m.centre[1]+m.u[1]*c+m.v[1]*s];});
}
// Solid parts of the park: the mounds (their seat walls are on their rims) and the tree trunks.
export function parkObstacles(park){
  const {mounds,trees}=parkLayout(park),out=[];
  mounds.forEach((m,i)=>out.push(polygonObstacle(`landmark:broadway-park:mound-${i}`,moundRing(m,16,.25),{kind:'planter',landmark:'broadway-park'})));
  trees.forEach((t,i)=>{if(i>=2)out.push(polygonObstacle(`landmark:broadway-park:tree-${i}`,Array.from({length:6},(_,k)=>[t.at[0]+Math.cos(k*Math.PI/3)*.35,t.at[1]+Math.sin(k*Math.PI/3)*.35]),{kind:'tree',landmark:'broadway-park'}));});
  return out;
}

// Spec 0078: stable ids for future memory interactions at The Parker. `content: 'pending'`: the
// owner's own memories go here later; nothing is invented. Each is a safe standing point outside
// every obstacle, on the street side, facing its subject.
export function parkerAnchors(landmarks){
  const parker=landmarks?.find(l=>l.id==='the-parker'),park=landmarks?.find(l=>l.id==='broadway-park');
  if(!parker)return [];
  const fr=parkerFronts(parker),out=[];
  const anchor=(id,label,position,look)=>out.push({id,label,landmark:id.split(':')[0],position:position.map(v=>Math.round(v*100)/100),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  anchor('the-parker:lobby','The Parker · 200 Redpath Ave entrance',add(fr.door,fr.redpath.normal,2.2),fr.door);
  anchor('the-parker:cafe-corner','The Parker · Broadway corner',add(fr.cafe,fr.broadway.normal,3),fr.cafe);
  const mid=fr.broadway.mid;anchor('the-parker:broadway-view','The Parker from across Broadway Ave',add(mid,fr.broadway.normal,21),mid);
  if(park){
    const L=parkLayout(park),f=L.frame,m=L.mounds[0];
    const plaza=f.at(f.length*.12,f.depth*.55);anchor('broadway-park:plaza','Park at 100 Broadway Ave · plaza',plaza,fr.door);
    const wall=add(m.centre,f.v,-(m.b+1.6));anchor('broadway-park:seat-wall','Park at 100 Broadway Ave · seat wall',wall,m.centre);
  }
  return out;
}
// The discovery door of The Parker (the lobby on Redpath Ave), as a landmark entrance.
export function parkerEntrance(parker){return parker?{point:add(parkerFronts(parker).door,parkerFronts(parker).redpath.normal,1.2).map(v=>Math.round(v*100)/100)}:null;}
