// Spec 0183: audits where the delivery points stand. A pickup or drop-off must be on walkable pavement the player can reach on foot: never inside a
// building (or hard against one), on a subway entrance, at a bus stop or on the streetcar's right of way, nor in the middle of the roadway.
// It uses the map data the game streams (the toronto-context sectors, the corridor stations' entrances, the streetcar axis).
//   node tools/audit-job-points.mjs            list the points that fail
//   node tools/audit-job-points.mjs --suggest  also suggest a nearby valid spot for each (to copy into src/job-points.js)
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {pointInPolygon,nearSegment} from '../src/geo.js';
import {spawnAnchors} from '../src/spawn-link.js';
import {JOB_POINTS,resolvePoint} from '../src/job-points.js';
import {JOB_ROUTES} from '../src/job-routes.js';
import {createMapNavigation} from '../src/map-navigation.js';

const read=p=>JSON.parse(readFileSync(new URL('../public/data/'+p,import.meta.url)));
export const RULES={buildingMargin:2.2,stopClear:9,entranceClear:11,axisClear:7.5,walkReach:3.2,verge:5.5};
// Half widths of the drawn carriageway by street class (src/visual-settings.js widths, halved).
const HALF={primary:6,trunk:7,secondary:5,tertiary:4.5,residential:3.5,unclassified:3.5,living_street:2.5,service:2};

export function loadWorld(){
  const city=read('toronto-city.osm.json'),sectors=new Map();
  const sector=(ix,iz)=>{const k=ix+'_'+iz;if(!sectors.has(k)){const f=`toronto-context/toronto_${ix}_${iz}.json`;sectors.set(k,existsSync(new URL('../public/data/'+f,import.meta.url))?read(f):null);}return sectors.get(k);};
  const entrances=city.corridorStations.flatMap(s=>s.entrances.map(e=>e.position));
  const line=read('toronto-streetcar.json').axis;
  return {city,sector,entrances,axis:line};
}
// Canopies (building=roof) and open shelters are roofs over a walk, not walls.
export const solid=b=>b.tags?.building!=='roof'&&b.tags?.amenity!=='shelter';
// What is near [x,z]: the 3×3 sectors around it.
export function near(world,[x,z],{parts=true}={}){
  const ix=Math.floor(x/200),iz=Math.floor(z/200),out={buildings:[],roads:[],walks:[],stops:[]};
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
    const s=world.sector(i,j);if(!s)continue;
    out.buildings.push(...(s.buildings??[]).filter(solid).map(b=>b.points),...(parts?(s.parts??[]):[]).map(b=>b.points));
    out.roads.push(...(s.roads??[]));out.walks.push(...(s.walks??[]));
    out.stops.push(...(s.points??[]).filter(p=>p.type==='bus_stop'||p.type==='subway_entrance').map(p=>[p.x,p.z]));
  }
  // The High Park box is not in the sectors: its buildings, streets and paths are in toronto-city.osm.json.
  for(const f of world.city.features){
    if(!f.points?.some(p=>Math.hypot(p[0]-x,p[1]-z)<200))continue;
    if(f.kind==='building'&&solid(f))out.buildings.push(f.points);
    else if(f.kind==='path'){const h=f.tags?.highway;if(HALF[h])out.roads.push({highway:h,points:f.points});else if(h)out.walks.push({points:f.points});}
  }
  return out;
}
const distToLine=(p,points)=>{let d=Infinity;for(let i=1;i<points.length;i++)d=Math.min(d,nearSegment(p,points[i-1],points[i]));return d;};
const polygonEdge=(p,points)=>{let d=Infinity;for(let i=0;i<points.length;i++)d=Math.min(d,nearSegment(p,points[i],points[(i+1)%points.length]));return d;};

// Reasons the spot is not a good place (empty array: fine).
export function problems(world,p,local=near(world,p)){
  const why=[];
  for(const b of local.buildings){
    if(pointInPolygon(p,b)){why.push('inside a building');break;}
    if(polygonEdge(p,b)<RULES.buildingMargin){why.push('against a building');break;}
  }
  if(local.stops.some(s=>Math.hypot(s[0]-p[0],s[1]-p[1])<RULES.stopClear))why.push('at a bus stop or a subway entrance');
  if(world.entrances.some(s=>Math.hypot(s[0]-p[0],s[1]-p[1])<RULES.entranceClear))why.push('on a station entrance');
  if(distToLine(p,world.axis)<RULES.axisClear)why.push('on the streetcar right of way');
  let road=false,verge=false;
  for(const r of local.roads){
    const half=HALF[r.highway];if(!half)continue;
    const d=distToLine(p,r.points);
    if(d<half&&r.highway!=='service')road=true;else if(r.highway==='service'&&d<1.2)road=true;
    if(d>=half&&d<=half+RULES.verge)verge=true;
  }
  if(road)why.push('in the roadway');
  const walk=local.walks.some(w=>distToLine(p,w.points)<=RULES.walkReach);
  if(!walk&&!verge&&!why.length)why.push('not on a sidewalk or path');
  return why;
}
// The nearest valid spot to `p` (1 m grid, up to `reach` m), keeping a spot on a walk or the verge of a street.
export function nearestValid(world,p,reach=90){
  const local=near(world,p);let best=null;
  for(let r=0;r<=reach;r++){
    for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
      const q=[Math.round((p[0]+dx)*10)/10,Math.round((p[1]+dz)*10)/10];if(problems(world,q,local).length)continue;
      const d=Math.hypot(dx,dz);if(!best||d<best.d)best={q,d};
    }
    if(best&&r>best.d+1)break;
  }
  return best?{at:[Math.round(best.q[0]*10)/10,Math.round(best.q[1]*10)/10],moved:Math.round(best.d)}:null;
}
export function auditJobPoints(){
  const world=loadWorld(),anchors=spawnAnchors(read('toronto-landmarks.json')),stations=world.city.corridorStations.map(s=>({id:s.id,destination:s.destination}));
  return JOB_POINTS.map(point=>{const at=resolvePoint(point,{anchors,stations});return {point,at,why:at?problems(world,at):['cannot be resolved'],world};});
}
// The GPS route of every delivery (pickup -> drop-off, both ways, old and new points) and from each point to a few others: the path the game's
// planner draws must exist, never run through a building (the first and last 14 m are the join to the walk network).
export const ROUTE_RULES={endClear:14,sample:2};
// The pairs of `routes` ({from:{to:metres}}) whose GPS route is bad: [{from,to,why}].
export function badRoutes(routes){
  const world=loadWorld(),overview=read('toronto-overview.json');
  const nav=createMapNavigation({bbox:world.city.bbox,features:world.city.features,city:{sectors:world.city.sectors,overview}},[]);
  const anchors=spawnAnchors(read('toronto-landmarks.json')),stations=world.city.corridorStations.map(s=>({id:s.id,destination:s.destination}));
  const at=Object.fromEntries(JOB_POINTS.map(p=>[p.id,resolvePoint(p,{anchors,stations})]));
  const pairs=[];
  for(const [from,row] of Object.entries(routes))for(const to of Object.keys(row))pairs.push([from,to]);
  const bad=[];
  for(const [from,to] of pairs){
    const route=nav.plan(at[from],{name:to,destination:at[to]});
    if(!route.points){bad.push({from,to,why:'no walking route'});continue;}
    const pts=route.points;
    const buildings=[...new Set(pts.flatMap((_,i)=>i%6===0?near(world,pts[i],{parts:false}).buildings:[]))];
    const length=pts.reduce((l,p,i)=>i?l+Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0,0);
    let travelled=0,hit=null;
    for(let i=1;i<pts.length&&!hit;i++){
      const a=pts[i-1],c=pts[i],len=Math.hypot(c[0]-a[0],c[1]-a[1]),steps=Math.max(1,Math.ceil(len/ROUTE_RULES.sample));
      for(let k=0;k<=steps;k++){
        const d=travelled+len*k/steps;if(d<ROUTE_RULES.endClear||d>length-ROUTE_RULES.endClear)continue;
        const p=[a[0]+(c[0]-a[0])*k/steps,a[1]+(c[1]-a[1])*k/steps];
        if(buildings.some(b=>pointInPolygon(p,b))){hit=p;break;}
      }
      travelled+=len;
    }
    if(hit)bad.push({from,to,why:`runs through a building at ${hit.map(v=>Math.round(v)).join(',')}`});
  }
  return {bad,count:pairs.length};
}
export const auditJobRoutes=()=>badRoutes(JOB_ROUTES);
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--routes')){
    const {bad,count}=auditJobRoutes();
    for(const b of bad)console.log(b.from,'->',b.to,b.why);
    console.log(bad.length?`${bad.length} of ${count} delivery routes are bad`:`all ${count} delivery routes are walkable`);
    process.exit(bad.length?1:0);
  }
  const bad=auditJobPoints().filter(r=>r.why.length);
  for(const r of bad){
    const fix=process.argv.includes('--suggest')?nearestValid(r.world,r.at):null;
    console.log(r.point.id.padEnd(30),JSON.stringify(r.at),r.why.join(', '),fix?`-> ${JSON.stringify(fix.at)} (${fix.moved} m)`:'');
  }
  console.log(bad.length?`${bad.length} of ${JOB_POINTS.length} delivery points are in bad places`:'all delivery points are on walkable pavement');
  process.exit(bad.length?1:0);
}
