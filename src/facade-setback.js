import {nearSegment} from './geo.js';
import {polygonObstacle} from './world-obstacles.js';

// Spec 0082 (revisão 3): the setback between the sidewalk and the street-facing facades, for the whole Toronto map.
// OSM draws most sidewalks right against the shopfronts (0.5–1 m from the wall), so walking along them put the follow
// camera in the walls and the 1.35 m awnings. Two pieces, both computed from a sector's own data:
// - setbackObstacles: a thin strip FACADE_CLEARANCE deep along every facade that faces a car road (not side or back
//   walls, so lanes and gaps between buildings stay open); she walks PLAYER_RADIUS + FACADE_CLEARANCE off the wall;
// - insetFacades (revisão 4): the facade itself moves back behind its sidewalk, on a lawn (the sidewalk stays OSM's).
// Station entrances on a facade keep their door free (no strip within ENTRANCE_GAP of a subway entrance).
export const FACADE_CLEARANCE=1.6;
// Spec 0082 (revisão 4): the visible setback. A street-facing facade stands FACADE_GAP or more behind the outer edge of
// the sidewalk drawn in front of it (2 m beyond the 1.35 m awnings and the shop pilasters); where OSM puts it nearer, the
// facade moves back (the footprint is cut on that side, never by more than MAX_INSET or 45 % of its depth) and the
// strip between the wall and the sidewalk is a lawn (setbackLawns).
export const FACADE_GAP=3.4;
export const AWNING_DEPTH=1.35;
const MAX_INSET=4;
export const SIDEWALK_LINE=1.95; // PLAYER_RADIUS (.35) + FACADE_CLEARANCE: where her centre walks
const ENTRANCE_GAP=2.5;

const inside=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const closest=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return [a[0]+dx*t,a[1]+dz*t,t];};

// The street-facing edges of the buildings: a wall 2.5 m or longer whose outward side looks at a street 30 m or less
// away (callers pass the car roads without `service` ways: an alley or a driveway is not a street front). `roads` are polylines ({points}); `rings` closed or open building outlines.
export function facingEdges(rings,roads){
  const out=[];
  for(const raw of rings){
    const ring=raw.length>1&&raw[0][0]===raw.at(-1)[0]&&raw[0][1]===raw.at(-1)[1]?raw.slice(0,-1):raw;
    if(ring.length<3)continue;
    const first=out.length;
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<2.5)continue;
      const d=[(b[0]-a[0])/length,(b[1]-a[1])/length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      let n=[d[1],-d[0]];if(inside([mid[0]+n[0]*.1,mid[1]+n[1]*.1],ring))n=[-n[0],-n[1]];
      // Revisão 4: the nearest road *in front of* the wall (an alley beside a corner shop no longer hides its street).
      let best=null;
      for(const r of roads)for(let k=1;k<r.points.length;k++){const q=closest(mid,r.points[k-1],r.points[k]),dist=Math.hypot(q[0]-mid[0],q[1]-mid[1]);
        if(dist<.01||((q[0]-mid[0])*n[0]+(q[1]-mid[1])*n[1])/dist<.5)continue;if(!best||dist<best.dist)best={dist,q};}
      if(!best||best.dist>30)continue;
      out.push({a,b,n,d,length,index:i});
    }
    // A corner between two street-facing walls (a street corner, a shop on an alley) gets its wedge filled too.
    const mine=out.slice(first);
    for(const e of mine){const next=mine.find(f=>f.index===(e.index+1)%ring.length);if(next)e.corner=next.n;}
  }
  return out;
}

export function setbackObstacles(prefix,edges,{entrances=[],sector}={}){
  const out=[];
  edges.forEach((e,i)=>{
    if(entrances.some(p=>nearSegment(p,e.a,e.b)<ENTRANCE_GAP))return;
    const c=FACADE_CLEARANCE,points=[e.a,e.b,[e.b[0]+e.n[0]*c,e.b[1]+e.n[1]*c],[e.a[0]+e.n[0]*c,e.a[1]+e.n[1]*c]];
    out.push(polygonObstacle(`${prefix}:setback:${i}`,points,{kind:'setback',...(sector?{sector}:{}),height:.01}));
    if(e.corner){const m=e.corner,v=e.b;
      out.push(polygonObstacle(`${prefix}:setback:${i}:corner`,[v,[v[0]+e.n[0]*c,v[1]+e.n[1]*c],[v[0]+(e.n[0]+m[0])*c,v[1]+(e.n[1]+m[1])*c],[v[0]+m[0]*c,v[1]+m[1]*c]],
        {kind:'setback',...(sector?{sector}:{}),height:.01}));}
  });
  return out;
}

const depthBehind=(ring,a,n)=>Math.max(0,...ring.map(p=>-((p[0]-a[0])*n[0]+(p[1]-a[1])*n[1])));
// The outer edge of the sidewalk in front of a wall point: the nearest sidewalk segment whose nearest point lies in
// front (along n) within 12 m, minus its half width. Infinity when none.
function sidewalkEdge(p,n,walks,walkHalf){
  let best=Infinity;
  for(const w of walks)for(let k=1;k<w.points.length;k++){
    const q=closest(p,w.points[k-1],w.points[k]),ahead=(q[0]-p[0])*n[0]+(q[1]-p[1])*n[1],dist=Math.hypot(q[0]-p[0],q[1]-p[1]);
    if(dist>12||ahead<=.05||ahead<dist*.7)continue;
    best=Math.min(best,ahead-walkHalf(w));
  }
  return best;
}
// Moves the street-facing walls of each building back to FACADE_GAP behind the sidewalk edge. `buildings` are features
// ({points}); a building whose outline holds or touches an `exempt` point (a station door) keeps its outline. Returns
// the moved walls ({a,b,n,inset}) and sets `feature.sourcePoints` (the OSM outline) on every moved building.
const ALLEY_GAP=1;
// The room between a wall and an alley or driveway drawn in front of it: the distance ahead to its centreline minus its
// half width (Infinity when none runs within 8 m in front).
function alleyRoom(p,n,alleys){
  let best=Infinity;
  for(const r of alleys)for(let k=1;k<r.points.length;k++){
    const q=closest(p,r.points[k-1],r.points[k]),dist=Math.hypot(q[0]-p[0],q[1]-p[1]),ahead=(q[0]-p[0])*n[0]+(q[1]-p[1])*n[1];
    if(dist>8||ahead<dist*.7-.05)continue;best=Math.min(best,ahead-r.half);
  }
  return best;
}
export function insetFacades(buildings,walks,roads,walkHalf,{exempt=[],alleys=[]}={}){
  const moved=[];
  for(const f of buildings){
    const raw=f.points,closed=raw.length>1&&raw[0][0]===raw.at(-1)[0]&&raw[0][1]===raw.at(-1)[1],ring=closed?raw.slice(0,-1):raw.slice();
    if(ring.length<3||exempt.some(p=>inside(p,ring)||ring.some((a,i)=>nearSegment(p,a,ring[(i+1)%ring.length])<2.5)))continue;
    const pushes=ring.map(()=>[]),walls=[];
    const at=(e,t)=>[e.a[0]+(e.b[0]-e.a[0])*t,e.a[1]+(e.b[1]-e.a[1])*t];
    const fronts=facingEdges([ring],roads),wanted=new Map();
    for(const e of fronts){
      const gap=Math.min(...[.15,.5,.85].map(t=>sidewalkEdge(at(e,t),e.n,walks,walkHalf)));
      if(Number.isFinite(gap)&&gap<FACADE_GAP)wanted.set(e.index,{e,need:FACADE_GAP-gap,lawn:true});
    }
    // Revisão 4: an alley or driveway drawn over the wall (OSM puts some at a metre from it) gets ALLEY_GAP of room.
    if(alleys.length)for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<2.5||wanted.has(i))continue;
      const d=[(b[0]-a[0])/length,(b[1]-a[1])/length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];let n=[d[1],-d[0]];if(inside([mid[0]+n[0]*.1,mid[1]+n[1]*.1],ring))n=[-n[0],-n[1]];
      const e={a,b,n,d,length,index:i},room=Math.min(...[.15,.5,.85].map(t=>alleyRoom(at(e,t),n,alleys)));
      if(Number.isFinite(room)&&room<ALLEY_GAP)wanted.set(i,{e,need:ALLEY_GAP-room,lawn:false});
    }
    for(const {e,need,lawn} of wanted.values()){
      const inset=Math.min(need,MAX_INSET,depthBehind(ring,e.a,e.n)*.45);if(inset<.05)continue;
      pushes[e.index].push({n:e.n,s:inset});pushes[(e.index+1)%ring.length].push({n:e.n,s:inset});walls.push({...e,inset,lawn});
    }
    if(!walls.length)continue;
    // A vertex between two walls that face the same way moves once (the larger move); at a corner both moves add up.
    const next=ring.map((p,i)=>{const list=pushes[i].sort((x,y)=>y.s-x.s);if(!list.length)return p;let d=[-list[0].n[0]*list[0].s,-list[0].n[1]*list[0].s];
      for(const o of list.slice(1))if(o.n[0]*list[0].n[0]+o.n[1]*list[0].n[1]<.9)d=[d[0]-o.n[0]*o.s,d[1]-o.n[1]*o.s];
      return [Math.round((p[0]+d[0])*100)/100,Math.round((p[1]+d[1])*100)/100];});
    f.sourcePoints=raw;f.points=closed?[...next,next[0]]:next;
    for(const w of walls)moved.push({a:next[w.index],b:next[(w.index+1)%ring.length],n:w.n,inset:w.inset,lawn:w.lawn,osmId:f.osmId});
  }
  return moved;
}
// The lawn between each moved wall and its sidewalk: FACADE_GAP deep (the sidewalk is drawn over its far edge).
export const setbackLawns=walls=>walls.filter(w=>w.lawn).map(w=>[w.a,w.b,[w.b[0]+w.n[0]*FACADE_GAP,w.b[1]+w.n[1]*FACADE_GAP],[w.a[0]+w.n[0]*FACADE_GAP,w.a[1]+w.n[1]*FACADE_GAP]]);
