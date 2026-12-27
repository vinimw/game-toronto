// Spec 0205: where a street, its kerb, its sidewalk and the wall beside it meet.
// OSM maps the carriageway and the sidewalk as two ways with their own nodes: a straight sidewalk of three nodes beside a street of fourteen
// drifts from the kerb by up to a metre, which showed as wedges of bare ground (and, the other way, as a sidewalk under the asphalt). Here the
// sidewalk is brought flush against the kerb where it plainly runs beside the street, and the strip between a sidewalk and a wall behind it is paved.
// World metres (x east, z south). Pure: tested in Node.
import {nearSegment} from './geo.js';

export const KERB=.17;          // the kerb's top is 0.17 m wide (city-streets.js); the sidewalk starts at its outer edge
export const FLUSH=KERB-.12;     // the sidewalk's edge goes this far out: a little under the kerb's top, so no crack of bare ground shows between them
export const SNAP_OVERLAP=.45; // a sidewalk this far under the carriageway is pushed out
export const SNAP_GAP=.8;       // a bare strip this narrow between kerb and sidewalk is closed (wider is a boulevard)
export const STEP=3;            // sidewalks beside a street get a vertex at least this often, to follow its curve
const PARALLEL=.94;             // |cos| of the angle between the sidewalk and the street (about 20 degrees)
const REACH=8;                  // only parts of a sidewalk this near the carriageway are looked at

// The nearest piece of a street to p: {d, q, u, road, end}. `end`: q is a free end of the street (a junction or a dead end).
function nearestStreet(p,cars,skip=null){
  let best=null;
  for(const road of cars){
    if(road===skip)continue;
    const pts=road.points;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz;if(n<1e-6)continue;
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/n)),q=[a[0]+vx*t,a[1]+vz*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);
      if(!best||d<best.d){const l=Math.sqrt(n);best={d,q,u:[vx/l,vz/l],road,end:(i===1&&t===0)||(i===pts.length-1&&t===1)};}
    }
  }
  return best;
}

// A line with a vertex at least every `step` metres wherever it lies within `reach` of a street.
export function densifyNear(points,cars,{step=STEP,reach=REACH}={}){
  const out=[points[0]];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const near=l>step*1.2&&cars.some(r=>r.points.some((q,k)=>k&&nearSegment(mid,r.points[k-1],q)<reach+r.half+l/2));
    const n=near?Math.ceil(l/step):1;
    for(let j=1;j<=n;j++)out.push(j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  return out;
}

// A sidewalk (points, half width) brought against the kerb of the street it runs beside. cars: [{points, half}] (service ways left out).
// Returns the same points when nothing needs moving.
export function conformSidewalk(points,half,cars){
  if(!points||points.length<2||!cars.length)return points;
  const dense=densifyNear(points,cars);
  const moved=dense.map((p,i)=>{
    const a=dense[Math.max(0,i-1)],b=dense[Math.min(dense.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.1)return null;
    const w=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    const near=nearestStreet(p,cars);if(!near||near.end||near.d>near.road.half+half+REACH)return null;
    if(Math.abs(near.u[0]*w[0]+near.u[1]*w[1])<PARALLEL)return null;
    const want=near.road.half+FLUSH+half,gap=near.d-want;
    if(gap<-SNAP_OVERLAP||gap>SNAP_GAP)return null;
    // At a corner (another street as near as this one) the walk is not beside a street.
    const other=nearestStreet(p,cars,near.road);
    if(other&&other.d-other.road.half<near.d+.3&&Math.abs(other.u[0]*w[0]+other.u[1]*w[1])<PARALLEL)return null;
    const k=want/near.d;
    return [near.q[0]+(p[0]-near.q[0])*k,near.q[1]+(p[1]-near.q[1])*k];
  });
  // Runs of at least three moved vertices only (a lone vertex would be a kink), then the run's edges blended into the untouched line.
  const keep=moved.map(()=>false);
  for(let i=0;i<moved.length;){
    if(!moved[i]){i++;continue;}
    let j=i;while(j<moved.length&&moved[j])j++;
    if(j-i>=3)for(let k=i;k<j;k++)keep[k]=true;
    i=j;
  }
  if(!keep.some(Boolean))return points;
  // A sidewalk that already lies against the kerb (within a hand's width) is left as mapped.
  const shift=moved.reduce((m,q,i)=>keep[i]?Math.max(m,Math.hypot(q[0]-dense[i][0],q[1]-dense[i][1])):m,0);
  if(shift<.12)return points;
  return dense.map((p,i)=>{
    if(!keep[i])return p;
    const first=i===0||!keep[i-1],last=i===dense.length-1||!keep[i+1],m=moved[i];
    // The ends of a run move half way, so the line leaves the kerb at an angle instead of a step.
    const w=first||last?.5:1;
    return [p[0]+(m[0]-p[0])*w,p[1]+(m[1]-p[1])*w];
  });
}

// The pieces of paving between a sidewalk's outer edge and the wall behind it, where that strip is narrower than `reach`
// and the wall runs along the sidewalk. walks: [{points, half}], walls: [{points}]. Returns quads [[x,z] x4].
export function wallStrips(walls,walks,{reach=3.2,wallHalf=.2,step=STEP}={}){
  const strips=[];
  for(const wall of walls){
    if(!wall.points||wall.points.length<2)continue;
    const dense=densifyNear(wall.points,walks.map(w=>({points:w.points,half:w.half})),{step,reach:reach+4});
    const ends=dense.map((p,i)=>{
      const a=dense[Math.max(0,i-1)],b=dense[Math.min(dense.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.1)return null;
      const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],near=nearestStreet(p,walks);
      if(!near||near.end||Math.abs(near.u[0]*u[0]+near.u[1]*u[1])<PARALLEL)return null;
      const gap=near.d-near.road.half-wallHalf;
      if(gap<.05||gap>reach)return null;
      const n=[(p[0]-near.q[0])/near.d,(p[1]-near.q[1])/near.d];
      // From a little under the walk's edge to the wall's face.
      return [[near.q[0]+n[0]*(near.road.half-.1),near.q[1]+n[1]*(near.road.half-.1)],[p[0]-n[0]*wallHalf,p[1]-n[1]*wallHalf]];
    });
    for(let i=1;i<ends.length;i++){
      const a=ends[i-1],b=ends[i];if(!a||!b)continue;
      strips.push([a[0],a[1],b[1],b[0]]);
    }
  }
  return strips;
}
