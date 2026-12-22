// Spec 0095 (revisão 2): the "finished avenue" rules, first on Eglinton Ave W (the model for the rest of the map, later):
// - its sidewalks are at least SIDEWALK_WIDTH m wide, so a lamp, a signal or a bin fits beside a clear walking band;
// - nothing stands on the carriageway, on a cycle track, on a crosswalk or in the walking band: bins, post boxes, benches,
//   racks, lamps and signal poles move to the sidewalk's edge band on the street side (the furniture zone), sliding along it
//   if a crosswalk is there; what finds no room is left out.
// World metres (x east, z south). Pure: tested in Node.
import {nearSegment} from './geo.js';

export const TIDY_STREETS=new Set(['Eglinton Avenue West','Eglinton Avenue East', // spec 0096: and east to Bayview Ave
  'St Clair Avenue West','St Clair Avenue East']); // spec 0099: and St Clair, two one-way carriageways beside the streetcar
// A one-way piece belongs to a finished avenue only on St Clair (Eglinton's split pieces keep the 0095 rule).
// OSM writes "St. Clair" with a full stop; both spellings count.
export const tidyAvenue=tags=>{const name=tags?.name?.replace(/^St\. /,'St ');return TIDY_STREETS.has(name)&&(tags.oneway!=='yes'||name.startsWith('St Clair'));};
export const SIDEWALK_WIDTH=3.2;
export const REACH=30; // how far from the avenue's centreline the rules apply
const BAND=.45; // furniture sits this far inside the sidewalk's street-side edge
const CROSSING_CLEAR=2.6,CARRIAGEWAY_CLEAR=.45,CYCLE_CLEAR=.35;
const SLIDES=[0,1.5,-1.5,3,-3,4.5,-4.5,6,-6];

const lineDistance=(p,points)=>{let d=Infinity;for(let i=1;i<points.length;i++)d=Math.min(d,nearSegment(p,points[i-1],points[i]));return d;};
// Nearest point of a line, with its direction.
function nearest(p,points){
  let best={d:Infinity};
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz;if(n<1e-6)continue;
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/n)),q=[a[0]+vx*t,a[1]+vz*t],d=Math.hypot(q[0]-p[0],q[1]-p[1]);
    if(d<best.d){const l=Math.sqrt(n);best={d,q,u:[vx/l,vz/l]};}
  }
  return best;
}

// features: the sector's paths ({kind:'path', tags, points}); carHalf(f), walkHalf(f): their half widths.
export function tidyContext(features,{isCar,carHalf,walkHalf}){
  const paths=features.filter(f=>f.kind==='path'&&f.points?.length>1);
  const avenues=paths.filter(f=>isCar(f)&&tidyAvenue(f.tags));
  if(!avenues.length)return null;
  const near=p=>avenues.some(a=>lineDistance(p,a.points)<REACH);
  const cars=paths.filter(isCar).map(f=>({points:f.points,half:carHalf(f)}));
  const cycles=paths.filter(f=>f.tags?.highway==='cycleway').map(f=>({points:f.points,half:walkHalf(f)}));
  const crossings=paths.filter(f=>f.tags?.footway==='crossing').map(f=>f.points);
  const sidewalks=paths.filter(f=>f.tags?.footway==='sidewalk'&&f.points.some(near)).map(f=>({points:f.points,half:walkHalf(f)}));
  return {avenues,near,cars,cycles,crossings,sidewalks};
}

// The avenue's sidewalks, widened to SIDEWALK_WIDTH (a new `width` tag; the outline stays centred on the mapped line).
export function widenSidewalks(walks,avenues){
  if(!avenues?.length)return walks;
  return walks.map(w=>{
    if(w.tags?.footway!=='sidewalk'||!w.points?.length)return w;
    const mid=w.points[Math.floor(w.points.length/2)];
    if(!avenues.some(a=>lineDistance(mid,a.points)<REACH))return w;
    const width=Number.parseFloat(w.tags.width);
    return width>=SIDEWALK_WIDTH?w:{...w,tags:{...w.tags,width:String(SIDEWALK_WIDTH)}};
  });
}

// `trees` ({x, z}): what is `treeClear` m or nearer to a trunk is blocked too (a bench is 1.8 m long).
export function blocked(p,context,{crossingClear=CROSSING_CLEAR,trees=[],treeClear=1.6}={}){
  const {cars,cycles,crossings,sidewalks}=context;
  if(cars.some(r=>lineDistance(p,r.points)<r.half+CARRIAGEWAY_CLEAR))return 'carriageway';
  if(cycles.some(r=>lineDistance(p,r.points)<r.half+CYCLE_CLEAR))return 'cycle track';
  if(crossings.some(c=>lineDistance(p,c)<crossingClear))return 'crosswalk';
  if(trees.some(t=>Math.hypot(t.x-p[0],t.z-p[1])<treeClear))return 'tree';
  // The walking band: the middle of the sidewalk, all but the edge bands.
  if(sidewalks.some(s=>lineDistance(p,s.points)<s.half-BAND*2+.05))return 'walking band';
  return null;
}

// Moves each item ({x, z, …}) that stands where it should not; returns {kept, moved, dropped}.
export function tidyItems(items,context,options={}){
  const kept=[],dropped=[];let moved=0;
  if(!context)return {kept:items,moved,dropped};
  for(const item of items){
    const p=[item.x,item.z];
    if(!context.near(p)||!blocked(p,context,options)){kept.push(item);continue;}
    // The nearest sidewalk's street-side edge band, then slides along it.
    const walk=context.sidewalks.map(s=>({s,n:nearest(p,s.points)})).filter(x=>x.n.d<12).sort((a,b)=>a.n.d-b.n.d)[0];
    let spot=null;
    if(walk){
      const {s,n}=walk,normal=[-n.u[1],n.u[0]];
      const road=context.avenues.map(a=>nearest(n.q,a.points)).sort((a,b)=>a.d-b.d)[0];
      const toward=road?Math.sign((road.q[0]-n.q[0])*normal[0]+(road.q[1]-n.q[1])*normal[1])||1:1;
      // The street side first (the furniture zone), then the building side.
      for(const side of [toward,-toward]){
        for(const slide of SLIDES){
          const q=[n.q[0]+n.u[0]*slide+normal[0]*side*(s.half-BAND),n.q[1]+n.u[1]*slide+normal[1]*side*(s.half-BAND)];
          if(!blocked(q,context,options)){spot=q;break;}
        }
        if(spot)break;
      }
    }
    if(spot){kept.push({...item,x:spot[0],z:spot[1]});moved++;}else dropped.push(item);
  }
  return {kept,moved,dropped};
}
