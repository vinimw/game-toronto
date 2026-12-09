import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {nearSegment,pointInPolygon,seeded} from './geo.js';
import {corridorClearance} from './park-corridor-understory.js';
import {drapeSurface} from './terrain-surface-drape.js';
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

class Baker{
  constructor(){this.parts=[];}
  add(geometry,color,matrix){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone();
    geometry.dispose();
    g.deleteAttribute('uv');g.deleteAttribute('normal');
    g.applyMatrix4(matrix);
    const c=new THREE.Color(color),count=g.attributes.position.count,colors=new Float32Array(count*3);
    for(let i=0;i<count;i++)colors.set([c.r,c.g,c.b],i*3);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    this.parts.push(g);
  }
  object(root){
    root.updateMatrixWorld(true);
    root.traverse(mesh=>{if(mesh.isMesh)this.add(mesh.geometry,mesh.userData.color,mesh.matrixWorld);});
  }
  dispose(){for(const part of this.parts)part.dispose();this.parts=[];}
  build(){
    if(!this.parts.length)return null;
    const geometry=mergeGeometries(this.parts);
    for(const part of this.parts)part.dispose();
    this.parts=[];
    geometry.computeVertexNormals();
    return geometry;
  }
}

function part(parent,geometry,color,[x,y,z],rotation=[0,0,0],scale=null){
  const mesh=new THREE.Mesh(geometry);
  mesh.userData.color=color;mesh.position.set(x,y,z);mesh.rotation.set(...rotation);
  if(scale)mesh.scale.set(...scale);
  parent.add(mesh);return mesh;
}
const box=(sx,sy,sz)=>new THREE.BoxGeometry(sx,sy,sz);
const ball=(r)=>new THREE.IcosahedronGeometry(r,0);
const rod=(r,h,top=r)=>new THREE.CylinderGeometry(top,r,h,5);
function legs(root,color,{x,z,height,width=.11,hoof=null}){
  for(const lx of [-x,x])for(const lz of [-z,z]){
    part(root,box(width,height,width),color,[lx,height/2,lz]);
    if(hoof)part(root,box(width*1.15,.08,width*1.15),hoof,[lx,.04,lz]);
  }
}
// Horn or antler arc: a partial torus around the local Z axis.
function arc(parent,color,radius,tube,angle,position,rotation){
  return part(parent,new THREE.TorusGeometry(radius,tube,3,6,angle),color,position,rotation);
}

const coats={
  llama:[0xf1e6d0,0x8b5a36,0xd8c3a0,0x3b2e26,0xb98a5c],
  capybara:[0x8a6040,0x7d5838,0x94694a,0x86603f],
};

// All animals face +X. "graze" lowers the head to the ground.
const species={
  bison(root,{graze}){
    const body=0x4b3422,cape=0x35251a,dark=0x241a14;
    legs(root,dark,{x:.7,z:.3,height:.72,width:.2});
    part(root,box(1.6,1.05,.95),body,[-.2,1.18,0]);
    part(root,box(1.05,1.4,1.15),cape,[.55,1.3,0]);
    part(root,box(.75,.5,.9),cape,[.45,2.05,0]);
    const head=new THREE.Group();head.position.set(1.1,1.25,0);head.rotation.z=graze?-.65:-.2;root.add(head);
    part(head,box(.6,.62,.62),cape,[.25,-.15,0]);
    part(head,box(.32,.38,.42),dark,[.62,-.3,0]);
    part(head,box(.25,.4,.3),cape,[.38,-.6,0]);
    for(const s of [-1,1])part(head,new THREE.ConeGeometry(.06,.28,4),0xd9cdb5,[.25,.2,s*.36],[s*.9,0,0]);
    part(root,box(.08,.55,.08),dark,[-1.02,1.2,0],[0,0,.35]);
  },
  reindeer(root,{graze}){
    const body=0x8a7864,pale=0xe2d8c6,dark=0x4e4035,antler=0xbca784;
    legs(root,dark,{x:.5,z:.18,height:.82,width:.1});
    part(root,box(1.35,.62,.52),body,[0,1.12,0]);
    part(root,box(.35,.3,.48),pale,[-.62,1.1,0]);
    const head=new THREE.Group();head.position.set(.6,1.32,0);head.rotation.z=graze?-1.35:0;root.add(head);
    part(head,box(.26,.62,.3),pale,[.12,.25,0],[0,0,-.45]);
    part(head,box(.42,.22,.22),body,[.45,.55,0]);
    for(const s of [-1,1]){
      const beam=part(head,rod(.03,.65,.02),antler,[.28,.92,s*.2],[s*.35,0,.35]);
      part(beam,rod(.022,.3,.015),antler,[.05,.15,0],[0,0,-.9]);
      part(beam,rod(.022,.26,.015),antler,[-.05,.05,0],[0,0,.8]);
      part(head,rod(.02,.22,.012),antler,[.5,.72,s*.1],[0,0,-.7]);
    }
  },
  llama(root,{graze,variant}){
    const coat=coats.llama[variant%coats.llama.length],dark=0x2d2621;
    legs(root,coat,{x:.38,z:.16,height:.86,width:.12,hoof:dark});
    part(root,box(1.05,.5,.46),coat,[0,1.1,0]);
    part(root,box(.22,.32,.2),coat,[-.58,1.18,0],[0,0,.6]);
    const neck=new THREE.Group();neck.position.set(.42,1.2,0);neck.rotation.z=graze?-1.7:.05;root.add(neck);
    part(neck,box(.24,.85,.24),coat,[0,.42,0]);
    part(neck,box(.4,.24,.22),coat,[.12,.88,0]);
    part(neck,box(.12,.13,.14),dark,[.34,.85,0]);
    for(const s of [-1,1])part(neck,box(.05,.2,.05),coat,[-.02,1.08,s*.08],[s*.15,0,-.15]);
  },
  yak(root,{graze}){
    const coat=0x2f2722,skirt=0x231d19,pale=0xd8cdb8;
    legs(root,skirt,{x:.6,z:.28,height:.55,width:.19});
    part(root,box(1.6,.9,.85),coat,[0,1.0,0]);
    part(root,box(1.7,.42,1.0),skirt,[0,.58,0]);
    part(root,box(.6,.4,.7),coat,[.35,1.58,0]);
    const head=new THREE.Group();head.position.set(.95,1.05,0);head.rotation.z=graze?-.75:-.15;root.add(head);
    part(head,box(.55,.48,.5),coat,[.2,0,0]);
    part(head,box(.24,.28,.34),skirt,[.52,-.1,0]);
    for(const s of [-1,1])arc(head,pale,.2,.035,Math.PI*.8,[.18,.2,s*.3],[s*Math.PI/2,0,0]);
    part(root,box(.08,.6,.12),skirt,[-.86,.9,0],[0,0,.3]);
  },
  mouflon(root,{graze}){
    const coat=0x7a4a2b,saddle=0xe6dccb,dark=0x3b2a20,horn=0xa08868;
    legs(root,coat,{x:.3,z:.12,height:.46,width:.07,hoof:saddle});
    part(root,box(.82,.42,.36),coat,[0,.66,0]);
    part(root,box(.3,.2,.37),saddle,[-.02,.74,0]);
    part(root,box(.7,.12,.3),saddle,[0,.44,0]);
    const head=new THREE.Group();head.position.set(.42,.78,0);head.rotation.z=graze?-1.1:.15;root.add(head);
    part(head,box(.3,.22,.2),dark,[.14,.06,0]);
    for(const s of [-1,1])arc(head,horn,.11,.04,Math.PI*1.4,[.02,.12,s*.13],[0,s*.35,0]);
  },
  barbary(root,{graze}){
    const coat=0xb08a5c,fringe=0xd2b98e,horn=0x8e7656;
    legs(root,coat,{x:.33,z:.13,height:.52,width:.08});
    part(root,box(.9,.46,.4),coat,[0,.74,0]);
    part(root,box(.22,.42,.3),fringe,[.33,.45,0]);
    const head=new THREE.Group();head.position.set(.45,.88,0);head.rotation.z=graze?-1.1:.2;root.add(head);
    part(head,box(.32,.22,.2),coat,[.14,.05,0]);
    part(head,box(.12,.24,.12),fringe,[.1,-.14,0]);
    for(const s of [-1,1])arc(head,horn,.16,.04,Math.PI*.95,[-.06,.1,s*.12],[0,s*.75,0]);
  },
  emu(root,{graze}){
    const body=0x5a4e42,tail=0x4a4037,skin=0x8796a3,leg=0x6d6256;
    for(const s of [-1,1]){
      part(root,rod(.05,.55,.04),leg,[-.02,.62,s*.12],[0,0,-.12]);
      part(root,rod(.035,.42,.03),leg,[.02,.21,s*.12],[0,0,.15]);
      part(root,box(.2,.04,.1),leg,[.08,.02,s*.12]);
    }
    part(root,ball(.42),body,[-.05,1.08,0],[0,0,-.15],[1.15,.78,.78]);
    part(root,ball(.3),tail,[-.42,.92,0],[0,0,.4],[1,.7,.8]);
    const neck=new THREE.Group();neck.position.set(.3,1.2,0);neck.rotation.z=graze?-2.1:-.12;root.add(neck);
    part(neck,rod(.075,.62,.045),skin,[0,.31,0]);
    part(neck,box(.17,.13,.11),body,[.05,.66,0]);
    part(neck,box(.11,.045,.06),0x3a332d,[.17,.64,0]);
  },
  capybara(root,{variant}){
    const coat=coats.capybara[variant%coats.capybara.length],dark=0x3e2b1f;
    legs(root,dark,{x:.28,z:.15,height:.22,width:.09});
    part(root,ball(.34),coat,[0,.45,0],[0,0,0],[1.45,.95,.95]);
    part(root,box(.36,.3,.28),coat,[.48,.52,0]);
    part(root,box(.12,.16,.2),dark,[.67,.48,0]);
    for(const s of [-1,1])part(root,box(.05,.07,.06),dark,[.38,.7,s*.09]);
  },
  peafowl(root,{variant}){
    const male=variant===0,blue=0x1d4f91,green=0x2f6c45,brown=0x6e5a46,leg=0x8a7a6a;
    for(const s of [-1,1])part(root,rod(.02,.38,.018),leg,[0,.19,s*.07]);
    part(root,ball(.18),male?blue:brown,[0,.5,0],[0,0,0],[1.3,1,.85]);
    part(root,rod(.04,.3,.03),male?blue:brown,[.16,.72,0],[0,0,-.25]);
    part(root,box(.1,.08,.07),male?blue:brown,[.22,.88,0]);
    part(root,box(.02,.1,.02),male?blue:brown,[.2,.97,0]);
    if(male){
      // Display fan: a ring of thin feathers behind the bird.
      for(let i=0;i<9;i++){
        const a=-1.2+i*.3,feather=part(root,box(.04,.95,.12),green,[-.25,.55,0],[a,0,.25]);
        feather.geometry.translate(0,.47,0);
        part(feather,box(.05,.1,.1),0x2560b8,[0,.88,0]);
      }
    }else part(root,box(.4,.06,.18),brown,[-.25,.48,0],[0,0,.1]);
  },
};

function animal(kind,options){
  const root=new THREE.Group();
  species[kind](root,options);
  return root;
}

function propObject(kind,random){
  const root=new THREE.Group(),timber=0x7d5a3c,dark=0x5e4430;
  if(kind==='boulders'){
    part(root,ball(1.9),0x7c6f55,[0,-.55,0],[0,0,0],[1,.45,.85]);
    for(let i=0;i<6;i++){
      const a=i*1.1+random(),r=.4+random()*1.2,s=.45+random()*.5;
      part(root,new THREE.DodecahedronGeometry(s,0),[0x8f8b82,0x7c786f,0x9d978a][i%3],
        [Math.cos(a)*r,.12+random()*.35,Math.sin(a)*r],[random()*3,random()*3,0]);
    }
  }else if(kind==='hay'){
    part(root,box(1.2,.9,.7),dark,[0,.55,0]);
    part(root,box(1.25,.12,.75),timber,[0,1.05,0]);
    part(root,box(1.05,.55,.55),0xc8ad5d,[0,.62,0]);
    for(const x of [-.55,.55])for(const z of [-.32,.32])part(root,box(.09,1.1,.09),timber,[x,.55,z]);
    part(root,new THREE.CylinderGeometry(.42,.42,.75,7),0xd4bb6a,[1.2,.42,.4],[Math.PI/2,0,0]);
  }else if(kind==='tree'){
    part(root,rod(.22,3.2,.16),0x5b4332,[0,1.6,0]);
    const leaf=[0x5d7a3a,0x6b8642,0x52703a];
    for(let i=0;i<4;i++){
      const a=i*1.7+random(),r=i?.9:0;
      part(root,new THREE.IcosahedronGeometry(1.3+random()*.5,0),leaf[i%3],[Math.cos(a)*r,3.6+(i?-.3+random()*.6:.6),Math.sin(a)*r]);
    }
  }else if(kind==='trough'){
    part(root,box(1.5,.38,.55),0x6f7478,[0,.3,0]);
    part(root,box(1.38,.04,.43),0x587c8a,[0,.47,0]);
  }else if(kind==='shelter'){
    for(const x of [-1.2,1.2])for(const z of [-.9,.9])part(root,box(.14,z<0?2.1:1.6,.14),timber,[x,z<0?1.05:.8,z]);
    part(root,box(2.7,.1,2.2),0x51604a,[0,1.92,0],[-.24,0,0]);
    part(root,box(2.5,1.0,.08),timber,[0,.6,-.95]);
  }
  return root;
}

function draped(points,offset,terrain,colorAt){
  const contour=points.slice(0,-1).map(([x,z])=>new THREE.Vector2(x,z));
  const faces=THREE.ShapeUtils.triangulateShape(contour,[]);
  const vertices=[];
  for(const [a,b,c] of faces){
    // Keep every triangle facing up so the front-side material is lit.
    const A=contour[a],B=contour[b],C=contour[c];
    const up=(B.y-A.y)*(C.x-A.x)-(B.x-A.x)*(C.y-A.y)>0;
    for(const k of up?[a,b,c]:[a,c,b])vertices.push(contour[k].x,offset,contour[k].y);
  }
  const {positions}=drapeSurface(vertices,terrain,.05);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const colors=new Float32Array(positions.length);
  for(let i=0;i<positions.length;i+=3)colorAt(positions[i],positions[i+2]).toArray(colors,i);
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function wireTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  ctx.strokeStyle='rgba(104,106,98,1)';ctx.lineWidth=3;
  for(const v of [2,18,34,50]){ctx.beginPath();ctx.moveTo(0,v);ctx.lineTo(64,v);ctx.stroke();}
  for(const v of [2,34]){ctx.beginPath();ctx.moveTo(v,0);ctx.lineTo(v,64);ctx.stroke();}
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function signAtlas(names){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128*names.length;
  const ctx=canvas.getContext('2d');
  names.forEach((key,i)=>{
    const y=i*128,{name,latin}=zooSpecies[key]??zooGateSign;
    ctx.fillStyle='#204b46';ctx.fillRect(0,y,512,128);
    ctx.fillStyle='#e9a23b';ctx.fillRect(0,y,512,10);
    ctx.fillStyle='#efe1bf';ctx.textAlign='center';
    ctx.font='bold 46px sans-serif';ctx.fillText(name,256,y+70);
    ctx.font='italic 24px sans-serif';ctx.fillText(latin,256,y+106);
  });
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

// Built across several frames when the streamer provides `frame`, so the
// paddocks never cost one long main-thread task on phones.
export async function buildHighParkZoo(world,{frame=null,signal=null}={}){
  const pause=async()=>{
    if(!frame)return;
    await frame();
    // Release partial work if the player leaves before the Zoo finishes loading.
    if(signal?.aborted){disposeScene(root);solid.dispose();signal.throwIfAborted();}
  };
  const root=new THREE.Group();
  root.name='high-park:zoo-exhibits';
  root.userData={system:'zoo-exhibits',sources:zooSources,
    approximation:'OSM pen and fence geometry; species per 2016 master plan; animals, props and signs illustrative'};
  const terrain=world.terrain,clear=corridorClearance(world,zooBounds),solid=new Baker();
  const place=(object,[x,z],yaw=0,lift=0,scale=1)=>{
    object.position.set(x,terrain.at(x,z)+lift,z);object.rotation.y=yaw;object.scale.setScalar(scale);
    solid.object(object);
  };

  // Paddock ground: worn turf and earth draped on the terrain.
  const grounds=[];
  for(const pen of zooPens){
    // Trampled earth blends into worn turf; the pattern is illustrative.
    const dirt=new THREE.Color(pen.ground),turf=new THREE.Color(0x7c8a4e),random=seeded(pen.osmId);
    const phase=[random()*9,random()*9,random()*9];
    grounds.push(draped(pen.points,.04,terrain,(x,z)=>{
      const n=.5+.25*Math.sin(x*.23+phase[0])*Math.sin(z*.19+phase[1])+.25*Math.sin((x+z)*.11+phase[2]);
      return turf.clone().lerp(dirt,THREE.MathUtils.smoothstep(n,.3,.75));
    }));
  }
  const groundMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const ground=new THREE.Mesh(mergeGeometries(grounds),groundMaterial);
  grounds.forEach(g=>g.dispose());
  ground.name='zoo:paddock-ground';ground.receiveShadow=true;root.add(ground);

  await pause();
  // Fences: timber posts and rails with page-wire panels between them.
  const panels=[],timber=0x6f5036,post=box(.14,1,.14);
  for(const run of zooFenceRuns()){
    for(let i=1;i<run.points.length;i++){
      const a=run.points[i-1],b=run.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const steps=Math.max(1,Math.ceil(length/2.8));
      let previous=null;
      for(let s=0;s<=steps;s++){
        const t=s/steps,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        if(!clear(p,.08)){previous=null;continue;}
        const h=terrain.at(...p);
        if(s>0||i===1){
          const mesh=new THREE.Mesh(post.clone());mesh.userData.color=timber;
          mesh.position.set(p[0],h+.95,p[1]);mesh.scale.y=2.05;solid.object(mesh);
        }
        if(previous){
          const [px,pz,ph]=previous,dx=p[0]-px,dz=p[1]-pz,d=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx);
          for(const [level,size] of [[1.82,.1]]){
            const rail=new THREE.Mesh(box(d,size,.07));rail.userData.color=timber;
            rail.position.set((px+p[0])/2,(ph+h)/2+level,(pz+p[1])/2);rail.rotation.y=yaw;
            rail.rotation.z=Math.atan2(h-ph,d);solid.object(rail);
          }
          panels.push(px,ph+.15,pz,0,0, p[0],h+.15,p[1],d/1.25,0, p[0],h+1.8,p[1],d/1.25,1,
            px,ph+.15,pz,0,0, p[0],h+1.8,p[1],d/1.25,1, px,ph+1.8,pz,0,1);
        }
        previous=[p[0],p[1],h];
      }
    }
  }
  post.dispose();
  if(panels.length){
    const data=new Float32Array(panels),count=data.length/5,positions=new Float32Array(count*3),uvs=new Float32Array(count*2);
    for(let i=0;i<count;i++){positions.set(data.subarray(i*5,i*5+3),i*3);uvs.set(data.subarray(i*5+3,i*5+5),i*2);}
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
    geometry.computeVertexNormals();
    const wire=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map:wireTexture(),alphaTest:.5,
      side:THREE.DoubleSide,roughness:.7,metalness:.2}));
    wire.name='zoo:page-wire';root.add(wire);
  }

  await pause();
  // Exhibits: props first so animals avoid them, then the animals.
  const ponds=[];
  for(const pen of zooPens){
    const random=seeded(pen.osmId+7),{props,trees,animals}=zooPlacements(world,pen);
    for(const tree of trees)place(propObject('tree',random),tree.position,tree.yaw,0,tree.scale);
    for(const prop of props){
      if(prop.kind==='pond'){
        const [x,z]=prop.position,ring=[];
        for(let k=0;k<=12;k++){const a=k/12*Math.PI*2,r=prop.radius*(k===12?1:.78+random()*.22);ring.push([x+Math.cos(a)*r*1.25,z+Math.sin(a)*r]);}
        ring[12]=ring[0];
        ponds.push(draped(ring,.08,terrain,()=>new THREE.Color(0x4f7480)));
        for(let k=0;k<12;k+=2){
          const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(.22+random()*.12,0));stone.userData.color=0x8a857a;
          stone.position.set(ring[k][0],terrain.at(...ring[k])+.05,ring[k][1]);solid.object(stone);
        }
      }else place(propObject(prop.kind,random),prop.position,prop.yaw);
    }
    for(const item of animals)place(animal(item.species,item),item.position,item.yaw,0,item.scale);
    await pause();
  }
  if(ponds.length){
    const water=new THREE.Mesh(mergeGeometries(ponds),new THREE.MeshStandardMaterial({vertexColors:true,
      roughness:.15,metalness:.1,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    ponds.forEach(g=>g.dispose());water.name='zoo:ponds';root.add(water);
  }

  // A few free-roaming peafowl along the walkway, as at the real zoo.
  const random=seeded(4242),road=world.features.find(f=>f.osmId===DEER_PEN_ROAD);
  for(const [index,t] of [.18,.46,.71].entries()){
    const i=Math.floor(t*(road.points.length-1)),a=road.points[i],b=road.points[i+1];
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
    for(const side of [-1,1]){
      const p=[a[0]+dx*.5-dz/l*side*4.6,a[1]+dz*.5+dx/l*side*4.6];
      if(!clear(p,.4)||zooPens.some(pen=>pointInPolygon(p,pen.points)))continue;
      place(animal('peafowl',{variant:index===1?0:1}),p,random()*Math.PI*2);break;
    }
  }

  // Interpretive signs on the walkway side of each exhibit, plus the south
  // gateway where Deer Pen Road meets the service lane (master plan: "South
  // gateway with banners and pedestrian gate"). Board design is illustrative.
  const signs=zooSignPlacements(world).map(sign=>({...sign,key:sign.species,scale:1}));
  const gate=zooSouthGate(world);
  if(gate)signs.push({key:'gate',position:gate.position,facing:gate.facing,scale:1.7});
  const names=[...new Set(signs.map(s=>s.key))],quads=[];
  for(const sign of signs){
    const [x,z]=sign.position,y=terrain.at(x,z),yaw=sign.facing,k=sign.scale;
    const stand=new THREE.Group();
    for(const s of [-.62,.62])part(stand,box(.1,1.35,.1),0x4b3a2c,[s,.67,0]);
    part(stand,box(1.4,.42,.05),0x1b3d39,[0,1.18,-.03]);
    if(sign.key==='gate')for(const s of [-1.05,1.05]){
      // Banner poles flanking the gateway, in the Friends of High Park Zoo palette.
      part(stand,rod(.04,2.3,.03),0x3d3a36,[s,1.15,.1]);
      part(stand,box(.34,.8,.03),s<0?0x2e7d4f:0xe08a3c,[s+(s<0?.19:-.19),1.75,.1]);
    }
    place(stand,[x,z],yaw,0,k);
    const row=names.indexOf(sign.key),v0=1-(row+1)/names.length,v1=1-row/names.length;
    const c=Math.cos(yaw),s=Math.sin(yaw),corner=(u,h)=>[x+(c*u+s*.005)*k,y+h*k,z+(-s*u+c*.005)*k];
    const p=[corner(-.66,.98),corner(.66,.98),corner(.66,1.38),corner(-.66,1.38)];
    quads.push([p,[[0,v0],[1,v0],[1,v1],[0,v1]]]);
  }
  if(quads.length){
    const positions=[],uvs=[];
    for(const [p,uv] of quads)for(const k of [0,1,2,0,2,3]){positions.push(...p[k]);uvs.push(...uv[k]);}
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.computeVertexNormals();
    const panel=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map:signAtlas(names),roughness:.85}));
    panel.name='zoo:signs';root.add(panel);
  }

  const geometry=solid.build();
  if(geometry){
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.9}));
    mesh.name='zoo:animals-and-fences';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  root.userData.signs=signs.map(({species,osmId})=>({species,osmId}));
  return root;
}
