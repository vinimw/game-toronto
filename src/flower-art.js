// Spec 0076 (V10): one flower model for the planted beds of the islands and the harbour square (it replaces the stem-and-ball
// "lollipop"). Procedural and ESTIMATED: a thin stem with two leaves, a ring of six tilted petals (each double-sided) and a
// dark-gold centre, ~50 triangles. Unit size: the bloom is 0.34 m across and the stem 1 m tall; the caller scales it.
import * as THREE from 'three';

function build(triangles){
  const position=[];
  for(const t of triangles)position.push(...t);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.computeVertexNormals();return g;
}
// A kite from the origin out to (len) along +x, `width` wide, rising by `rise`; both faces.
function kite(len,width,rise,yaw,y){
  const c=Math.cos(yaw),s=Math.sin(yaw),at=(x,h,z)=>[x*c-z*s,y+h,x*s+z*c];
  const a=at(0,0,0),b=at(len*.45,rise*.45,width/2),d=at(len*.45,rise*.45,-width/2),e=at(len,rise,0);
  return [[...a,...b,...e],[...a,...e,...b],[...a,...e,...d],[...a,...d,...e]];
}
let cache=null;
export function flowerParts(){
  if(cache)return cache;
  const petals=[],leaves=[];
  for(let i=0;i<6;i++)petals.push(...kite(.17,.12,.07,i/6*Math.PI*2,1));
  leaves.push(...kite(.3,.1,.14,.6,.28),...kite(.26,.09,.12,3.7,.5));
  cache={
    stem:new THREE.CylinderGeometry(.012,.018,1,4,1,true).translate(0,.5,0),
    leaves:build(leaves),
    petals:build(petals),
    centre:new THREE.OctahedronGeometry(.045,0).translate(0,1.02,0)
  };
  return cache;
}
const GREEN=new THREE.Color(0x4d7a3c),CENTRE=new THREE.Color(0xc99a1c);
// Adds one flower to a batch (the toronto-batch `add(geometry,matrix,color)` shape) at ground point (x,y,z).
export function addFlower(batch,x,y,z,{height=.4,colour,turn=0,size=1}={}){
  const p=flowerParts(),m=new THREE.Matrix4();
  const at=(sx,sy,sz)=>m.compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),turn),new THREE.Vector3(sx,sy,sz)).clone();
  batch.add(p.stem,at(1,height,1),GREEN);
  batch.add(p.leaves,at(size*.8,height,size*.8),GREEN);
  batch.add(p.petals,at(size,height,size),colour instanceof THREE.Color?colour:new THREE.Color(colour));
  batch.add(p.centre,at(size,height,size),CENTRE);
}
