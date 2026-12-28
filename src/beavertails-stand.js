import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundY} from './toronto-ground.js';
import {STAND,TABLE,STAND_ID,standObstacles,standSector} from './beavertails-spot.js';

// Spec 0223: the BeaverTails kiosk and its picnic table (the plan and the coordinates are in beavertails-spot.js).
const colorize=(geometry,color)=>{
  const c=new THREE.Color(color),count=geometry.attributes.position.count,colors=new Float32Array(count*3);
  for(let i=0;i<count;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geometry;
};
const plain=geometry=>{const g=geometry.index?geometry.toNonIndexed():geometry;g.deleteAttribute('uv');return g;};
const box=(w,h,d,x,y,z,color)=>colorize(plain(new THREE.BoxGeometry(w,h,d)).translate(x,y,z),color);

const RED=0xb3202c,CREAM=0xf3e8cf,DARK=0x3a2a22,WOOD=0x8a5a3c,CHOC=0x4a2a1a;
function signTexture(){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;
  const g=canvas.getContext('2d');
  g.fillStyle='#8f1a26';g.fillRect(0,0,768,192);
  g.strokeStyle='#e9c46a';g.lineWidth=8;g.strokeRect(8,8,752,176);
  g.textAlign='center';g.textBaseline='middle';
  g.font='italic 700 100px "Brush Script MT","Segoe Script","Snell Roundhand",cursive';g.fillStyle='#fff3d0';g.fillText('BeaverTails',384,84);
  g.font='600 30px Georgia, "Times New Roman", serif';g.fillStyle='#e9c46a';g.fillText('FRESH · HOT · PASTRIES',384,150);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
function menuTexture(){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=320;
  const g=canvas.getContext('2d');
  g.fillStyle='#2b2a28';g.fillRect(0,0,256,320);g.strokeStyle='#a9794f';g.lineWidth=10;g.strokeRect(5,5,246,310);
  g.textAlign='center';g.textBaseline='middle';
  g.font='700 38px Georgia, "Times New Roman", serif';g.fillStyle='#f3e8cf';g.fillText('MENU',128,48);
  g.fillStyle='#e9c46a';g.fillRect(40,78,176,3);
  g.font='600 28px Georgia, "Times New Roman", serif';g.fillStyle='#f3e8cf';
  g.fillText('Chocolate',128,128);g.fillText('Cinnamon',128,176);g.fillText('Maple',128,224);
  g.font='700 34px Georgia, "Times New Roman", serif';g.fillStyle='#e9c46a';g.fillText('$4',128,280);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// A flat pastry: an oval slab with a chocolate top (the BeaverTail itself).
const tail=(x,y,z,yaw=0)=>{
  const dough=plain(new THREE.CylinderGeometry(.19,.19,.04,14)).scale(1,1,.55).rotateY(yaw).translate(x,y,z);
  const top=plain(new THREE.CylinderGeometry(.16,.16,.02,14)).scale(1,1,.5).rotateY(yaw).translate(x,y+.03,z);
  return [colorize(dough,0xd9a45b),colorize(top,CHOC)];
};

export function buildStand(){
  const {x,z,yaw,width,depth,height}=STAND,base=groundY(x,z);
  const root=new THREE.Group();root.name='toronto:beavertails';root.position.set(x,base,z);root.rotation.y=yaw;
  const w=width,d=depth,front=d/2; // local +z is the front (the serving window)
  const parts=[
    box(w,.2,d,0,.1,0,0x6b6259), // plinth
    box(w,1.0,d,0,.7,0,RED), // lower walls, red
    box(w,1.2,.12,0,1.9,-front+.06,CREAM), // back wall
    box(.12,1.2,d,-w/2+.06,1.9,0,CREAM),box(.12,1.2,d,w/2-.06,1.9,0,CREAM), // side walls
    box(w,.14,d+.3,0,height+.07,.08,0x7a1a24), // roof slab with a front overhang
    box(w-.1,.1,.5,0,1.32,front+.22,0xcfcfcf), // steel serving counter, sticking out
    box(w-.3,.35,.05,0,1.12,front-.02,DARK), // front panel under the counter
    box(.1,1.2,.1,-w/2+.05,1.9,front-.05,DARK),box(.1,1.2,.1,w/2-.05,1.9,front-.05,DARK), // window posts
    box(1.5,.6,.5,.5,1.62,-front+.4,0x5a5148), // griddle block inside
    box(.9,.5,.08,-1.05,1.9,-front+.15,0xefe3c4), // price board inside
  ];
  // Striped awning over the window: red and cream bands sloping forward.
  const bands=8,bw=w/bands;
  for(let i=0;i<bands;i++){
    const g=new THREE.BufferGeometry(),x0=-w/2+i*bw,x1=x0+bw,yt=height-.02,yb=height-.5,zt=front-.05,zb=front+.7;
    g.setAttribute('position',new THREE.Float32BufferAttribute([x0,yt,zt,x0,yb,zb,x1,yb,zb,x0,yt,zt,x1,yb,zb,x1,yt,zt],3));
    g.computeVertexNormals();parts.push(colorize(g,i%2?CREAM:RED));
  }
  parts.push(box(w,.1,.04,0,height-.52,front+.7,RED)); // valance
  // A few finished tails on the counter and a stack in a tray.
  for(const [tx,tz,ty] of [[-1.0,front+.2,1.4],[-.4,front+.28,1.4],[.2,front+.2,1.4]])parts.push(...tail(tx,ty,tz,.2));
  parts.push(box(.5,.05,.35,.9,1.39,front+.22,0xe8e0cc),...tail(.9,1.43,front+.22,0),...tail(.9,1.47,front+.22,.4));
  // The picnic table beside it (in world frame, the stand's root turns it back).
  const tx=TABLE.x-x,tz=TABLE.z-z,tbl=(ww,hh,dd,lx,ly,lz,c)=>box(ww,hh,dd,tx+lx,ly,tz+lz,c);
  parts.push(tbl(TABLE.width,.07,TABLE.depth,0,.78,0,WOOD),tbl(TABLE.width,.06,.28,0,.45,-.62,WOOD),tbl(TABLE.width,.06,.28,0,.45,.62,WOOD));
  for(const sx of [-.75,.75])parts.push(tbl(.07,.75,.07,sx,.4,-.3,0x6b4a30),tbl(.07,.75,.07,sx,.4,.3,0x6b4a30),tbl(.06,.06,1.3,sx,.28,0,0x6b4a30));
  // A tail on the table too, in its red paper sleeve.
  parts.push(tbl(.22,.18,.16,-.4,.9,.05,RED),...tail(TABLE.x-x-.4,.98,TABLE.z-z+.05,.3));
  const body=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  body.castShadow=body.receiveShadow=true;
  const sign=signTexture(),menu=menuTexture();
  const board=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.65),new THREE.MeshLambertMaterial({map:sign}));
  board.position.set(0,height+.52,front+.04);board.rotation.x=-.12;
  const boardBack=new THREE.Mesh(new THREE.BoxGeometry(2.7,.75,.06),new THREE.MeshLambertMaterial({color:0x5a1018}));
  boardBack.position.set(0,height+.52,front-.0);boardBack.rotation.x=-.12;
  const menuBoard=new THREE.Mesh(new THREE.PlaneGeometry(.6,.75),new THREE.MeshLambertMaterial({map:menu}));
  menuBoard.position.set(w/2+.34,1.55,front+.05);
  root.add(body,boardBack,board,menuBoard);
  root.updateMatrixWorld(true);
  const triangles=body.geometry.attributes.position.count/3+8;
  return {root,obstacles:standObstacles(),triangles,dispose(){
    root.removeFromParent();body.geometry.dispose();body.material.dispose();
    for(const m of [board,boardBack,menuBoard]){m.geometry.dispose();m.material.dispose();}sign.dispose();menu.dispose();
  }};
}
// The sector that holds the stand builds it (toronto-scene.js and toronto-corridor.js call this for each sector they load).
export function buildBeaverTailsStand(sectorId){
  if(sectorId!==standSector())return null;
  const built=buildStand();
  return {root:built.root,obstacles:built.obstacles.filter(o=>o.sector===sectorId),triangles:built.triangles,dispose:built.dispose};
}
