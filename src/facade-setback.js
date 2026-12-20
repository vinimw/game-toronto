import {nearSegment} from './geo.js';
import {polygonObstacle} from './world-obstacles.js';

// Spec 0082 (revisão 3): the setback between the sidewalk and the street-facing facades, for the whole Toronto map.
// OSM draws most sidewalks right against the shopfronts (0.5–1 m from the wall), so walking along them put the follow
// camera in the walls and the 1.35 m awnings. Two pieces, both computed from a sector's own data:
// - setbackObstacles: a thin strip FACADE_CLEARANCE deep along every facade that faces a car road (not side or back
//   walls, so lanes and gaps between buildings stay open); she walks PLAYER_RADIUS + FACADE_CLEARANCE off the wall;
// - shiftSidewalks: the drawn sidewalk moves out to that line where it ran closer, never nearer the road than its
//   kerb allows; a vertex shared with a crossing or another walk moves with it.
// Station entrances on a facade keep their door free (no strip within ENTRANCE_GAP of a subway entrance).
export const FACADE_CLEARANCE=1.6;
export const SIDEWALK_LINE=1.95; // PLAYER_RADIUS (.35) + FACADE_CLEARANCE: where her centre walks
const ENTRANCE_GAP=2.5;

const inside=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const closest=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return [a[0]+dx*t,a[1]+dz*t,t];};

// The street-facing edges of the buildings: a wall 2.5 m or longer whose outward side looks at a car road 30 m or less
// away. `roads` are polylines ({points}); `rings` closed or open building outlines.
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
      let best=null;
      for(const r of roads)for(let k=1;k<r.points.length;k++){const q=closest(mid,r.points[k-1],r.points[k]),dist=Math.hypot(q[0]-mid[0],q[1]-mid[1]);if(!best||dist<best.dist)best={dist,q};}
      if(!best||best.dist>30||best.dist<.01)continue;
      if(((best.q[0]-mid[0])*n[0]+(best.q[1]-mid[1])*n[1])/best.dist<.5)continue;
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

// Moves the sidewalk vertices out to SIDEWALK_LINE from the facing edges. `walks` are the sidewalk features to move,
// `paths` every path of the sector (their shared vertices follow), `roads` the car roads with `half` (centreline to
// kerb) and `walkHalf(walk)` the sidewalk's half width. Returns the number of vertices moved.
export function shiftSidewalks(walks,paths,edges,roads,walkHalf){
  const moved=new Map(),key=p=>`${Math.round(p[0]*100)}:${Math.round(p[1]*100)}`;
  const roadRoom=p=>{let room=Infinity;for(const r of roads)for(let k=1;k<r.points.length;k++)room=Math.min(room,nearSegment(p,r.points[k-1],r.points[k])-r.half);return room;};
  for(const walk of walks){
    const need=walkHalf(walk)+.25;
    walk.points=walk.points.map(p=>{
      let push=[0,0];
      for(const e of edges){
        const q=closest(p,e.a,e.b);if(q[2]<=0||q[2]>=1)continue;
        const out=(p[0]-q[0])*e.n[0]+(p[1]-q[1])*e.n[1];if(out<-.2||out>=SIDEWALK_LINE)continue;
        const s=SIDEWALK_LINE-out;if(s>Math.hypot(...push))push=[e.n[0]*s,e.n[1]*s];
      }
      if(!push[0]&&!push[1])return p;
      // Never past the kerb: halve the push until the walk still clears the road (or give up).
      for(let k=0;k<4;k++){const next=[p[0]+push[0],p[1]+push[1]];if(roadRoom(next)>=need){const r=[Math.round(next[0]*100)/100,Math.round(next[1]*100)/100];moved.set(key(p),r);return r;}push=[push[0]/2,push[1]/2];}
      return p;
    });
  }
  if(moved.size)for(const path of paths)if(!walks.includes(path))path.points=path.points.map(p=>moved.get(key(p))??p);
  return moved.size;
}
