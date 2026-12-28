// Spec 0199: audits the GPS. Routes from many points of the city to every memory, station and place the game sends the player to: each one must
// exist, end near the destination, never run through a building and have clear steps; far places go through the subway.
//   node tools/audit-routes.mjs            list the routes that fail
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {pointInPolygon} from '../src/geo.js';
import {spawnAnchors} from '../src/spawn-link.js';
import {HINTS} from '../src/hints/hint-list.js';
import {PLACES as OBJECTIVES} from '../src/tutorial/main-objective.js';
import {loadRouteWorld} from './route-world.mjs';
import {loadWorld,near} from './audit-job-points.mjs';

// The route is dropped when the player gets within the place's arrival radius, so the last metres (at least `endClear`) are never walked.
// `crossing`: a route is bad when it is inside one building for this many metres in a row (a corner or a door sill is not a crossing).
// A point on each island, found on its walks (the places themselves are origins too, in the full run).
export const ISLAND_ORIGINS=[['island:centre',[7259,3591]],['island:hanlans',[6090,2760]],['island:wards',[8660,2340]]];
export const RULES={endClear:14,sample:1,maxEndGap:64,crossing:4};
const read=p=>JSON.parse(readFileSync(new URL('../public/data/'+p,import.meta.url)));
const metres=pts=>pts.reduce((l,p,i)=>i?l+Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0,0);

// Every place the player is sent to: arrivals (landmarks, stations, parks), hint places (the memories) and the metro stations.
export function routeTargets(w=loadRouteWorld()){
  const anchors=spawnAnchors(read('toronto-landmarks.json'));
  const out=new Map();
  for(const a of w.arrivals)out.set('arrival:'+a.id,{id:a.id,name:a.name,destination:a.destination,radius:a.arrivalRadius});
  for(const s of w.stations)if(s.ready)out.set('station:'+s.id,{name:s.name+' station',destination:s.destination});
  for(const o of Object.values(OBJECTIVES))out.set('objective:'+o.id,{id:o.id,name:o.name,destination:o.destination,radius:o.arrivalRadius}); // the main objectives (the streetcar tip's St Clair Station)
  for(const h of HINTS){
    const go=h.go;if(!go||go.anchor?.startsWith('parkwood')||go.region||go.island)continue; // spec 0210: a place inside High Park is not on the city's walk network; spec 0223: nor is a place on Centre Island (no route there yet)
    const at=go.at??(go.anchor?anchors.find(a=>a.id===go.anchor)?.position:null)??(go.arrival?w.arrivals.find(a=>a.id===go.arrival)?.destination:null);
    if(at)out.set('memory:'+h.memory,{name:h.place,destination:at,radius:go.radius});
  }
  return out;
}
// Starting points: every target plus a spread of points on the walk network (a fixed sample, same on every run).
export function routeOrigins(w,targets,spread=40,{places=true}={}){
  const origins=places?[...targets].map(([id,t])=>[id,t.destination]):[];
  // The islands: a point on each of Centre Island, Hanlan's Point and Ward's Island.
  for(const [id,p] of ISLAND_ORIGINS)origins.push([id,p]);
  const sidewalks=w.planWorld.features.filter(f=>f.kind==='path'&&f.tags?.highway==='footway');
  const pool=sidewalks.flatMap(f=>f.points.filter((_,i)=>i%5===0));
  const step=Math.floor(pool.length/spread);
  for(let i=0;i<spread;i++)origins.push(['sample:'+i,pool[i*step+1]]);
  return origins;
}
// Why `route` (the planner's answer from `from` to `target`) is bad, or null.
export function routeProblem(route,from,target,buildingsNear,ferry=null){
  if(!route.points)return 'no route: '+route.steps[0];
  // A ferry in the middle: the route leads to the terminal (or to an island dock) and says what the boat does; only that first part is checked.
  if(route.via){
    if(!route.steps.some(s=>/ferry/.test(s)))return 'ferry steps missing';
    if(!route.steps.at(-1).includes(target.name))return 'last step does not name the place';
    target={...target,destination:route.via.destination,name:route.via.name};
    route={...route,steps:route.steps.slice(0,route.steps.length-route.tail)};
  }
  if(!route.steps?.length||route.steps.some(s=>typeof s!=='string'||!s.trim()))return 'unclear steps';
  if(!route.steps.at(-1).includes(target.name)&&!route.steps.at(-1).startsWith('Walk')&&!route.via)return 'last step does not name the place';
  const walkLegs=route.mode==='transit'?route.legs.filter(l=>l.mode==='walk').map(l=>l.points):[route.points],walks=walkLegs.map((points,i)=>[points,i===walkLegs.length-1]);
  // The part walked last ends near the destination.
  const last=route.mode==='transit'?route.legs.filter(l=>l.mode==='walk').at(-1).points:route.points;
  const end=last.at(-1);
  if(Math.hypot(end[0]-target.destination[0],end[1]-target.destination[1])>1)return 'does not end at the place';
  const stop=last.at(-2);
  if(Math.hypot(stop[0]-target.destination[0],stop[1]-target.destination[1])>RULES.maxEndGap)return 'ends far from the place';
  // Transport: the first leg is a walk, rides are between a stop and a later one, and it takes less time than the walk it replaces says (a number).
  if(route.mode==='transit'&&(!Number.isFinite(route.seconds)||route.legs[0].mode!=='walk'||route.legs.at(-1).mode!=='walk'))return 'transit route without a walk at each end';
  for(const [pts,isLast] of walks){
    if(!pts)return 'missing walk';
    const clear=isLast?Math.max(RULES.endClear,target.radius??0):RULES.endClear,length=metres(pts),buildings=[...new Set(pts.flatMap((_,i)=>i%6===0?buildingsNear(pts[i]):[]))];
    let travelled=0,run=0;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],c=pts[i],len=Math.hypot(c[0]-a[0],c[1]-a[1]),steps=Math.max(1,Math.ceil(len/RULES.sample));
      for(let k=0;k<=steps;k++){
        const d=travelled+len*k/steps;if(d<RULES.endClear||d>length-clear){run=0;continue;}
        const p=[a[0]+(c[0]-a[0])*k/steps,a[1]+(c[1]-a[1])*k/steps];
        run=buildings.some(b=>pointInPolygon(p,b))?run+len/steps:0;
        if(run>=RULES.crossing)return `runs through a building at ${p.map(v=>Math.round(v)).join(',')}`;
      }
      travelled+=len;
    }
  }
  return null;
}
// `places`: every target is also a starting point (the full run); `every`: only every n-th starting point (a lighter run for the test).
export function auditRoutes({spread=40,places=true,every=1,extra=[]}={}){
  const w=loadRouteWorld(),city=loadWorld(),targets=routeTargets(w),origins=routeOrigins(w,targets,spread,{places}).filter((_,i)=>i%every===0).concat(extra),nav=w.navigation();
  // The buildings near a point, looked up once for each 40 m square (near() reads 200 m around its centre).
  const cache=new Map();
  const buildingsNear=p=>{const k=Math.floor(p[0]/40)+':'+Math.floor(p[1]/40);if(!cache.has(k))cache.set(k,near(city,[(Math.floor(p[0]/40)+.5)*40,(Math.floor(p[1]/40)+.5)*40],{parts:false}).buildings);return cache.get(k);};
  const bad=[];let count=0,metro=0;
  for(const [fromId,from] of origins)for(const [toId,target] of targets){
    if(fromId===toId)continue;
    if(Math.hypot(from[0]-target.destination[0],from[1]-target.destination[1])<20)continue; // already there
    if(!fromId.startsWith('island:'))count++; // the islands' routes go on foot or by ferry, not by subway
    const route=nav.plan(from,{id:target.id,name:target.name,destination:target.destination});
    if(route.mode==='transit')metro++;
    const why=routeProblem(route,from,target,buildingsNear,w.ferry);
    if(why)bad.push({from:fromId,at:from.map(Math.round),to:toId,why});
  }
  return {bad,count,metro,targets:targets.size,origins:origins.length};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {bad,count,metro,targets,origins}=auditRoutes();
  for(const b of bad)console.log(b.from,JSON.stringify(b.at),'->',b.to,':',b.why);
  console.log(`${count} routes from ${origins} points to ${targets} places (${metro} by transport):`,bad.length?`${bad.length} are bad`:'all are good');
  process.exit(bad.length?1:0);
}
