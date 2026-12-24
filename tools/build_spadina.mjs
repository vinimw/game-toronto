// Spec 0138: Spadina Ave's cars and its 510 streetcar. Derives public/data/toronto-spadina.json from the city sectors already in the repository (OSM):
//   drives     the avenue's carriageways from Bloor St to Queens Quay (src/toronto-traffic.js `spadinaTrafficPlan`)
//   route      the track a streetcar runs over: out of the tunnel north of Sussex Ave, down to Queens Quay, round the Queens Quay Loop and back
//   axis       the middle line of the two tracks, north to south
//   platforms, gaps, tunnels   along the axis (src/streetcar-line.js `createLine`)
// Run it again whenever the sectors are imported.
//   node tools/build_spadina.mjs [--check]
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {polyline,TUNNEL} from '../src/streetcar-line.js';
import {carriagewayHalf,tramWays} from '../src/streetcar.js';
import {roadHalf} from '../src/toronto-street-art.js';

const root=new URL('../',import.meta.url),OUT='public/data/toronto-spadina.json',ORIGIN={lat:43.65235,lon:-79.465};
const STREETS=['Spadina Avenue','Spadina Crescent'],TRACK=1.75,STEP=5;
const BOX=[4900,-1700,6000,1700];                                    // the avenue, local metres
const SOUTHBOUND=[4976.94,-1488.93],LOOP=[5893.62,1552.44],NORTHBOUND=[4989.32,-1469]; // OSM: the tracks leave the tunnel, pass the loop, enter it again
const PORTAL_Z=-1469,ROAD_END=1606;                                  // the portal; the carriageways stop short of the crossing with Queens Quay
const PLATFORMS=['toronto-chinatown','toronto-v4','toronto-waterfront']; // the archives that hold the platforms
const CROSSES=new Set(['primary','secondary','tertiary','residential','unclassified','service','living_street']);
const r2=points=>points.map(p=>p.map(v=>Math.round(v*100)/100));
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const inBox=([x,z])=>x>BOX[0]&&x<BOX[2]&&z>BOX[1]&&z<BOX[3];

// Tram ways are one-way in OSM, and cut at the sector borders. The shortest way along them from `start` to `goal`; a way that begins in the
// middle of another one (a switch) splits it.
export function followTracks(ways,start,goal,join=.6){
  const ends=ways.flatMap(w=>[w.points[0],w.points.at(-1)]),pieces=[];
  for(const w of ways){
    let from=0;
    for(let i=1;i<w.points.length;i++)if(i===w.points.length-1||ends.some(e=>gap(e,w.points[i])<.3)){pieces.push(w.points.slice(from,i+1));from=i;}
  }
  const seen=new Set(),open=[{p:start,cost:0,path:[]}];
  while(open.length){
    open.sort((a,b)=>a.cost-b.cost);const node=open.shift(),key=node.p.map(Math.round).join();
    if(gap(node.p,goal)<join)return node.path.reduce((line,p)=>line.concat(p.slice(line.length?1:0)),[]);
    if(seen.has(key))continue;seen.add(key);
    for(const p of pieces)if(gap(p[0],node.p)<join)open.push({p:p.at(-1),cost:node.cost+polyline(p).length,path:[...node.path,p]});
  }
  throw new Error(`No track from ${start} to ${goal}`);
}
const project=(lat,lon)=>[(lon-ORIGIN.lon)*111320*Math.cos(ORIGIN.lat*Math.PI/180),-(lat-ORIGIN.lat)*111320];

export async function buildSpadina(){
  const folder=new URL('public/data/toronto-context/',root),trams=[],roads=[],walks=[],drives=[];
  for(const file of (await readdir(folder)).sort()){
    const [,col,row]=file.match(/toronto_(-?\d+)_(-?\d+)\.json/)??[];if(!col||+col*200>BOX[2]||+col*200+200<BOX[0]||+row*200>BOX[3]||+row*200+200<BOX[1])continue;
    const body=JSON.parse(await readFile(new URL(file,folder)));
    trams.push(...(body.rails??[]).filter(r=>r.railway==='tram'));roads.push(...body.roads);walks.push(...body.walks);
    // The carriageways as wide as src/toronto-corridor.js draws them beside the tracks, so the cars keep to the asphalt.
    for(const {osmId,points,...road} of body.roads){
      if(!STREETS.includes(road.name)||road.highway!=='primary'||!points.every(p=>inBox(p)&&p[1]<ROAD_END))continue;
      const tags=Object.fromEntries(Object.entries(road).filter(([k])=>!k.startsWith('inventory')));
      const half=carriagewayHalf({tags,points},roadHalf({kind:'path',tags}),tramWays(body.rails));
      drives.push({osmId,tags:half?{...tags,width:String(Math.round(half*200)/100)}:tags,points});
    }
  }
  const down=followTracks(trams,SOUTHBOUND,LOOP),up=followTracks(trams,LOOP,NORTHBOUND);
  // ---- The axis: halfway between the two tracks. Round Spadina Crescent they part, and it runs straight from one side to the other. ----
  const south=polyline(down),north=polyline(up),middle=[];
  const last=south.project([5857.88,1532.62]).s; // past the loop's switch the tracks are no pair
  for(let s=0;s<=last;s+=STEP){
    const p=south.at(s),q=north.project([p.x,p.z]);if(q.d>4.6)continue;
    const r=north.at(q.s);middle.push([(p.x+r.x)/2,(p.z+r.z)/2]);
  }
  // The rails of the ramp and the tunnel are drawn straight (src/streetcar-tunnel.js), on from the portal.
  const at=polyline(middle),portal=at.project([(SOUTHBOUND[0]+NORTHBOUND[0])/2+4,PORTAL_Z]),top=at.at(portal.s+TUNNEL.length),mouth=at.at(portal.s);
  const l=Math.hypot(top.x-mouth.x,top.z-mouth.z),u=[(top.x-mouth.x)/l,(top.z-mouth.z)/l],under=TUNNEL.inside+2;
  const axisPoints=[[mouth.x-u[0]*under,mouth.z-u[1]*under],[mouth.x,mouth.z],...middle.filter(p=>at.project(p).s>portal.s+1)];
  const axis=polyline(axisPoints),zero=axis.project([mouth.x,mouth.z]).s,rampEnd=zero+TUNNEL.length;
  // ---- The route: on the ramp and in the tunnel at the drawn rails, then eased onto the mapped tracks over 12 m. ----
  const lay=(points,side)=>{
    const line=polyline(points),out=[];
    for(let s=0;s<rampEnd;s+=STEP){const p=axis.at(s,side*TRACK);out.push([p.x,p.z]);}
    const from=axis.at(rampEnd,side*TRACK),clear=line.project([from.x,from.z]).s;
    out.push([from.x,from.z]);
    return [out,points.filter(p=>{const q=line.project(p).s;return side>0?q>clear+12:q<clear-12;})];
  };
  const [rampDown,streetDown]=lay(down,1),[rampUp,streetUp]=lay(up,-1);
  const route=[];for(const p of [...rampDown,...streetDown,...streetUp,...rampUp.reverse()])if(!route.length||gap(p,route.at(-1))>.3)route.push(p);
  // ---- Platforms (OSM outlines), by the side of the axis they stand on ----
  const platforms=new Map();
  for(const name of PLATFORMS){
    const {elements}=JSON.parse(gunzipSync(await readFile(new URL(`tools/data/${name}.osm-source.json.gz`,root))));
    const nodes=new Map(elements.filter(e=>e.type==='node').map(e=>[e.id,e]));
    for(const e of elements){
      if(e.type!=='way'||e.tags?.railway!=='platform'||platforms.has(e.id)||!e.nodes.every(n=>nodes.has(n)))continue;
      const ring=e.nodes.map(n=>project(nodes.get(n).lat,nodes.get(n).lon));if(!ring.every(inBox))continue;
      const spots=ring.map(p=>axis.project(p)),r=spots.map(q=>q.r),s=spots.map(q=>q.s);
      const side=Math.sign(r.reduce((a,b)=>a+b,0)),near=Math.min(...r.map(Math.abs)),far=Math.max(...r.map(Math.abs));
      if(!r.every(v=>v*side>0)||near<2||far>8||Math.max(...s)-Math.min(...s)<20)continue; // not beside these tracks
      platforms.set(e.id,{osmId:e.id,name:e.tags.name,ref:e.tags.ref,direction:side>0?'east':'west',s:[Math.min(...s),Math.max(...s)].map(v=>Math.round(v*100)/100),r:[near,far].map(v=>Math.round(v*100)/100)});
    }
  }
  // ---- Where streets and crosswalks cross the tracks: [s from, s to] ----
  const cuts=[];
  for(const w of [...roads.filter(r=>CROSSES.has(r.highway)&&!STREETS.includes(r.name)),...walks.filter(w=>w.footway==='crossing')]){
    if(!w.points.some(inBox))continue;
    const hit=[];for(let i=1;i<w.points.length;i++)for(let k=0;k<=20;k++){const a=w.points[i-1],b=w.points[i],q=axis.project([a[0]+(b[0]-a[0])*k/20,a[1]+(b[1]-a[1])*k/20]);if(q.d<4)hit.push(q.s);}
    if(!hit.length||Math.max(...hit)-Math.min(...hit)>40)continue; // the last: a private way drawn along the tracks
    const reach=!w.highway||w.footway?2.2:w.highway==='service'?4.5:['primary','secondary','tertiary'].includes(w.highway)?7.5:5.5;
    cuts.push([Math.min(...hit)-reach,Math.max(...hit)+reach]);
  }
  const gaps=[];for(const [a,b] of cuts.sort((x,y)=>x[0]-y[0])){if(gaps.length&&a<gaps.at(-1)[1]+3)gaps.at(-1)[1]=Math.max(b,gaps.at(-1)[1]);else gaps.push([a,b]);}
  return {version:1,dataset:'toronto-streetcar',spec:'0138',sign:'510 SPADINA',number:'510',terminals:{tunnel:'Spadina Station',loop:'Queens Quay'},
    axis:r2(axis.points),route:r2(route),platforms:[...platforms.values()].sort((a,b)=>a.s[0]-b.s[0]),tunnels:[{name:'spadina',s:Math.round(zero*100)/100,into:-1}],
    gaps:{east:gaps.map(g=>g.map(v=>Math.round(v*10)/10)),west:gaps.map(g=>g.map(v=>Math.round(v*10)/10))},drives,origin:ORIGIN,source:'© OpenStreetMap contributors (ODbL)'};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const text=JSON.stringify(await buildSpadina()),out=new URL(OUT,root);
  if(process.argv.includes('--check')){if(await readFile(out,'utf8')!==text)throw new Error(`${OUT} is out of date: run node tools/build_spadina.mjs`);}
  else await writeFile(out,text);
  console.log(OUT,text.length,'bytes');
}
