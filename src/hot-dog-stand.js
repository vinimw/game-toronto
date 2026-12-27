import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Spec 0211: the hot dog stand inside High Park, on the lawn beside the main path just south of the north gate, its counter turned
// to the path. Illustrative (not a surveyed object): a red cart with a striped umbrella, a steam tray and a sign. It sells one
// product, the hot dog ($2, economy.js), straight from the action key (shops.js). Positions are local metres of the park frame.
export const STAND_ID='hot-dog-stand';
// The six carts: the first by the gate, the rest spread along West Road and Spring Road (positions picked on the OSM path lines, 4 m to
// the side, each counter turned to its path). `id`: the first keeps the plain id, the others are numbered.
const cart=(n,place,x,z,yaw)=>({id:n===1?STAND_ID:`${STAND_ID}-${n}`,name:`Hot dog stand · ${place}`,place,x,z,yaw,width:1.9,depth:.95,height:1.0});
export const STANDS=Object.freeze([
  cart(1,'High Park gate',-11.6,-80,-Math.PI/2), // yaw -90 deg: the counter (local +Z) faces west, to the path
  cart(2,'West Road, north',-72.8,72.7,-2.218),
  cart(3,'West Road, middle',-192.1,204.8,.603),
  cart(4,'West Road, south',-232.4,371.8,-1.301),
  cart(5,'West Road, far south',-213.4,570.8,1.689),
  cart(6,'Spring Road',134.6,40,2.776),
]);
export const hotDogStand=STANDS[0];
// Streaming bounds [west,north,east,south] around a cart (the sector loads only when she is near).
export const standBounds=s=>[s.x-8,s.z-8,s.x+8,s.z+8];
export const hotDogStandBounds=standBounds(hotDogStand);
const round=n=>Math.round(n*100)/100;
// The spot she buys from: in front of the counter, looking at it. The game's yaw: 0 faces north (-z).
export function hotDogStandAnchors(stands=STANDS){
  return stands.map(({id,name,x,z,yaw})=>{
    const out=[Math.sin(yaw)*1.9,Math.cos(yaw)*1.9],position=[round(x+out[0]),round(z+out[1])];
    return {id:id+':counter',label:name,landmark:id,position,yaw:round(Math.atan2(-(x-position[0]),-(z-position[1]))),content:'pending'};
  });
}
export function hotDogStandObstacles(stand=hotDogStand){
  const {id,x,z,yaw,width,depth,height}=stand;
  return [{id:id+':cart',sector:'high-park-hot-dog-stand',kind:'wall',x,z,yaw,halfX:width/2+.1,halfZ:depth/2+.1,height}];
}
// The map's entries for the carts (the places list and the badges): `place` kinds draw a food badge and take a route.
export const hotDogStandPlaces=(stands=STANDS)=>hotDogStandAnchors(stands).map((a,i)=>({id:stands[i].id,name:stands[i].name,full:stands[i].name,place:true,
  address:stands[i].place,entrance:a.position,destination:a.position,arrivalRadius:4,reached:'Hot dog stand: press E to buy a hot dog ($2).'}));

const colorize=(geometry,color)=>{
  const c=new THREE.Color(color),count=geometry.attributes.position.count,colors=new Float32Array(count*3);
  for(let i=0;i<count;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geometry;
};
const plain=geometry=>{const g=geometry.index?geometry.toNonIndexed():geometry;g.deleteAttribute('uv');return g;};
const box=(w,h,d,x,y,z,color)=>colorize(plain(new THREE.BoxGeometry(w,h,d)).translate(x,y,z),color);

function signTexture(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f3e6c4';ctx.fillRect(0,0,512,160);
  ctx.strokeStyle='#b3261e';ctx.lineWidth=10;ctx.strokeRect(6,6,500,148);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 76px Georgia, "Times New Roman", serif';ctx.fillStyle='#b3261e';ctx.fillText('HOT DOGS',256,62);
  ctx.font='bold 46px Georgia, "Times New Roman", serif';ctx.fillStyle='#3a2a1a';ctx.fillText('$2 · 10 min boost',256,124);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

export function buildHotDogStand(stand=hotDogStand){
  const {x,z,yaw,width,depth,height}=stand;
  const root=new THREE.Group();root.name='high-park:'+stand.id;root.position.set(x,0,z);root.rotation.y=yaw;
  const parts=[
    box(width,.12,depth,0,.42,0,0x4a4a4a), // chassis
    box(width,.5,depth,0,.73,0,0xb3261e), // red body
    box(width+.1,.07,depth+.12,0,height-.03,0,0xcfcfcf), // steel counter top
    box(width*.62,.3,.05,0,.7,depth/2+.01,0x7a1812), // front panel
    box(.06,1.45,.06,-width/2+.12,height+.7,-depth/2+.1,0x8a8a8a), // umbrella pole
    box(width*.5,.08,.5,width*.22,height+.1,.1,0xdca43c), // steam tray
    box(.5,.12,.4,-width*.28,height+.05,.1,0x6e6e6e), // griddle
    box(.12,.3,.12,width*.16,height+.2,.25,0xe8d9a8), // bun stack
  ];
  // Wheels and handle.
  for(const sx of [-1,1])parts.push(colorize(plain(new THREE.CylinderGeometry(.27,.27,.07,14)).rotateZ(Math.PI/2).translate(sx*(width/2+.02),.27,0),0x222222));
  parts.push(box(.07,.07,.6,width/2-.1,.5,-depth/2-.3,0x4a4a4a));
  // Striped umbrella: sixteen alternating red and cream wedges.
  const wedges=16,top=height+1.5,rim=top-.45,radius=1.45;
  for(let i=0;i<wedges;i++){
    const a0=i/wedges*Math.PI*2,a1=(i+1)/wedges*Math.PI*2,g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([0,top,0,Math.cos(a0)*radius,rim,Math.sin(a0)*radius,Math.cos(a1)*radius,rim,Math.sin(a1)*radius],3));
    g.computeVertexNormals();parts.push(colorize(g,i%2?0xf1e7cf:0xc8322a));
  }
  const body=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  body.castShadow=body.receiveShadow=true;body.position.set(0,0,0);
  const map=signTexture();
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.47),new THREE.MeshLambertMaterial({map}));
  sign.position.set(0,height+.62,-depth/2+.05);sign.rotation.x=-.18;
  const signBack=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.47),new THREE.MeshLambertMaterial({color:0x7a1812}));
  signBack.position.copy(sign.position);signBack.position.z-=.01;signBack.rotation.set(-.18,Math.PI,0);
  root.add(body,sign,signBack);
  root.updateMatrixWorld(true);
  const triangles=body.geometry.attributes.position.count/3+4;
  return {root,obstacles:hotDogStandObstacles(stand),triangles,dispose(){
    root.removeFromParent();body.geometry.dispose();body.material.dispose();
    for(const m of [sign,signBack]){m.geometry.dispose();m.material.dispose();}map.dispose();
  }};
}
