import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {KIND,box,createMesher,lathe,rod} from './dressing-mesher.js';
import {rock} from './dressing-props.js';
import {bushCards,buffers,toGeometry} from './dressing-foliage.js';
import {createDressingResources,groundShade} from './entrance-dressing.js';
import {buildWaterEdge} from './water-edge.js';
import {pondWater} from './grenadier-pond.js';
import {animalReach,buildAnimal} from './zoo-animals.js';
import {ZooAnimal,createAnimalModel,createZooLife} from './zoo-animation.js';
import {nearSegment,pointInPolygon,seeded} from './geo.js';
import {corridorClearance} from './park-corridor-understory.js';
import {drapeSurfaceUniform} from './terrain-surface-drape.js';
import {disposeScene} from './scene-resources.js';
import zooGeometry from './high-park-zoo-osm.json' with {type:'json'};

// Geometry (pens and fences) comes from OSM through
// tools/extract_high_park_south.py. Which species lives in which pen is read
// from the Friends of High Park Zoo master plan demonstration plan (2016-01-28),
// whose labels were matched to the OSM pens by position along Deer Pen Road.
// Animal counts, poses, ground finish, props and sign design are illustrative.
export const zooSources={
  geometry:'OpenStreetMap, ODbL (attraction=animal and barrier=fence ways inside way 23661410)',
  layout:'Friends of High Park Zoo, Master Plan demonstration plan, 2016-01-28 (highparkzoo.ca/about/master-plan/final-presentation)',
  species:'Friends of High Park Zoo, Meet the Animals; City of Toronto, High Park Zoo',
};

export const zooSpecies={
  reindeer:{name:'REINDEER',latin:'Rangifer tarandus'},
  mouflon:{name:'MOUFLON SHEEP',latin:'Ovis gmelini'},
  barbary:{name:'BARBARY SHEEP',latin:'Ammotragus lervia'},
  bison:{name:'BISON',latin:'Bison bison'},
  emu:{name:'EMU',latin:'Dromaius novaehollandiae'},
  yak:{name:'YAK',latin:'Bos grunniens'},
  peafowl:{name:'PEAFOWL',latin:'Pavo cristatus'},
  capybara:{name:'CAPYBARA',latin:'Hydrochoerus hydrochaeris'},
  llama:{name:'LLAMA',latin:'Lama glama'},
};

// North gate (Colborne Lodge Drive) to south gate (Deer Pen Road service lane).
// North-east side: reindeer, mouflon, Barbary sheep, bison, emu.
// South-west side: yak, small animals, capybara, llama.
export const zooExhibits=[
  {osmId:736298812,species:'reindeer',count:3,ground:0x77804f,props:['hay']},
  {osmId:736298811,species:'mouflon',count:4,ground:0x7f7656,props:['boulders']},
  {osmId:736298810,species:'barbary',count:4,ground:0x857858,props:['boulders','shelter']},
  {osmId:736298809,species:'bison',count:3,ground:0x6f5e44,props:['hay','trough']},
  {osmId:1197716940,species:'emu',count:2,ground:0x7b7553,props:['pond','shelter']},
  {osmId:736300627,species:'yak',count:3,ground:0x747150,props:['boulders','pond']},
  {osmId:736300626,species:'peafowl',count:3,ground:0x748050,props:['shelter']},
  {osmId:736300625,species:'capybara',count:4,ground:0x6f6448,props:['pond']},
  {osmId:736300624,species:'llama',count:4,ground:0x807655,props:['hay','trough']},
  {osmId:736300623,species:'llama',count:2,ground:0x7c7a55,props:['pond','shelter']},
];

const DEER_PEN_ROAD=14344718;
const outlines=new Map([...zooGeometry.enclosures,...zooGeometry.fences.filter(fence=>fence.closed)]
  .map(item=>[item.osmId,item.points]));

export const zooPens=zooExhibits.map(exhibit=>{
  const points=outlines.get(exhibit.osmId);
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return {...exhibit,points,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
});

export const zooBounds=(()=>{
  const all=zooPens.flatMap(pen=>pen.points);
  const xs=all.map(p=>p[0]),zs=all.map(p=>p[1]);
  return [Math.min(...xs)-4,Math.min(...zs)-4,Math.max(...xs)+4,Math.max(...zs)+4];
})();

const sameEdge=(a,b,segments)=>segments.some(([p,q])=>nearSegment(a,p,q)<.9&&nearSegment(b,p,q)<.9);

// Fence runs: every pen outline plus mapped open fence lines that do not
// duplicate an outline edge (dividers and the rear bison paddock line).
export function zooFenceRuns(){
  const runs=zooPens.map(pen=>({osmId:pen.osmId,points:pen.points}));
  const edges=runs.flatMap(run=>run.points.slice(1).map((b,i)=>[run.points[i],b]));
  for(const fence of zooGeometry.fences){
    if(fence.closed&&outlines.has(fence.osmId))continue;
    let current=[];
    const flush=()=>{if(current.length>1)runs.push({osmId:fence.osmId,points:current});current=[];};
    for(let i=1;i<fence.points.length;i++){
      const a=fence.points[i-1],b=fence.points[i];
      if(sameEdge(a,b,edges)){flush();continue;}
      if(!current.length)current.push(a);
      current.push(b);
    }
    flush();
  }
  return runs;
}

// Physical fence lines keep the player on Deer Pen Road. They are added after
// vegetation planting so mapped trees inside the paddocks still grow.
export function zooFenceObstacles(){
  return zooFenceRuns().flatMap(run=>run.points.slice(1).flatMap((b,i)=>{
    const a=run.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    if(length<.05)return [];
    return [{id:'zoo-fence:'+run.osmId+':'+i,sector:'high-park:zoo-exhibits',kind:'fence',
      x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,halfX:length/2+.06,halfZ:.12,yaw:Math.atan2(-dz/length,dx/length),height:1.9}];
  }));
}

function insideClear(points,p,margin){
  if(!pointInPolygon(p,points))return false;
  return points.every((a,i)=>i===0||nearSegment(p,points[i-1],a)>=margin);
}

// Deterministic interior placements away from fences, mapped buildings and each other.
export function zooPlacements(world,pen){
  const random=seeded(pen.osmId%100000);
  const buildings=world.features.filter(f=>f.kind==='building'&&f.points.some(p=>pointInPolygon(p,pen.points)));
  const taken=[];
  const free=(p,margin,spacing)=>insideClear(pen.points,p,margin)&&
    !buildings.some(b=>pointInPolygon(p,b.points)||b.points.some((q,i)=>i>0&&nearSegment(p,b.points[i-1],q)<spacing))&&
    taken.every(([q,r])=>Math.hypot(p[0]-q[0],p[1]-q[1])>r+spacing);
  const pick=(margin,spacing,radius)=>{
    const [a,b,c,d]=pen.bounds;
    for(let n=0;n<160;n++){
      const p=[a+(c-a)*random(),b+(d-b)*random()];
      if(free(p,margin,spacing)){taken.push([p,radius]);return p;}
    }
    return null;
  };
  const props=pen.props.map(kind=>{
    const radius={pond:2.1,boulders:2.4,shelter:2.2,hay:1.1,trough:1}[kind];
    const p=pick(radius+.8,1.2,radius);
    return p&&{kind,position:p,radius,yaw:random()*Math.PI*2};
  }).filter(Boolean);
  // Mature trees stand inside several paddocks (master plan: "trees clustered
  // within enclosures"). Positions and counts are illustrative.
  const [a,b,c,d]=pen.bounds,area=(c-a)*(d-b)*.6;
  const trees=Array.from({length:Math.min(4,Math.floor(area/320))},()=>pick(2.2,2,1.6)).filter(Boolean)
    .map(position=>({position,scale:.8+random()*.5,yaw:random()*Math.PI*2}));
  const animals=Array.from({length:pen.count},(_,i)=>{
    const p=pick(1.3,1.1,.9);
    return p&&{species:pen.species,position:p,yaw:random()*Math.PI*2,graze:random()<.45,variant:i,scale:.92+random()*.16};
  }).filter(Boolean);
  return {props,trees,animals};
}

// Where an animal of this paddock may walk: inside the fence with a margin, and
// clear of the mapped buildings, props and trees that `zooPlacements` set down.
export function zooWalkable(world,pen,{props,trees}){
  const buildings=world.features.filter(f=>f.kind==='building'&&f.points.some(p=>pointInPolygon(p,pen.points)));
  return (x,z)=>{
    const p=[x,z];
    if(!insideClear(pen.points,p,1.1))return false;
    if(buildings.some(b=>pointInPolygon(p,b.points)||b.points.some((q,i)=>i>0&&nearSegment(p,b.points[i-1],q)<1)))return false;
    if(props.some(prop=>Math.hypot(x-prop.position[0],z-prop.position[1])<(prop.kind==='pond'?prop.radius*1.3:prop.radius)+.5))return false;
    return !trees.some(tree=>Math.hypot(x-tree.position[0],z-tree.position[1])<1);
  };
}

function roadSide(world){
  const road=world.features.find(f=>f.osmId===DEER_PEN_ROAD);
  return p=>{
    let best=null,distance=Infinity;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz;
      const t=n?THREE.MathUtils.clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/n,0,1):0;
      const q=[a[0]+dx*t,a[1]+dz*t],d=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if(d<distance){distance=d;best=q;}
    }
    return {point:best,distance};
  };
}

// Each exhibit gets one interpretive sign on the walkway side of its fence.
export function zooSignPlacements(world){
  const nearest=roadSide(world),clear=corridorClearance(world,zooBounds),chosen=[];
  for(const pen of zooPens){
    if(chosen.some(sign=>sign.species===pen.species))continue;
    const candidates=[];
    for(let i=1;i<pen.points.length;i++)for(const t of [.2,.35,.5,.65,.8]){
      const a=pen.points[i-1],b=pen.points[i],p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      const road=nearest(p);
      const ux=(road.point[0]-p[0])/(road.distance||1),uz=(road.point[1]-p[1])/(road.distance||1);
      const sign=[p[0]+ux*.12,p[1]+uz*.12];
      if(!clear(sign,.05)||pointInPolygon(sign,pen.points))continue;
      if(chosen.some(other=>Math.hypot(other.position[0]-sign[0],other.position[1]-sign[1])<4))continue;
      candidates.push({species:pen.species,osmId:pen.osmId,position:sign,distance:road.distance,facing:Math.atan2(ux,uz)});
    }
    if(!candidates.length)continue;
    // Along the walkway-facing side, prefer the middle of the paddock frontage.
    const closest=Math.min(...candidates.map(c=>c.distance));
    const [cx,cz]=pen.points.slice(1).reduce(([x,z],p)=>[x+p[0]/(pen.points.length-1),z+p[1]/(pen.points.length-1)],[0,0]);
    const front=candidates.filter(c=>c.distance<=closest+1.5);
    front.sort((a,b)=>Math.hypot(a.position[0]-cx,a.position[1]-cz)-Math.hypot(b.position[0]-cx,b.position[1]-cz));
    chosen.push(front[0]);
  }
  return chosen;
}

const zooGateSign={name:'HIGH PARK ZOO',latin:'Deer Pen Road · South gate'};

// Beside the south end of Deer Pen Road, facing visitors arriving from the
// service lane. The exact gateway position is an estimate.
export function zooSouthGate(world){
  const road=world.features.find(f=>f.osmId===DEER_PEN_ROAD),clear=corridorClearance(world,zooBounds);
  const [a,b]=[road.points[1],road.points[0]],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  const ux=dx/l,uz=dz/l;
  for(const t of [.75,.6,.9,.45])for(const side of [-1,1])for(const d of [3.4,4.2,5]){
    const p=[a[0]+dx*t-uz*side*d,a[1]+dz*t+ux*side*d];
    if(clear(p,.9)&&!zooPens.some(pen=>pointInPolygon(p,pen.points)))return {position:p,facing:Math.atan2(ux,uz)};
  }
  return null;
}

// ---------------------------------------------------------------- modelling

const identity=new THREE.Matrix4();
const yAxis=new THREE.Vector3(0,1,0);
const placeAt=(x,y,z,yaw=0,scale=1)=>new THREE.Matrix4().compose(
  new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(yAxis,yaw),new THREE.Vector3(scale,scale,scale));
const woodTone=[0x6f5036,0x7a5a3e,0x654a32,0x73553a,0x806043,0x5f452f];
const strawColor=0xcdb066,timber=0x7d5a3c,darkTimber=0x5e4430;
const wood=ground=>({kind:KIND.wood,ground});

function hayFeeder(m,B,c){
  const g=c.ground;
  for(const x of [-.55,.55])for(const z of [-.3,.3])box(m,B,[x,.55,z],[.09,1.1,.09],timber,wood(g));
  box(m,B,[0,1.1,.3],[1.25,.07,.08],darkTimber,wood(g));box(m,B,[0,1.1,-.3],[1.25,.07,.08],darkTimber,wood(g));
  box(m,B,[0,.28,.3],[1.2,.07,.07],darkTimber,wood(g));box(m,B,[0,.28,-.3],[1.2,.07,.07],darkTimber,wood(g));
  for(let i=0;i<5;i++)for(const z of [-.31,.31])box(m,B,[-.48+i*.24,.7,z],[.05,.8,.04],timber,wood(g));
  box(m,B,[0,.56,0],[1.0,.5,.5],strawColor,{kind:KIND.fur,ground:g},[0,.04,0]);
  box(m,B,[0,.84,0],[.92,.12,.44],0xdcc27a,{kind:KIND.fur},[.05,-.05,0]);
  // Round bale lying on its side, wrapped with two bands.
  lathe(m,B,[1.25,.47,.4],[[0,-.36],[.4,-.36],[.46,-.3],[.47,0],[.46,.3],[.4,.36],[0,.36]],14,0xd4b96c,{kind:KIND.fur,ground:g},[Math.PI/2,0,0]);
  for(const y of [-.14,.14])lathe(m,B,[1.25,.47,.4+y],[[.466,-.015],[.48,-.015],[.48,.015],[.466,.015]],14,0x3a342c,{kind:KIND.cloth},[Math.PI/2,0,0]);
}
function trough(m,B,c){
  const g=c.ground;
  box(m,B,[0,.3,0],[1.5,.07,.5],timber,wood(g));
  for(const z of [-.25,.25])box(m,B,[0,.43,z],[1.5,.3,.05],0x846145,wood(g),[z*.5,0,0]);
  for(const x of [-.74,.74])box(m,B,[x,.43,0],[.05,.3,.5],0x6d4e35,wood(g));
  for(const x of [-.6,.6])for(const z of [-.2,.2])box(m,B,[x,.15,z],[.08,.3,.08],darkTimber,wood(g));
  box(m,B,[0,.5,0],[1.4,.03,.42],0x4f7c8a,{kind:KIND.iron,ground:g});
}
function shelter(m,B,c){
  const g=c.ground,roofY=1.95;
  for(const x of [-1.2,1.2])for(const z of [-.9,.9]){
    const h=z<0?2.15:1.65;box(m,B,[x,h/2,z],[.15,h,.15],woodTone[(x*3+z*5+9|0)%6],wood(g));
  }
  // Back wall of vertical boards and a half wall on each side.
  for(let i=0;i<12;i++)box(m,B,[-1.1+i*.2,.6,-.95],[.19,1.2,.04],woodTone[i%6],wood(g));
  for(const x of [-1.2,1.2])for(let i=0;i<4;i++)box(m,B,[x,.3+i*.26,0],[.04,.24,1.7],woodTone[(i+2)%6],wood(g));
  // Sloped corrugated roof with ribs, an overhang and a fascia board.
  const slope=Math.atan2(2.15-1.65,1.8);
  box(m,B,[0,roofY,0],[2.9,.06,2.35],0x5f6b58,{kind:KIND.iron,ground:g},[-slope,0,0]);
  for(let i=0;i<13;i++)box(m,B,[-1.38+i*.23,roofY+.045,0],[.045,.05,2.35],0x4c5748,{kind:KIND.iron},[-slope,0,0]);
  box(m,B,[0,1.64,.99],[2.9,.14,.05],darkTimber,wood(g));
  for(const x of [-1.2,0,1.2])box(m,B,[x,1.9,0],[.1,.09,1.9],darkTimber,wood(g),[-slope,0,0]);
  box(m,B,[0,.06,-.1],[2.2,.12,1.6],0xb59a56,{kind:KIND.fur,ground:g});
}
function tree(m,B,c){
  const g=c.ground;
  lathe(m,B,[0,0,0],[[0,-.1],[.5,-.05],[.36,.35],[.26,1.1],[.2,2.3],[.16,3.1],[.1,3.5],[0,3.5]],8,0x5b4332,
    {kind:KIND.wood,ground:g,paint:(p,n,[r,gr,b])=>{const k=.82+.3*Math.sin(Math.atan2(p.z,p.x)*7+p.y*1.4);return [r*k,gr*k,b*k];}});
  for(const [yaw,lift] of [[0,.2],[2.1,.35],[4.2,.1]])
    rod(m,B,[[0,2.4+lift,0],[Math.cos(yaw)*.7,3.1+lift,Math.sin(yaw)*.7],[Math.cos(yaw)*1.3,3.6+lift,Math.sin(yaw)*1.3]],.07,0x5b4332,wood(g),{sides:5,segments:4});
}
function boulders(m,x,y,z,random,radius){
  for(let i=0;i<4;i++){
    const a=i*1.3+random()*.6,r=radius*(i?.35+random()*.55:0);
    const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
    rock(m,px,y,pz,{x:px,z:pz,scale:(i?.38+random()*.5:1.05)*(radius/2.4+.4),yaw:random()*6.28});
  }
}

function draped(points,offset,terrain,colorAt,scale=3){
  const contour=points.slice(0,-1).map(([x,z])=>new THREE.Vector2(x,z));
  const faces=THREE.ShapeUtils.triangulateShape(contour,[]);
  const vertices=[];
  for(const [a,b,c] of faces){
    // Keep every triangle facing up so the front-side material is lit.
    const A=contour[a],B=contour[b],C=contour[c];
    const upward=(B.y-A.y)*(C.x-A.x)-(B.x-A.x)*(C.y-A.y)>0;
    for(const k of upward?[a,b,c]:[a,c,b])vertices.push(contour[k].x,offset,contour[k].y);
  }
  const {positions}=drapeSurfaceUniform(vertices,terrain,.12,3);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const colors=new Float32Array(positions.length),uvs=new Float32Array(positions.length/3*2);
  for(let i=0;i<positions.length;i+=3){
    colorAt(positions[i],positions[i+2]).toArray(colors,i);
    uvs[i/3*2]=positions[i]/scale;uvs[i/3*2+1]=positions[i+2]/scale;
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
  geometry.computeVertexNormals();
  return geometry;
}

// Neutral earth-and-grass tile; the vertex colour of each paddock tints it.
function groundTexture(){
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),random=seeded(77);
  ctx.fillStyle='#bdbdb4';ctx.fillRect(0,0,size,size);
  for(let i=0;i<2600;i++){
    const x=random()*size,y=random()*size,v=random();
    ctx.fillStyle='rgba('+(v<.5?'255,255,240':'70,64,50')+','+(.05+random()*.12)+')';
    ctx.fillRect(x,y,1+random()*2.5,1+random()*2.5);
    // Wrap so the tile has no seams.
    if(x>size-4)ctx.fillRect(x-size,y,2,2);if(y>size-4)ctx.fillRect(x,y-size,2,2);
  }
  ctx.lineWidth=1.1;
  for(let i=0;i<900;i++){
    const x=random()*size,y=random()*size,l=3+random()*6,a=(random()-.5)*1.2-Math.PI/2;
    ctx.strokeStyle=random()<.6?'rgba(255,255,225,.16)':'rgba(40,52,28,.16)';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;map.name='zoo-ground';
  return map;
}

// One crisp, framed board per species, drawn at 1024 x 256 and mip-mapped.
const SIGN_W=1024,SIGN_H=256;
function signAtlas(names){
  const canvas=document.createElement('canvas');canvas.width=SIGN_W;canvas.height=SIGN_H*names.length;
  const ctx=canvas.getContext('2d');
  const paw=(x,y,r)=>{
    ctx.beginPath();ctx.ellipse(x,y+r*.25,r*.62,r*.5,0,0,Math.PI*2);ctx.fill();
    for(const [dx,dy] of [[-.75,-.45],[-.28,-.9],[.28,-.9],[.75,-.45]]){ctx.beginPath();ctx.ellipse(x+dx*r,y+dy*r*.8,r*.2,r*.28,dx*.4,0,Math.PI*2);ctx.fill();}
  };
  names.forEach((key,i)=>{
    const y=i*SIGN_H,{name,latin}=zooSpecies[key]??zooGateSign;
    ctx.fillStyle='#1d4540';ctx.fillRect(0,y,SIGN_W,SIGN_H);
    const sheen=ctx.createLinearGradient(0,y,0,y+SIGN_H);
    sheen.addColorStop(0,'rgba(255,255,230,.10)');sheen.addColorStop(1,'rgba(0,0,0,.18)');
    ctx.fillStyle=sheen;ctx.fillRect(0,y,SIGN_W,SIGN_H);
    ctx.fillStyle='#e9a23b';ctx.fillRect(0,y,SIGN_W,14);
    ctx.strokeStyle='#e8dcb9';ctx.lineWidth=5;ctx.strokeRect(18,y+28,SIGN_W-36,SIGN_H-46);
    ctx.fillStyle='rgba(233,162,59,.9)';paw(96,y+142,34);paw(SIGN_W-96,y+142,34);
    ctx.fillStyle='#f1e6c6';ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.font='bold 92px "Playfair Display","Georgia",serif';ctx.fillText(name,SIGN_W/2,y+138,740);
    ctx.fillStyle='#d9ceac';ctx.font='italic 40px "Georgia",serif';ctx.fillText(latin,SIGN_W/2,y+204,760);
  });
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;map.name='zoo-signs';
  return map;
}

// Built across several frames when the streamer provides `frame`, so the
// paddocks never cost one long main-thread task on phones.
export async function buildHighParkZoo(world,{frame=null,signal=null}={}){
  const resources=createDressingResources();
  // The shared sign material is not used here; the zoo draws its own boards.
  resources.sign.map.dispose();resources.sign.dispose();resources.all.delete(resources.sign.map);resources.all.delete(resources.sign);
  const root=new THREE.Group();
  root.name='high-park:zoo-exhibits';
  const pause=async()=>{
    if(!frame)return;
    await frame();
    // Release partial work if the player leaves before the Zoo finishes loading.
    if(signal?.aborted){disposeScene(root);resources.dispose();signal.throwIfAborted();}
  };
  root.userData={system:'zoo-exhibits',sources:zooSources,
    approximation:'OSM pen and fence geometry; species per 2016 master plan; animals, props and signs illustrative'};
  const terrain=world.terrain,clear=corridorClearance(world,zooBounds),cards=buffers(),spots=[];
  // One merged mesh per paddock and per fence run, so the camera can cull what is out of view.
  const meshers=new Map();
  const mesherFor=key=>{if(!meshers.has(key))meshers.set(key,createMesher());return meshers.get(key);};
  const noCore={add(){}};
  const groundMaterial=new THREE.MeshStandardMaterial({map:groundTexture(),vertexColors:true,roughness:1,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});

  // Paddock ground: worn turf and earth draped on the terrain.
  const grounds=[];
  for(const pen of zooPens){
    // Trampled earth blends into worn turf; the pattern is illustrative.
    const dirt=new THREE.Color(pen.ground),turf=new THREE.Color(0x7c8a4e),random=seeded(pen.osmId);
    const phase=[random()*9,random()*9,random()*9];
    grounds.push(draped(pen.points,.1,terrain,(x,z)=>{
      const n=.5+.25*Math.sin(x*.23+phase[0])*Math.sin(z*.19+phase[1])+.25*Math.sin((x+z)*.11+phase[2]);
      return turf.clone().lerp(dirt,THREE.MathUtils.smoothstep(n,.3,.75));
    }));
  }
  const ground=new THREE.Mesh(mergeGeometries(grounds),groundMaterial);
  grounds.forEach(g=>g.dispose());
  ground.name='zoo:paddock-ground';ground.receiveShadow=true;root.add(ground);

  await pause();
  // Fences: tapered timber posts with caps, two rails and a fine wire panel.
  const panels=buffers();
  for(const run of zooFenceRuns()){
    const solid=mesherFor(zooPens.some(pen=>pen.osmId===run.osmId)?'pen:'+run.osmId:'fence');
    for(let i=1;i<run.points.length;i++){
      const a=run.points[i-1],b=run.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const steps=Math.max(1,Math.ceil(length/2.8));
      let previous=null;
      for(let s=0;s<=steps;s++){
        const t=s/steps,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        if(!clear(p,.08)){previous=null;continue;}
        const h=terrain.at(...p),tone=woodTone[Math.abs(Math.round(p[0]*7+p[1]*3))%6];
        if(s>0||i===1){
          box(solid,identity,[p[0],h+1.0,p[1]],[.15,2.2,.15],tone,wood(h-.1));
        }
        if(previous){
          const [px,pz,ph]=previous,dx=p[0]-px,dz=p[1]-pz,d=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx),slope=Math.atan2(h-ph,d);
          for(const [level,height,depth] of [[1.82,.11,.08],[.95,.07,.06]])
            box(solid,identity,[(px+p[0])/2,(ph+h)/2+level,(pz+p[1])/2],[d,height,depth],tone,wood(null),[0,yaw,slope]);
          const first=panels.positions.length/3;
          for(const [x,z,y,u,v] of [[px,pz,ph+.12,0,0],[p[0],p[1],h+.12,d/.2,0],[p[0],p[1],h+1.8,d/.2,8.4],[px,pz,ph+1.8,0,8.4]]){
            panels.positions.push(x,y,z);panels.normals.push(0,1,0);panels.colors.push(1,1,1);panels.uvs.push(u,v);
          }
          panels.indices.push(first,first+1,first+2,first,first+2,first+3);
        }
        previous=[p[0],p[1],h];
      }
    }
  }
  const wireGeometry=toGeometry(panels);
  if(wireGeometry){
    const wire=new THREE.Mesh(wireGeometry,resources.wire);
    wire.name='zoo:page-wire';root.add(wire);
  }

  await pause();
  // Exhibits: props first so animals avoid them, then the animals.
  const ponds=[],pondWaters=[],life=createZooLife(),animalShade=[];
  // Each animal is its own skinned mesh, so it can walk; the paddock meshes keep only the still props.
  const addAnimal=(kind,variant,[x,z],yaw,scale,graze,stand,seed)=>{
    const mesher=createMesher(),rig=buildAnimal(mesher,kind,identity,{variant});
    const model=createAnimalModel(mesher.build(),rig,resources.props);
    model.root.name='zoo:animal:'+kind;root.add(model.root);
    const animal=life.add(new ZooAnimal({kind,variant,position:[x,z],yaw,scale,graze,model,rig,stand,terrain,seed}));
    animalShade.push([x,z,animalReach[kind]??.8,1]);
    animal.shade={offset:(animalShade.length-1)*4,radius:animalReach[kind]??.8};
    return animal;
  };
  for(const pen of zooPens){
    const random=seeded(pen.osmId+7),{props,trees,animals}=zooPlacements(world,pen),solid=mesherFor('pen:'+pen.osmId);
    trees.forEach(({position:[x,z],scale,yaw},index)=>{
      const y=terrain.at(x,z),B=placeAt(x,y,z,yaw,scale),c={ground:y};
      tree(solid,B,c);
      // Crown: a few leaf-card clumps around and above the trunk.
      const crown=[[0,0,1],[.95,.4,.84],[-.9,.7,.82],[.1,-1,.78]];
      crown.forEach(([dx,dz,size],k)=>{
        const height=3.65+(k?-.25+random()*.55:.5);
        bushCards(cards,noCore,{x:x+dx*scale,z:z+dz*scale,size:size*1.55*scale,variant:index*5+k,yaw:random()*6.28},
          y+height*scale-.47*size*1.55*scale,false);
      });
      spots.push([x,z,1.5*scale,1]);
    });
    for(const prop of props){
      const [x,z]=prop.position,y=terrain.at(x,z),B=placeAt(x,y,z,prop.yaw),c={ground:y};
      if(prop.kind==='pond'){
        const ring=[],count=16,noise=seeded(Math.round(x*13+z*7));
        for(let k=0;k<=count;k++){
          const a=k/count*Math.PI*2,r=prop.radius*(k===count?1:.8+noise()*.2);
          ring.push([x+Math.cos(a)*r*1.25,z+Math.sin(a)*r]);
        }
        ring[count]=ring[0];
        const level=y+.14;
        ponds.push(draped(ring,.14,terrain,()=>new THREE.Color(0x4f7480)));
        root.add(buildWaterEdge({points:ring,level,terrain,osmId:pen.osmId*100+ponds.length,plants:true}));
        for(let k=0;k<count;k+=5){
          const px=ring[k][0],pz=ring[k][1];
          rock(solid,px,terrain.at(px,pz)-.04,pz,{x:px,z:pz,scale:.22+noise()*.16,yaw:noise()*6});
        }
      }else if(prop.kind==='hay'){hayFeeder(solid,B,c);spots.push([x,z,1.5,1]);}
      else if(prop.kind==='trough'){trough(solid,B,c);spots.push([x,z,1.1,1]);}
      else if(prop.kind==='shelter'){shelter(solid,B,c);spots.push([x,z,2.1,1]);}
      else if(prop.kind==='boulders'){boulders(solid,x,y-.05,z,random,prop.radius);spots.push([x,z,2.2,1]);}
    }
    const stand=zooWalkable(world,pen,{props,trees}),mates=[];
    for(const item of animals){
      const animal=addAnimal(item.species,item.variant,item.position,item.yaw,item.scale,item.graze,stand,pen.osmId+item.variant*131);
      animal.others=mates;mates.push(animal);
    }
    await pause();
  }
  if(ponds.length){
    const material=pondWater({color:new THREE.Color(0x4f7480),side:THREE.FrontSide});
    material.setQuality('high');
    const water=new THREE.Mesh(mergeGeometries(ponds),material.material);
    ponds.forEach(g=>g.dispose());water.name='zoo:ponds';water.renderOrder=1;
    water.onBeforeRender=()=>material.update(performance.now()/1000);
    root.add(water);
  }

  // A few free-roaming peafowl along the walkway, as at the real zoo.
  const solid=mesherFor('walkway');
  const random=seeded(4242),road=world.features.find(f=>f.osmId===DEER_PEN_ROAD),walkwayBirds=[];
  for(const [index,t] of [.18,.46,.71].entries()){
    const i=Math.floor(t*(road.points.length-1)),a=road.points[i],b=road.points[i+1];
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
    for(const side of [-1,1]){
      const p=[a[0]+dx*.5-dz/l*side*4.6,a[1]+dz*.5+dx/l*side*4.6];
      if(!clear(p,.4)||zooPens.some(pen=>pointInPolygon(p,pen.points)))continue;
      const home=p;
      const near=(x,z)=>Math.hypot(x-home[0],z-home[1])<3.2&&clear([x,z],.4)&&!zooPens.some(pen=>pointInPolygon([x,z],pen.points));
      const bird=addAnimal('peafowl',index===1?0:1,p,random()*Math.PI*2,1,false,near,4242+index);
      bird.others=walkwayBirds;walkwayBirds.push(bird);break;
    }
  }

  // Interpretive signs on the walkway side of each exhibit, plus the south
  // gateway where Deer Pen Road meets the service lane (master plan: "South
  // gateway with banners and pedestrian gate"). Board design is illustrative.
  const signs=zooSignPlacements(world).map(sign=>({...sign,key:sign.species,scale:1}));
  const gate=zooSouthGate(world);
  if(gate)signs.push({key:'gate',position:gate.position,facing:gate.facing,scale:1.7});
  const names=[...new Set(signs.map(s=>s.key))],quads=[];
  const rowHeight=1/names.length,inset=2/(SIGN_H*names.length);
  for(const sign of signs){
    const [x,z]=sign.position,y=terrain.at(x,z),yaw=sign.facing,k=sign.scale,B=placeAt(x,y,z,yaw,k),c={ground:y};
    for(const s of [-.8,.8]){
      box(solid,B,[s,.72,0],[.11,1.44,.11],0x4b3a2c,wood(y));
      box(solid,B,[s,1.46,0],[.16,.04,.16],0x6a5038,wood(y));
    }
    // Frame around the board, a small roof and a lower rail.
    box(solid,B,[0,1.47,0],[1.74,.06,.12],0x3f2f22,wood(y));
    box(solid,B,[0,.88,0],[1.7,.05,.08],0x3f2f22,wood(y));
    for(const s of [-.775,.775])box(solid,B,[s,1.18,-.01],[.05,.6,.07],0x3f2f22,wood(y));
    box(solid,B,[0,1.18,-.035],[1.55,.55,.03],0x142e2b,{kind:KIND.iron});
    box(solid,B,[0,1.54,.0],[1.9,.05,.28],0x2f4a3f,{kind:KIND.iron},[-.18,0,0]);
    if(sign.key==='gate')for(const s of [-1.1,1.1]){
      // Banner poles flanking the gateway, in the Friends of High Park Zoo palette.
      box(solid,B,[s,1.2,.12],[.06,2.4,.06],0x3d3a36,{kind:KIND.iron});
      box(solid,B,[s+(s<0?.22:-.22),1.8,.12],[.38,.85,.03],s<0?0x2e7d4f:0xe08a3c,{kind:KIND.cloth});
    }
    spots.push([x,z,1.3*k,1]);
    const row=names.indexOf(sign.key),v0=1-(row+1)*rowHeight+inset,v1=1-row*rowHeight-inset;
    const cs=Math.cos(yaw),sn=Math.sin(yaw),corner=(u,h)=>[x+(cs*u+sn*.012)*k,y+h*k,z+(-sn*u+cs*.012)*k];
    const p=[corner(-.76,.9),corner(.76,.9),corner(.76,1.46),corner(-.76,1.46)];
    quads.push([p,[[0,v0],[1,v0],[1,v1],[0,v1]]]);
  }
  if(quads.length){
    const positions=[],uvs=[];
    for(const [p,uv] of quads)for(const k of [0,1,2,0,2,3]){positions.push(...p[k]);uvs.push(...uv[k]);}
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.computeVertexNormals();
    const panel=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map:signAtlas(names),roughness:.8}));
    panel.name='zoo:signs';root.add(panel);
  }

  for(const [key,mesher] of meshers){
    const geometry=mesher.build();
    if(!geometry)continue;
    const mesh=new THREE.Mesh(geometry,resources.props);
    mesh.name='zoo:'+key;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  const foliageGeometry=toGeometry(cards);
  if(foliageGeometry){
    const foliage=new THREE.Mesh(foliageGeometry,resources.foliage);
    foliage.name='zoo:foliage';foliage.receiveShadow=true;root.add(foliage);
  }
  const shadeGeometry=groundShade(spots,terrain);
  if(shadeGeometry){
    const shade=new THREE.Mesh(shadeGeometry,resources.shade);
    shade.name='zoo:contact-shade';shade.renderOrder=1;root.add(shade);
  }
  // Moving animals carry their contact shade: one more mesh whose quads follow them.
  const walkingShade=groundShade(animalShade,terrain);
  if(walkingShade){
    walkingShade.attributes.position.setUsage(THREE.DynamicDrawUsage);
    const shade=new THREE.Mesh(walkingShade,resources.shade);
    shade.name='zoo:animal-shade';shade.renderOrder=1;shade.frustumCulled=false;root.add(shade);
    for(const animal of life.animals)animal.shade.attribute=walkingShade.attributes.position;
    for(const animal of life.animals)animal.apply(0);
  }
  // The paddock ground is drawn whenever any animal can be in view, so it drives the clock.
  ground.onBeforeRender=(renderer,scene,camera)=>life.update(performance.now()/1000,camera);
  root.userData.life=life;
  if(import.meta.env?.DEV)globalThis.__zooLife=life; // Review captures inspect the animals.
  root.userData.signs=signs.map(({species,osmId})=>({species,osmId}));
  return root;
}
