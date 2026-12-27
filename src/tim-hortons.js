// Spec 0198: every Tim Hortons on the map gets a storefront, a way to buy a coffee and a place to be found on the map.
// Positions come from src/tim-hortons-stores.js (tools/art/plan_tim_hortons_stores.mjs, local OSM only). The shopfront follows the
// depth of the Forest Hill Village fronts (spec 0088): glass set forward of the wall with the room seen through it, a recessed door,
// a fascia with the name and a striped awning. Its proportions are ESTIMATED; no photo is copied or shipped.
import * as THREE from 'three';
import {TIM_HORTONS_STORES} from './tim-hortons-stores.js';
import {TIM_HORTONS_DRAWN} from './tim-hortons-drawn.js';
import {Batch,place} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {polygonObstacle} from './world-obstacles.js';

export const TIM_HORTONS_NAME='Tim Hortons';
export const storeSector=sector=>TIM_HORTONS_STORES.filter(s=>s.sector===sector);
export const anchorId=store=>`tim-hortons:${store.id}`;
export const shopId=store=>`tim-hortons-${store.id}`;
const round=v=>Math.round(v*100)/100;
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)

// ESTIMATED proportions, metres. `glass`: how far the shopfront stands out from the wall (kept small: the sidewalk stays free).
export const TIM={glass:.5,door:1.5,recess:.3,pier:.42,sill:.6,head:2.55,fascia:[2.72,3.7],awning:1.1,stand:2.2,unitDepth:6};

// The shop and its way into the world: a spot on the sidewalk in front of the door, facing it.
export function timHortonsAnchors(stores=TIM_HORTONS_STORES){
  return stores.map(s=>{
    const position=[round(s.x+s.nx*TIM.stand),round(s.z+s.nz*TIM.stand)];
    return {id:anchorId(s),label:`${TIM_HORTONS_NAME} · coffee`,landmark:'tim-hortons',position,yaw:Math.round(yawTo(position,[s.x,s.z])*1000)/1000,content:'pending'};
  });
}
// One shop per storefront: the same coffee menu (spec 0198), no memory (the trigger of a memory names a location id; none names these).
export const TIM_HORTONS_PRODUCTS=Object.freeze(['double-double','iced-coffee','hot-chocolate','breakfast-sandwich']);
export const timHortonsShops=(stores=TIM_HORTONS_STORES)=>stores.map(s=>({id:shopId(s),name:TIM_HORTONS_NAME,kind:'cafe',anchor:anchorId(s),district:'Toronto',products:[...TIM_HORTONS_PRODUCTS],approved:true,chain:'tim-hortons'}));

// What blocks: the shopfront shell (a thin box in front of the wall) or, for a free-standing unit, the whole small building.
export function storeFootprint(s){
  const n=[s.nx,s.nz],u=[s.ux,s.uz],w=s.w/2,front=TIM.glass+.12,back=s.standalone?-(s.d??TIM.unitDepth):0;
  const at=(a,b)=>[round(s.x+u[0]*a+n[0]*b),round(s.z+u[1]*a+n[1]*b)];
  return [at(-w,back),at(w,back),at(w,front),at(-w,front)];
}
export const storeObstacle=s=>({...polygonObstacle(`tim-hortons:${s.id}`,storeFootprint(s),{kind:s.standalone?'building':'furniture',landmark:'tim-hortons'}),height:s.standalone?3.8:3.1});

let signTexture=null;
// The fascia: red board, white script name, a cream rule underneath. One shared texture for every store.
function sign(){
  if(signTexture||typeof document==='undefined')return signTexture;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const g=canvas.getContext('2d');
  g.fillStyle='#c8102e';g.fillRect(0,0,512,128);
  g.fillStyle='#f4e9d0';g.fillRect(0,112,512,6);
  g.textAlign='center';g.textBaseline='middle';
  g.font='italic 700 74px "Brush Script MT","Segoe Script","Snell Roundhand",cursive';
  g.fillStyle='#fff8ea';g.fillText(TIM_HORTONS_NAME,256,58);
  signTexture=new THREE.CanvasTexture(canvas);signTexture.colorSpace=THREE.SRGBColorSpace;signTexture.anisotropy=4;
  return signTexture;
}

const RED=0xc8102e,CREAM=0xf1e6cf,BROWN=0x5a3b2c,DARK=0x2b211d,WOOD=0x8a5a3c,BRICK=0x8b4a3a;
const box=new THREE.BoxGeometry(1,1,1);
// Local frame of one store: x along the wall (left to right as seen from the street), y up, z out from the wall.
function addStore(parts,s,y0){
  const {solid,lit,glass,board}=parts,W=Math.min(s.w,7.2),P=s.depth??TIM.glass,yaw=Math.atan2(s.nx,s.nz),half=W/2,door=TIM.door/2;
  // `handed`: mirrors x so the sign reads left to right whichever way the wall's outline was drawn.
  const handed=(s.ux*s.nz-s.uz*s.nx)>0?1:-1;
  const world=(x,zz)=>{const l=x*handed;return [s.x+s.ux*l+s.nx*zz,s.z+s.uz*l+s.nz*zz];};
  const b=(x0,x1,ya,yb,z0,z1,color,target=solid)=>{
    const [wx,wz]=world((x0+x1)/2,(z0+z1)/2);
    target.add(box,place(wx,y0+(ya+yb)/2,wz,yaw,[x1-x0,yb-ya,z1-z0]),color);
  };
  const at=(x,y,zz)=>{const [wx,wz]=world(x,zz);return [wx,y0+y,wz];};
  const K=P/.7; // the room was drawn for a 0.7 m deep shell: its depths scale with the actual one
  const r=(x0,x1,ya,yb,z0,z1,color,target=solid)=>b(x0,x1,ya,yb,z0*K,z1*K,color,target);
  if(s.standalone){ // a small brick unit: walls up to a flat roof with a parapet; the front is the shopfront
    const d=s.d??TIM.unitDepth;
    b(-half,half,0,3.8,-d,-.05,BRICK);b(-half-.06,half+.06,3.8,4.05,-d-.06,.06,0x6f3d30);
  }
  // Back wall of the room (paint over the wall), floor and ceiling.
  b(-half,half,0,TIM.head+.15,0,.06,CREAM);
  b(-half,half,.01,.03,0,P,0x6c4e3d);
  b(-half,half,TIM.head+.1,TIM.head+.18,0,P,0xe9e1d0);
  // Piers at both ends.
  for(const sd of [-1,1])b(sd>0?half-TIM.pier:-half,sd>0?half:-half+TIM.pier,0,TIM.fascia[0],0,P+.08,BROWN);
  // Windows on both sides of the door: sill, mullions, head, tinted glass and the room behind.
  for(const sd of [-1,1]){
    const x0=sd>0?door+.18:-half+TIM.pier,x1=sd>0?half-TIM.pier:-door-.18,span=x1-x0,mid=(x0+x1)/2;
    b(x0,x1,0,TIM.sill,0,P+.05,WOOD);b(x0,x1,TIM.sill,TIM.sill+.05,P-.02,P+.09,DARK);
    b(x0,x1,TIM.head,TIM.head+.1,P-.02,P+.06,DARK);
    const n=Math.max(1,Math.round(span/1.7));
    for(let i=0;i<=n;i++)b(x0+span*i/n-.03,x0+span*i/n+.03,TIM.sill,TIM.head,P-.02,P+.04,DARK);
    b(x0,x1,TIM.sill+.05,TIM.head,P,P+.01,0x8fa8ad,glass);
    // The room: counter and till, stools, a shelf of cups, a lit menu board and a ceiling panel.
    r(mid-span*.35,mid+span*.35,0,.95,.12,.5,WOOD);r(mid-span*.35,mid+span*.35,.95,1,.1,.54,0xe6dccb);
    r(mid-.2,mid+.2,1,1.28,.18,.4,DARK);
    for(const k of [-.55,.2,.6]){const cx=mid+span*k*.5;r(cx-.12,cx+.12,.45,.5,.42,.64,DARK);r(cx-.025,cx+.025,0,.45,.52,.55,DARK);}
    r(mid-span*.3,mid+span*.3,1.55,1.6,.06,.3,WOOD);
    for(let i=0;i<4;i++){const cx=mid-span*.28+i*span*.18;r(cx,cx+.12,1.6,1.78,.12,.24,RED);}
    r(mid-span*.34,mid+span*.34,1.85,2.35,.06,.1,0xffe2a8,lit);
    r(mid-.5,mid+.5,TIM.head+.05,TIM.head+.1,.15,.45,0xfff4d6,lit);
  }
  // The door: set back in a vestibule with red side walls, a dark frame, a glass leaf, a bar handle and a lit OPEN strip.
  b(-door,-door+.06,0,TIM.head+.1,TIM.recess,P+.04,DARK);b(door-.06,door,0,TIM.head+.1,TIM.recess,P+.04,DARK);
  b(-door,door,TIM.head,TIM.head+.1,TIM.recess,P+.04,DARK);
  b(-door-.2,-door,0,TIM.head,TIM.recess,P,RED);b(door,door+.2,0,TIM.head,TIM.recess,P,RED);
  b(-door,door,0,.02,TIM.recess,P,0x4a3b32);
  b(-door+.04,door-.04,.05,TIM.head-.05,TIM.recess+.02,TIM.recess+.035,0x9bb4b8,glass);
  b(-.04,.04,.9,1,TIM.recess+.04,TIM.recess+.07,0xd8d8d4);b(-.5,.5,TIM.head-.5,TIM.head-.12,TIM.recess+.04,TIM.recess+.05,0xfff0cc,lit);
  // Fascia with cream rules, and the sign board on its front.
  const [f0,f1]=TIM.fascia;
  b(-half-.05,half+.05,f0,f1,P-.02,P+.2,RED);
  b(-half-.07,half+.07,f1,f1+.07,P-.04,P+.22,CREAM);b(-half-.07,half+.07,f0-.07,f0,P-.04,P+.22,CREAM);
  const x0=-half+.15,x1=half-.15,h=Math.min(f1-f0-.16,(x1-x0)/4),top=(f0+f1)/2+h/2,bottom=top-h;
  board.quad(at(x0,bottom,P+.205),at(x1,bottom,P+.205),at(x1,top,P+.205),at(x0,top,P+.205),0xffffff,[s.nx,0,s.nz],[[0,0],[1,0],[1,1],[0,1]]);
  // Awning over the windows: alternating red and cream bands sloping down to the front, with a valance.
  const A=TIM.awning,ya=f0-.05,yb=f0-.32,nb=Math.max(4,Math.round(W/.55));
  for(let i=0;i<nb;i++){
    const a=-half+W*i/nb,c=-half+W*(i+1)/nb,col=i%2?CREAM:RED;
    solid.quad(at(a,ya,P+.2),at(c,ya,P+.2),at(c,yb,P+A),at(a,yb,P+A),col,[0,1,0]);
    solid.quad(at(a,yb-.02,P+A),at(c,yb-.02,P+A),at(c,ya-.02,P+.2),at(a,ya-.02,P+.2),0x6e1522,[0,-1,0]);
  }
  b(-half,half,yb-.14,yb,P+A-.03,P+A+.01,RED);
}

// Spec 0198 (revisão 2): the same shopfront set INTO a building (toronto-buildings.js): the glass sits at the wall line and the room
// lies behind it, inside the footprint, so the interior is real and seen through the glass. `depth`: how deep the room is.
export const timParts=()=>({solid:new Batch(),lit:new Batch(),glass:new Batch(),board:new Batch()});
export function addTimFront(parts,frame,y0,depth=2.6){
  const back=depth+.15; // the glass stands .15 m behind the wall line
  addStore(parts,{...frame,x:frame.x-frame.nx*back,z:frame.z-frame.nz*back,depth},y0);
}
export function timMeshes(parts,quality,name){
  const root=new THREE.Group();root.name='tim-hortons:'+name;
  const owned=[],mats=[];
  const mesh=(batch,material,part)=>{
    if(batch.empty)return;
    const geometry=batch.geometry();owned.push(geometry);mats.push(material);
    const m=new THREE.Mesh(geometry,material);m.name='tim-hortons:'+part;
    m.castShadow=part==='solid'&&quality!=='low';m.receiveShadow=part==='solid';root.add(m);
  };
  mesh(parts.solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.02,side:THREE.DoubleSide}),'solid');
  mesh(parts.lit,new THREE.MeshBasicMaterial({vertexColors:true}),'lit');
  mesh(parts.glass,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.08,metalness:.2,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}),'glass');
  const texture=sign();
  mesh(parts.board,new THREE.MeshBasicMaterial(texture?{map:texture,side:THREE.DoubleSide}:{color:RED,side:THREE.DoubleSide}),'sign');
  return {root,triangles:parts.solid.triangles+parts.lit.triangles+parts.glass.triangles+parts.board.triangles,
    dispose(){root.removeFromParent();for(const g of owned)g.dispose();for(const m of mats)m.dispose();}};
}

// One sector's storefronts: four meshes (opaque, lit, glass, sign), however many shops it holds. The Broadway one keeps its own frontage (spec 0082).
export function buildTimHortonsStores(sector,quality='high',stores=storeSector(sector)){
  // Spec 0198: where the building itself carries the hollow shopfront (toronto-buildings.js), nothing is added in front of it.
  const list=stores.filter(s=>!s.existing&&!TIM_HORTONS_DRAWN.has(s.id));
  if(!list.length)return null;
  const parts=timParts();
  for(const s of list)addStore(parts,s,groundY(s.x,s.z));
  const built=timMeshes(parts,quality,'stores:'+sector);
  return {root:built.root,mesh:built.root,triangles:built.triangles,count:list.length,obstacles:list.map(storeObstacle),dispose:built.dispose};
}
