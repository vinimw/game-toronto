// Spec 0205: how many mapped sidewalks conformSidewalk moves, and the largest shift.
//   node tools/review/street-edges-survey.mjs
import fs from 'node:fs';
import {roadHalf,walkHalf,isCarRoad} from '../../src/toronto-street-art.js';
import {conformSidewalk} from '../../src/street-edges.js';
const dir='public/data/toronto-context/';
let walks=0,changed=0,worst=[];const bySector={};
for(const f of fs.readdirSync(dir)){const d=JSON.parse(fs.readFileSync(dir+f));
 const cars=d.roads.map(r=>({kind:'path',tags:r,points:r.points})).filter(r=>isCarRoad(r)&&r.tags.highway!=='service').map(r=>({points:r.points,half:roadHalf(r)}));
 for(const w of d.walks){if(w.footway!=='sidewalk')continue;walks++;
  const feat={kind:'path',tags:w,points:w.points};const out=conformSidewalk(w.points,walkHalf(feat),cars);
  if(out!==w.points){changed++;bySector[f]=(bySector[f]??0)+1;
   // max shift: distance of each new vertex to the old polyline
   let m=0;for(const p of out){let b=1e9;for(let i=1;i<w.points.length;i++){const a=w.points[i-1],c=w.points[i],vx=c[0]-a[0],vz=c[1]-a[1],n=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/n));b=Math.min(b,Math.hypot(p[0]-a[0]-vx*t,p[1]-a[1]-vz*t));}m=Math.max(m,b);}
   worst.push([m,f,w.osmId]);}}}
worst.sort((a,b)=>b[0]-a[0]);
console.log({walks,changed},worst.slice(0,8).map(x=>x.map(v=>typeof v==='number'?+v.toFixed(2):v).join(' ')));
