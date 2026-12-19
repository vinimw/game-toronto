// Spec 0076 (V10): the flower models and the soil of the planted beds (islands and harbour square). Procedural and ESTIMATED.
// Three kinds, all single-sided and about 30 triangles so a bed can be dense: a daisy (eight narrow petals round a gold eye), a tulip
// (a cup of five upright petals) and a bloom (six open petals with a smaller raised ring inside, like a cosmos or a rose); each has a
// stem, two leaves and a low rosette of leaves at its foot. Unit size: the bloom is 0.34 m across and the stem 1 m tall.
import * as THREE from 'three';

// A kite petal from the origin out to `len` along +x (width `width`, rising by `rise`), facing up; `yaw` turns it round the stem.
function kite(out,len,width,rise,yaw,y,x0=0){
  const c=Math.cos(yaw),s=Math.sin(yaw),at=(x,h,z)=>[(x0+x)*c-z*s,y+h,(x0+x)*s+z*c];
  out.push(...at(0,0,0),...at(len*.45,rise*.45,width/2),...at(len,rise,0),...at(0,0,0),...at(len,rise,0),...at(len*.45,rise*.45,-width/2));
}
const geometry=list=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(list,3));g.computeVertexNormals();return g;
};
let cache=null;
export const FLOWER_KINDS=Object.freeze(['daisy','tulip','bloom']);
export function flowerParts(){
  if(cache)return cache;
  const daisy=[],tulip=[],bloom=[],bloomInner=[],leaves=[],rosette=[];
  for(let i=0;i<8;i++)kite(daisy,.2,.07,.02,i/8*Math.PI*2,1,.03);
  for(let i=0;i<5;i++)kite(tulip,.17,.13,.15,i/5*Math.PI*2,1,.0);
  for(let i=0;i<6;i++)kite(bloom,.19,.14,.06,i/6*Math.PI*2,1);
  for(let i=0;i<4;i++)kite(bloomInner,.11,.1,.12,i/4*Math.PI*2+.4,1.015);
  kite(leaves,.32,.11,.16,.6,.3);kite(leaves,.27,.1,.13,3.7,.52);
  for(let i=0;i<3;i++)kite(rosette,.3,.12,.1,i/3*Math.PI*2+.3,.01);
  cache={
    stem:new THREE.CylinderGeometry(.012,.018,1,3,1,true).translate(0,.5,0),
    leaves:geometry(leaves),rosette:geometry(rosette),
    daisy:geometry(daisy),tulip:geometry(tulip),bloom:geometry(bloom),bloomInner:geometry(bloomInner),
    eye:new THREE.CylinderGeometry(.06,.06,.02,8).translate(0,1.02,0),
    bud:new THREE.OctahedronGeometry(.04,0).translate(0,1.03,0)
  };
  return cache;
}
const GREEN=new THREE.Color(0x4d7a3c),LEAF=new THREE.Color(0x5e8d44),GOLD=new THREE.Color(0xe9b822),DEEP=new THREE.Color(0xb7791d);
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),S=new THREE.Vector3();
// Adds one flower to a batch (the toronto-batch `add(geometry,matrix,color)` shape) at ground point (x,y,z).
export function addFlower(batch,x,y,z,{height=.4,colour,turn=0,size=1,kind='bloom'}={}){
  const p=flowerParts(),c=colour instanceof THREE.Color?colour:new THREE.Color(colour);
  const at=(sx,sy,sz)=>M.compose(V.set(x,y,z),Q.setFromAxisAngle(Y,turn),S.set(sx,sy,sz)).clone();
  batch.add(p.stem,at(1,height,1),GREEN);
  batch.add(p.rosette,at(size*.9,1,size*.9),LEAF);
  batch.add(p.leaves,at(size*.8,height,size*.8),GREEN);
  if(kind==='tulip'){batch.add(p.tulip,at(size,height,size),c);batch.add(p.bud,at(size,height,size),c.clone().multiplyScalar(.8));return;}
  if(kind==='daisy'){batch.add(p.daisy,at(size*1.1,height,size*1.1),new THREE.Color(0xf6f2e8));batch.add(p.eye,at(size,height,size),GOLD);return;}
  batch.add(p.bloom,at(size,height,size),c);
  batch.add(p.bloomInner,at(size,height,size),c.clone().lerp(new THREE.Color(0xffffff),.35));
  batch.add(p.eye,at(size*.7,height,size*.7),DEEP);
}
// Kind by a hash of the position: roughly half blooms, a third daisies, the rest tulips.
export function flowerKind(x,z){const h=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;return h<.5?'bloom':h<.83?'daisy':'tulip';}

const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,zi]=ring[i],[xj,zj]=ring[j];if((zi>p[1])!==(zj>p[1])&&p[0]<(xj-xi)*(p[1]-zi)/(zj-zi)+xi)hit=!hit;}return hit;};
const SOILS=[0x54402e,0x5b442f,0x4e3a29,0x624a33,0x58412c];
// A tilled bed: a grid of 1.1 m patches in five browns (rows run along x, a little lighter on every other row) and loose clods and
// pebbles on top, where `height(x,z)` is the ground and `top` lifts the soil above it.
export function drawSoil(b,ring,height,{top=.05,random=Math.random}={}){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),w=Math.min(...xs),e=Math.max(...xs),n=Math.min(...zs),s=Math.max(...zs),step=.7;
  const col=SOILS.map(h=>new THREE.Color(h)),pts=[];
  // A base sheet under the patches so the ragged edge never shows the ground through.
  const tris=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
  for(const [i,j,k] of tris)b.ground.tri([ring[i][0],height(...ring[i])+top-.01,ring[i][1]],[ring[j][0],height(...ring[j])+top-.01,ring[j][1]],[ring[k][0],height(...ring[k])+top-.01,ring[k][1]],col[0],[0,1,0]);
  for(let i=0,x=w;x<e;x+=step,i++)for(let j=0,z=n;z<s;z+=step,j++){
    const cx=x+step/2,cz=z+step/2;if(!inside([cx,cz],ring))continue;
    const c=col[Math.floor(random()*col.length)].clone().multiplyScalar(j%2?1.04:.97);
    const a=[x,height(x,z)+top,z],q=[x+step,height(x+step,z)+top,z],r=[x+step,height(x+step,z+step)+top,z+step],t=[x,height(x,z+step)+top,z+step];
    b.ground.quad(a,t,r,q,c,[0,1,0]);
    if(random()<.9)pts.push([x+random()*step,z+random()*step]);
  }
  const blob=new THREE.OctahedronGeometry(1,0);
  for(const [x,z] of pts){
    if(!inside([x,z],ring))continue;
    const k=.06+random()*.09,c=col[Math.floor(random()*col.length)].clone().multiplyScalar(.8+random()*.5);
    b.solid.add(blob,M.compose(V.set(x,height(x,z)+top+.01,z),Q.setFromAxisAngle(Y,random()*6),S.set(k*1.5,k*.6,k)).clone(),c);
  }
  blob.dispose();
}
