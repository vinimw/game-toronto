// Spec 0086: streetcar tracks across the whole map. OSM maps each streetcar track as its own `railway=tram` way (one
// way per direction, along the track's centre line). This module is the one place that decides how they look:
//   - two steel rails at Toronto gauge on every tram way, with mitred joins so a bend leaves no wedge gap;
//   - a concrete track bed only where the track runs outside every car road (St Clair's own right of way, a median);
//     on a street the rails lie flat in the asphalt;
//   - the private `highway=service` ways that OSM draws on top of those tracks (St Clair West) are not streets:
//     they get no kerbs, sidewalks, lane paint or traffic;
//   - lane paint and kerbs keep clear of the rails (the track owns that strip of the street).
// The gauge is real (1495 mm between rail centres); the bed width is an estimate.
import {nearSegment} from './geo.js';

export const RAIL_OFFSET=.7475; // rail centre to track centre
export const RAIL_HALF=.045;    // half the rail head
export const BED_HALF=1.4;      // half-width of the concrete bed round one track
export const PAINT_CLEAR=1.5;   // lane paint stops this far from a track centre line
export const KERB_CLEAR=1.1;    // kerbs and kerb returns stop this far from a track centre line
export const ROW_MARGIN=1.4;    // a carriageway edge keeps this far from the nearest track centre (rail 0.75 + kerb and a margin)

export const isTram=rail=>rail?.railway==='tram'&&!(rail.bridge&&rail.bridge!=='no')&&!(rail.tunnel&&rail.tunnel!=='no');
export const tramWays=rails=>(rails??[]).filter(isTram);

const distance=(p,line)=>{let best=Infinity;for(let i=1;i<line.length;i++)best=Math.min(best,nearSegment(p,line[i-1],line[i]));return best;};
const boxOf=(points,pad)=>{const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);return [Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad];};
const inBox=([x,z],[w,n,e,s])=>x>=w&&x<=e&&z>=n&&z<=s;

// Tram ways wrapped in a lookup: `near(p,range)` is true when p ([x,z] or {x,z}) is within `range` m of a track centre line.
export function trackIndex(trams){
  const items=trams.filter(t=>t.points?.length>1).map(t=>({points:t.points,box:boxOf(t.points,12)}));
  const pt=p=>Array.isArray(p)?p:[p.x,p.z];
  const measure=p=>{const q=pt(p);let d=Infinity;for(const t of items)if(inBox(q,t.box))d=Math.min(d,distance(q,t.points));return d;};
  return {items,empty:!items.length,distance:measure,near:(p,range)=>measure(p)<range};
}

// A way that is only a streetcar track drawn as a road: a service way whose every vertex and every segment middle lies
// on a tram way. Returns the set of their OSM ids, to leave out of the street network.
export function trackRoadIds(roads,trams){
  const ids=new Set();if(!trams.length)return ids;
  const index=trackIndex(trams);
  for(const road of roads){
    const t=road.tags??road;if(t.highway!=='service'||t.service==='parking_aisle')continue;
    const points=road.points;if(!points||points.length<2)continue;
    const samples=[...points,...points.slice(1).map((b,i)=>[(b[0]+points[i][0])/2,(b[1]+points[i][1])/2])];
    if(samples.every(p=>index.near(p,2.2)))ids.add(road.osmId);
  }
  return ids;
}

// Where a one-way carriageway runs beside a streetcar right of way (St Clair West, Spadina Ave) the generic road width
// (10 m a way) covers the tracks. Returns the half-width that leaves the right of way free, or null when the road is not
// one of those: two-way streets carry their tracks in the lanes, so they keep their width. Only the stretches that run
// parallel to a track (within 17 degrees) and lie 3 m or more off its centre line count, so a street that merely crosses
// the tracks is never narrowed.
export function carriagewayHalf(road,half,trams,{margin=ROW_MARGIN,floor=2.6}={}){
  const tags=road.tags??road;if(tags.oneway!=='yes'||!trams.length)return null;
  const points=road.points;if(!points||points.length<2)return null;
  const gaps=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=Math.max(1,Math.ceil(l/3));
    for(let k=0;k<=n;k++){
      const p=[a[0]+u[0]*l*k/n,a[1]+u[1]*l*k/n];let best=null;
      for(const t of trams)for(let j=1;j<t.points.length;j++){
        const d=nearSegment(p,t.points[j-1],t.points[j]);
        if(d<(best?.d??Infinity)){const tl=Math.hypot(t.points[j][0]-t.points[j-1][0],t.points[j][1]-t.points[j-1][1])||1;
          best={d,cross:Math.abs(u[0]*(t.points[j][1]-t.points[j-1][1])-u[1]*(t.points[j][0]-t.points[j-1][0]))/tl};}
      }
      if(best&&best.cross<.3&&best.d>=3&&best.d<=half+1.5)gaps.push(best.d);
    }
  }
  if(gaps.length<3)return null;
  const next=Math.max(floor,Math.min(...gaps)-margin);
  return next<half-.2?next:null;
}

// The offset of a polyline: every vertex moves along the mitre of its two segments (clamped so a sharp bend cannot spike).
export function offsetLine(points,offset){
  const out=[];
  for(let i=0;i<points.length;i++){
    const normals=[];
    for(const [a,b] of [[points[i-1],points[i]],[points[i],points[i+1]]]){
      if(!a||!b)continue;const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;normals.push([-(b[1]-a[1])/l,(b[0]-a[0])/l]);
    }
    if(!normals.length)continue;
    let n=normals[0];
    if(normals.length===2){
      const sx=normals[0][0]+normals[1][0],sz=normals[0][1]+normals[1][1],sl=Math.hypot(sx,sz);
      if(sl>1e-3){const m=[sx/sl,sz/sl],cos=Math.max(m[0]*normals[0][0]+m[1]*normals[0][1],.5);n=[m[0]/cos,m[1]/cos];}
    }
    out.push([points[i][0]+n[0]*offset,points[i][1]+n[1]*offset]);
  }
  return out;
}
// A flat ribbon between offsets `lo` and `hi` from the line, at height y.
export function ribbon(batch,points,lo,hi,y,color){
  const a=offsetLine(points,lo),b=offsetLine(points,hi);
  const p=q=>[q[0],y,q[1]];
  for(let i=1;i<a.length;i++)batch.quad(p(a[i-1]),p(a[i]),p(b[i]),p(b[i-1]),color,[0,1,0]);
}
// The line cut into pieces of about `step` metres.
export function cut(points,step=2){
  const out=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
    const n=Math.ceil(l/step);
    for(let j=0;j<n;j++)out.push([[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n],[a[0]+(b[0]-a[0])*(j+1)/n,a[1]+(b[1]-a[1])*(j+1)/n]]);
  }
  return out;
}

// Draws the tracks of one sector into `batch` (draped on the ground by the caller). `freeSpace(p)` is the room in metres
// between p and the nearest car road's edge (0 on a carriageway). The bed is one smooth ribbon of constant width along each
// stretch of track that lies off the carriageways (a width that followed the room left stepped at every metre).
export function buildTracks(batch,trams,{freeSpace,rail,bed,railY=.045,bedY=.03}){
  for(const tram of trams){
    const line=tram.points;if(!line||line.length<2)continue;
    for(const o of [-RAIL_OFFSET,RAIL_OFFSET])ribbon(batch,line,o-RAIL_HALF,o+RAIL_HALF,railY,rail);
    let run=[];
    const flush=()=>{if(run.length>2&&Math.hypot(run.at(-1)[0]-run[0][0],run.at(-1)[1]-run[0][1])>=3)ribbon(batch,run,-BED_HALF,BED_HALF,bedY,bed);run=[];};
    for(const [a,b] of cut(line,1)){
      if(freeSpace([(a[0]+b[0])/2,(a[1]+b[1])/2])<=.3){flush();continue;}
      if(!run.length)run.push(a);
      run.push(b);
    }
    flush();
  }
}

// Spec 0087: where a surface track simply stops inside a sector, the line goes underground (St Clair West's streetcar
// station: OSM maps the rest as `tunnel=yes`, which the game does not draw). Returns one portal for each such stop:
// `x, z` the middle of the mouth, `yaw` the direction the track runs into the ground, `width` the clear opening.
// A stop within 0.3 m of the sector edge belongs to the next sector's file; a stop that meets another tram way is a junction.
export function portals(trams,[w,n,e,s],{edge=.3,join=1}={}){
  const ends=[];
  for(const tram of trams){
    const p=tram.points;if(!p||p.length<2)continue;
    for(const [point,next] of [[p[0],p[1]],[p.at(-1),p.at(-2)]]){
      const onEdge=point[0]<=w+edge||point[0]>=e-edge||point[1]<=n+edge||point[1]>=s-edge;
      if(onEdge)continue;
      const l=Math.hypot(point[0]-next[0],point[1]-next[1])||1;
      ends.push({point,id:tram.osmId,dir:[(point[0]-next[0])/l,(point[1]-next[1])/l]}); // pointing out of the line, into the ground
    }
  }
  const free=ends.filter(a=>!trams.some(t=>t.osmId!==a.id&&t.points.some((q,i)=>i&&nearSegment(a.point,t.points[i-1],q)<join)));
  const out=[],used=new Set();
  free.forEach((a,i)=>{
    if(used.has(i))return;
    const mates=free.map((b,j)=>[b,j]).filter(([b,j])=>j!==i&&!used.has(j)&&Math.hypot(b.point[0]-a.point[0],b.point[1]-a.point[1])<7&&b.dir[0]*a.dir[0]+b.dir[1]*a.dir[1]>.8);
    const group=[a,...mates.map(([b])=>b)];used.add(i);mates.forEach(([,j])=>used.add(j));
    const x=group.reduce((t,g)=>t+g.point[0],0)/group.length,z=group.reduce((t,g)=>t+g.point[1],0)/group.length;
    const dx=group.reduce((t,g)=>t+g.dir[0],0),dz=group.reduce((t,g)=>t+g.dir[1],0),l=Math.hypot(dx,dz)||1;
    const u=[dx/l,dz/l],across=g=>Math.abs((g.point[0]-x)*-u[1]+(g.point[1]-z)*u[0]);
    out.push({x,z,yaw:Math.atan2(-u[1],u[0]),width:2*Math.max(...group.map(across))+3.6,tracks:group.length});
  });
  return out;
}
