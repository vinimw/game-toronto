// Spec 0079 (V13): Line 5 Condos at 117 Broadway Ave, its north tower (the landmark), with the south tower at
// 127 Broadway Ave, the grade townhouses on Broadway and the landscaped side yard. Shared by the landmark
// generator (tools/landmarks/broadway-117.mjs) and the runtime, so the model, its obstacles, the discovery door
// and the interaction anchors come from the same numbers. World metres (x east, z south), derived from the OSM
// geometry in toronto-landmarks.json (outline 1475933552, extras 1475933553–7 and 208292981, refs).
// ESTIMATED (no open data): the tower plates inside the podium outlines, the podium height, the lobby position,
// the yard's planting and the street furniture. Heights: UrbanToronto (maximum 113.99 m, 39 storeys; the south
// tower ~110 m), see the spec.
import {polygonObstacle} from './world-obstacles.js';
import {edges} from './the-parker.js';

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const unit=([x,z])=>{const l=Math.hypot(x,z)||1;return [x/l,z/l];};
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
export const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const segDist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
export const lineDist=(p,line)=>line.length<2?Infinity:Math.min(...line.slice(1).map((q,i)=>segDist(p,line[i],q)));
export const ringDist=(p,ring)=>Math.min(...ring.map((a,i)=>segDist(p,a,ring[(i+1)%ring.length])));
const NORTH=[-.28,-.96],EAST=[.96,-.28]; // the Toronto grid: Broadway Ave runs ENE
const facing=(points,dir)=>edges(points).filter(e=>e.length>=8).reduce((b,e)=>(e.normal[0]*dir[0]+e.normal[1]*dir[1])>(b.normal[0]*dir[0]+b.normal[1]*dir[1])?e:b);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (−z)

// Ring moved inward, each edge by its own distance (lines offset along their inward normals, then intersected).
export function insetEdges(points,dist){
  const E=edges(points),lines=E.map((e,i)=>{const d=dist(e,i);return {p:add(e.a,e.normal,-d),d:e.d};});
  return lines.map((L,i)=>{const P=lines[(i+lines.length-1)%lines.length],den=P.d[0]*L.d[1]-P.d[1]*L.d[0];
    if(Math.abs(den)<1e-6)return L.p;
    const t=((L.p[0]-P.p[0])*L.d[1]-(L.p[1]-P.p[1])*L.d[0])/den;return [P.p[0]+P.d[0]*t,P.p[1]+P.d[1]*t];});
}

export const HEIGHTS={north:{top:114,podium:25.6,crown:5},south:{top:110,podium:25.6,crown:5},storey:2.9};
const TOWNHOUSES=[1475933557,1475933556,1475933555,1475933554]; // 119, 121, 123, 125 Broadway Ave, west to east
const ref=(l,id)=>open(l.refs?.find(r=>r.osmId===id)?.points??[]);
const extra=(l,id)=>open(l.extras?.find(e=>e.osmId===id)?.points??[]);

export function broadwayLayout(l){
  const north=open(l.points),south=extra(l,1475933553),yard=extra(l,208292981);
  const broadway=facing(l.points,NORTH),east=facing(l.points,EAST);
  // Broadway face from its west end (the corner by the side yard) toward the east.
  const west=broadway.d[0]>0?broadway.a:broadway.b,dir=broadway.d[0]>0?broadway.d:[-broadway.d[0],-broadway.d[1]];
  const at=(s,out=0)=>add(add(west,dir,s),broadway.normal,out);
  // Tower plates: the north tower 6 m behind the Broadway streetwall and 3.5 m in elsewhere; the south tower 6 m in.
  const northTower=insetEdges(north,e=>(e.normal[0]*NORTH[0]+e.normal[1]*NORTH[1])>.9?6:3.5);
  const southTower=south.length?insetEdges(south,()=>6):[];
  // Grade townhouses: their Broadway doors (the OSM units' street edges), with a stoop 1.4 m out from the streetwall.
  const townhouses=TOWNHOUSES.map(id=>{const r=extra(l,id);if(!r.length)return null;
    const e=edges(r).reduce((b,e)=>(e.normal[0]*NORTH[0]+e.normal[1]*NORTH[1])>(b.normal[0]*NORTH[0]+b.normal[1]*NORTH[1])?e:b);
    const s=(e.mid[0]-west[0])*dir[0]+(e.mid[1]-west[1])*dir[1];
    return {osmId:id,s,width:e.length,door:at(s),stoop:at(s,1.4)};}).filter(Boolean);
  // The lobby: double-height glazing a quarter of the way along Broadway, west of the townhouses.
  const lobby={s:broadway.length*.25,width:9,door:at(broadway.length*.25)};
  // Forecourt furniture between the streetwall and the sidewalk (estimated): planters and benches flanking the
  // lobby, a bike rack by the side yard.
  const planters=[-1,1].map(k=>({at:at(lobby.s+k*6.4,3.2),size:[3.6,1.2]}));
  const benches=[-1,1].map(k=>({at:at(lobby.s+k*6.4,4.6),yaw:Math.atan2(dir[1],dir[0])}));
  const bikeRack={at:at(2.2,3.4),yaw:Math.atan2(dir[1],dir[0])};
  // The side yard (the finished site west of the towers) is lawn with a paved walk along the towers (the model);
  // its shade trees are estimated sector trees (MIDTOWN_EDITS in tools/toronto_corridor.py), not the landmark's.
  const lane=ref(l,1472146322),drive=ref(l,1426292741),street=ref(l,42965244);
  return {north,south,yard,broadway,east,west,dir,at,northTower,southTower,townhouses,lobby,planters,benches,bikeRack,lane,drive,street};
}

// Solid street furniture: planters and stoops (the towers and townhouses are the generic landmark footprints).
export function broadwayObstacles(l){
  const L=broadwayLayout(l),out=[],box=(c,[w,d],u)=>{const v=[-u[1],u[0]];return [add(add(c,u,-w/2),v,-d/2),add(add(c,u,w/2),v,-d/2),add(add(c,u,w/2),v,d/2),add(add(c,u,-w/2),v,d/2)];};
  L.planters.forEach((p,i)=>out.push(polygonObstacle(`landmark:117-broadway:planter-${i}`,box(p.at,p.size,L.dir),{kind:'furniture',landmark:'117-broadway'})));
  L.townhouses.forEach(t=>out.push(polygonObstacle(`landmark:117-broadway:stoop-${t.osmId}`,box(add(t.door,L.broadway.normal,.7),[1.6,1.4],L.dir),{kind:'furniture',landmark:'117-broadway'})));
  return out;
}

// Stable ids for future memory interactions (content pending: nothing is invented) and safe standing points:
// on the sidewalk or forecourt, outside every obstacle, facing their subject. `spawn` marks the safe place to
// put the player at this landmark.
export function broadwayAnchors(l){
  if(!l)return [];
  const L=broadwayLayout(l),out=[];
  const anchor=(id,label,position,look,extra={})=>out.push({id:`117-broadway:${id}`,label,landmark:'117-broadway',position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending',...extra});
  anchor('lobby','117 Broadway Ave · lobby entrance',add(L.lobby.door,L.broadway.normal,2.4),L.lobby.door,{spawn:true});
  const mid=L.townhouses.length?L.at((L.townhouses[0].s+L.townhouses.at(-1).s)/2):L.at(L.broadway.length*.7);
  anchor('townhouses','117 Broadway Ave · townhouses on Broadway',add(mid,L.broadway.normal,4.2),mid);
  // Across Broadway Ave, on the north sidewalk: the whole tower in view.
  const face=L.at(L.broadway.length*.5);anchor('across-broadway','Line 5 Condos from across Broadway Ave',add(face,L.broadway.normal,24),face);
  return out;
}
// The discovery door: the lobby, just outside the streetwall.
export function broadwayEntrance(l){return l?{point:round(add(broadwayLayout(l).lobby.door,broadwayLayout(l).broadway.normal,1.2))}:null;}
