// Spec 0082 (V15): the Chinatown district (Spadina Ave and Dundas St W) and Baldwin Village.
// Three things, shared by the runtime and the tests:
// 1. where the district is (CHINATOWN_BOUNDS, the same box as tools/toronto_corridor.CHINATOWN_BOX) and its
//    named corners (OSM intersection nodes), with stable anchors for later interactions;
// 2. the storefront landmark registry: data-driven slots for the owner's restaurants. Only Street Grill Bar
//    (20 Baldwin St, named by the owner) is filled; the other slots stay empty and blocked until the owner sends
//    names and references (V19). An empty slot has no position, no marker, no anchor and no text in the game;
// 3. the street dressing of the district's storefronts (narrow shop bays, bright sign bands, awnings, projecting
//    blade signs and produce stands where OSM maps a grocer), drawn by the corridor sectors marked `chinatown`.
// Everything is original geometry from OSM positions; no imagery, no logos, no text beyond the OSM shop names
// the generic sign atlas already draws (toronto-buildings.js).
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {streetGrillAnchors} from './street-grill-bar.js';
import {izakayaAnchors} from './baldwin-23.js';

export const CHINATOWN_BOUNDS=[5150,-560,5900,160]; // world metres: west, north, east, south
export const inChinatown=([x,z])=>x>=CHINATOWN_BOUNDS[0]&&x<=CHINATOWN_BOUNDS[2]&&z>=CHINATOWN_BOUNDS[1]&&z<=CHINATOWN_BOUNDS[3];

// Named corners: where the two streets' OSM centrelines meet (world metres). Spadina Ave is a divided avenue
// (two carriageways round the streetcar island): its corners are the midpoint of the two crossing nodes.
export const CHINATOWN_CORNERS={
  'spadina-dundas':{label:'Spadina Ave & Dundas St W',nodes:[25629241,25629242],point:[5393.29,-65.29]},
  'spadina-baldwin':{label:'Spadina Ave & Baldwin St',nodes:[29604718,29604671],point:[5326.62,-297.2]},
  'baldwin-mccaul':{label:'Baldwin St & McCaul St',nodes:[29604716],point:[5859.11,-436.55]},
  'dundas-mccaul':{label:'Dundas St W & McCaul St',nodes:[29696843],point:[5925.19,-218.18]},
};

// The storefront landmark registry. `status`: 'modelled' (an exterior landmark exists), 'awaiting-owner' (an
// empty slot: nothing is drawn or said until the owner names the place and sends a reference). `content` is
// always 'pending' or 'blocked' here: menus, memories and interiors belong to later versions (V17, V19).
export const CHINATOWN_STOREFRONTS=[
  {id:'street-grill-bar',status:'modelled',name:'Street Grill Bar',address:'20 Baldwin St',landmark:'street-grill-bar',
    source:'OSM node 11800708015 (name, address); outline OSM 122168593',content:'pending',ownerNamed:true},
  // Revisão 1: the owner's photo shows no. 23 across the street; its names are OSM's (nodes 11800668431, 5755339813).
  {id:'japanese-yakitori-izakaya',status:'modelled',name:'Japanese Yakitori Izakaya',address:'23 Baldwin St',landmark:'japanese-yakitori-izakaya',
    source:'OSM node 11800668431 (name, address) and node 5755339813 (Light café); outline OSM 109200491',content:'pending',ownerNamed:true},
  ...['a','b','c'].map(k=>({id:`chinatown-restaurant-${k}`,status:'awaiting-owner',name:null,address:null,landmark:null,
    source:null,content:'blocked',blockedBy:'owner-references-v19',ownerNamed:false})),
];
// Slots the game may show: only filled ones with a landmark.
export const shownStorefronts=()=>CHINATOWN_STOREFRONTS.filter(s=>s.status==='modelled'&&s.landmark&&s.name);

const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)

// Corner viewpoints: a vertex of a mapped corner sidewalk 10–21 m from the crossing, clear of buildings and
// kerbs (picked from the sector data; checked by tests/chinatown.test.js), looking at the intersection.
const VIEWS=[
  ['chinatown:spadina-dundas','spadina-dundas','Chinatown · Spadina Ave & Dundas St W',[5407.59,-80.27]],
  ['chinatown:spadina-baldwin','spadina-baldwin','Chinatown · Spadina Ave & Baldwin St',[5345.44,-294.51]],
  ['chinatown:baldwin-village','baldwin-mccaul','Baldwin Village · Baldwin St at McCaul St',[5849.95,-439.75]],
  ['chinatown:dundas-mccaul','dundas-mccaul','Dundas St W at McCaul St',[5934.92,-211.82]],
];
export function chinatownAnchors(landmarks){
  const out=VIEWS.map(([id,corner,label,p])=>{const c=CHINATOWN_CORNERS[corner].point;
    return {id,label,landmark:'chinatown',position:round(p),yaw:Math.round(yawTo(p,c)*1000)/1000,content:'pending'};});
  // `?spawn=chinatown:st-patrick`: on the sidewalk outside St Patrick's main entrance, looking south down University Ave
  // toward Dundas St W (the walk west starts at the corner); the camera behind her runs along the walk, not into the wall.
  const exit=ST_PATRICK_EXIT,south=[exit.destination[0],exit.destination[1]+10];
  out.push({id:'chinatown:st-patrick',label:'St Patrick Station · University Ave & Dundas St W',landmark:'chinatown',
    position:round(exit.destination),yaw:Math.round(yawTo(exit.destination,south)*1000)/1000,content:'pending'});
  return [...out,...streetGrillAnchors(landmarks),...izakayaAnchors(landmarks)];
}
// Spec 0082 (revisão 2): the walk from St Patrick Station's exit to Baldwin Village. Its sectors (the Chinatown ones and
// the University Ave / Dundas St W sector of St Patrick) keep the walker FACADE_CLEARANCE metres off every building
// wall (her centre stays PLAYER_RADIUS farther), clear of the 1.35 m awnings, so the follow camera does not scrape the
// facades. Elsewhere 0 (the global rule is a separate task).
export const FACADE_CLEARANCE=1.2;
export const ST_PATRICK_SECTORS=new Set(['toronto:30:-2']);
export const facadeClearance=data=>data?.chinatown||ST_PATRICK_SECTORS.has(data?.sector)?FACADE_CLEARANCE:0;
// St Patrick Station: the main entrance (OSM 3712907651, University / Dundas NW corner) and its arrival point.
export const ST_PATRICK_EXIT={entrance:[6138.71,-294.96],destination:[6141,-295.68]};
// The district's discovery: the corner of Spadina Ave and Dundas St W (reached within 14 m).
export const chinatownArrival=()=>({destination:round(CHINATOWN_CORNERS['spadina-dundas'].point),arrivalRadius:14});

// --- Storefront dressing -------------------------------------------------------------------------------
// Grocers whose fruit and vegetables are set out on the sidewalk under the awning (OSM shop types).
const PRODUCE=new Set(['greengrocer','supermarket','convenience','grocery','deli','seafood','frozen_food','food']);
// Sign bands and awnings of the district: saturated reds, greens, yellows and blues (observed palette of the
// Spadina/Dundas storefronts, generalised; no shop's colours are copied).
export const CHINATOWN_AWNINGS=[0xb3262a,0x1f7a4a,0xd9a520,0x23538f,0xc4472b,0x2b8a7e];
export const CHINATOWN_SIGNS=[0xa61e22,0x1d6b45,0xc99619,0x1f4a85,0xb8442a,0x2a7f74,0x7b1f3a];
const CRATES=[0x7fae3a,0xe08a2a,0xc8332b,0xe5c33a,0x5a8f3a,0x8c4a8a];
const BLADE=[0xb3262a,0xd9a520,0x1f7a4a,0x23538f,0xf2efe6];

// Stand layout of one storefront edge: the table against the wall, its centre and size (world metres).
export function standOf(edge){
  const length=Math.hypot(edge.b[0]-edge.a[0],edge.b[1]-edge.a[1]);if(length<3.2)return null;
  const d=[(edge.b[0]-edge.a[0])/length,(edge.b[1]-edge.a[1])/length],w=Math.min(4.2,length-1.6),deep=.95;
  // Off-centre: the door keeps its side of the bay free.
  const t=length*.5-(length-w)*.25,c=[edge.a[0]+d[0]*t+edge.normal[0]*(deep/2+.05),edge.a[1]+d[1]*t+edge.normal[1]*(deep/2+.05)];
  return {c,d,n:edge.normal,w,deep,yaw:-Math.atan2(d[1],d[0])};
}
const standRing=s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[s.c[0]+s.d[0]*u*s.w/2+s.n[0]*v*s.deep/2,s.c[1]+s.d[1]*u*s.w/2+s.n[1]*v*s.deep/2]);

// `plans`: the building plans of a chinatown sector (toronto-buildings.js). Returns the meshes and the solid
// stands (obstacles). `clearOf(point)` is false where a stand would block a walk or a kerb.
export function buildChinatownDressing(plans,{quality='high',sector='',clearOf=()=>true}={}){
  const root=new THREE.Group();root.name='toronto:chinatown-dressing';
  const batch=new Batch(),box=new THREE.BoxGeometry(1,1,1),obstacles=[];let stands=0,blades=0;
  for(const plan of plans){
    if(!plan.shopEdges?.size||plan.type==='tower'||plan.type==='canopy')continue;
    const base=plan.base??0,rand=mulberry((Number(plan.osmId)%2147483647)+77);
    for(const [index,shop] of plan.shopEdges){
      const e=plan.edges[index];if(!e||e.length<3)continue;
      const d=[(e.b[0]-e.a[0])/e.length,(e.b[1]-e.a[1])/e.length],n=e.normal,yaw=-Math.atan2(d[1],d[0]);
      const P=(t,o)=>[e.a[0]+d[0]*t+n[0]*o,e.a[1]+d[1]*t+n[1]*o];
      // Narrow shop bays: thin pilasters every 4–6 m along long storefronts (Spadina's lots are narrow).
      if(e.length>=8){const bays=Math.max(2,Math.round(e.length/5));
        for(let k=1;k<bays;k++){const [x,z]=P(e.length*k/bays,.1);batch.add(box,place(x,base+2.1,z,yaw,[.32,4.2,.2]),new THREE.Color(0xd6cfc0));}}
      // Projecting blade sign above the awning (no lettering), on taller fronts.
      if(plan.height>=6&&quality!=='low'&&rand()<.7){
        const [x,z]=P(Math.min(e.length-.6,1.1+rand()*.6),.55),c=new THREE.Color(BLADE[Math.floor(rand()*BLADE.length)]);
        batch.add(box,place(x,base+5.4,z,yaw+Math.PI/2,[.9,2.2,.12]),c);
        batch.add(box,place(x,base+5.4,z,yaw+Math.PI/2,[.96,.08,.16]),new THREE.Color(0xe9d9a0)); // a light rule across the middle
        const [bx,bz]=P(Math.min(e.length-.6,1.1),.06);batch.add(box,place(bx,base+6.55,bz,yaw,[.1,.1,.1]),new THREE.Color(0x2b2b2b));
        blades++;
      }
      // Produce stand where OSM maps a grocer.
      const kind=shop?.tags?.shop;
      if(PRODUCE.has(kind)&&quality!=='low'){
        const s=standOf(e);if(!s||!standRing(s).every(p=>clearOf(p)))continue;
        batch.add(box,place(s.c[0],base+.42,s.c[1],s.yaw,[s.w,.84,s.deep]),new THREE.Color(0x6a5a48)); // table
        const cols=Math.max(2,Math.floor(s.w/.55));
        for(let r=0;r<2;r++)for(let k=0;k<cols;k++){
          const u=(k+.5)/cols-.5,v=(r?-.22:.2),x=s.c[0]+s.d[0]*u*s.w+s.n[0]*v,z=s.c[1]+s.d[1]*u*s.w+s.n[1]*v;
          const y=base+.86+(r?.14:0); // the back row is raised (tiered crates)
          batch.add(box,place(x,y+.09,z,s.yaw,[s.w/cols-.06,.18,.4]),new THREE.Color(0x9a7a52)); // crate
          batch.add(box,place(x,y+.21,z,s.yaw,[s.w/cols-.12,.08,.34]),new THREE.Color(CRATES[Math.floor(rand()*CRATES.length)])); // produce
        }
        obstacles.push({id:`corridor:${sector}:chinatown-stand:${plan.osmId}:${index}`,kind:'furniture',sector,...ringObstacle(standRing(s)),height:1.2});
        stands++;
      }
    }
  }
  box.dispose();
  let geometry=null,material=null;
  if(!batch.empty){geometry=batch.geometry();material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8});
    const mesh=new THREE.Mesh(geometry,material);mesh.name='toronto:chinatown-storefronts';mesh.receiveShadow=true;mesh.castShadow=quality==='high';root.add(mesh);}
  return {root,obstacles,stats:{stands,blades,triangles:batch.triangles},dispose(){root.removeFromParent();geometry?.dispose();material?.dispose();}};
}
function ringObstacle(points){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
  return {x,z,reach:Math.max(...points.map(p=>Math.hypot(p[0]-x,p[1]-z))),points};
}
function mulberry(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
