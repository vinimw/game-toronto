// 23 Baldwin St: Japanese Yakitori Izakaya / Light café (docs/specs/0082, revisão 1). Frame: src/landmark-frame.js
// (outline OSM 109200491). FACADE from the owner's street-level photo, looked at only and described in our own words
// (no image is used, traced or shipped): two storeys with a dark front; a screen of white square panels across the
// upper storey; a round window; a black barrel awning over the entrance at the left; a glazed ground floor; a deck of
// dark slats with plants in front; the number 23. Signs carry the OSM names only: LIGHT CAFE (OSM "Light café") on
// the fascia and JAPANESE YAKITORI IZAKAYA on a plaque. Proportions ESTIMATED. Original geometry; no interior.
import * as THREE from 'three';
import {Batch,mat,prism,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {izakayaLayout,IZAKAYA} from '../../src/baldwin-23.js';

const M={
  dark:mat('charcoal-cladding',0x2b2c2e,{roughness:.85}),
  side:mat('side-wall',0x6e6a66,{roughness:.95}),
  white:mat('white-panel',0xeeeee8,{roughness:.6}),
  black:mat('black-trim',0x141414,{roughness:.6}),
  glass:mat('warm-glass',0x27313a,{roughness:.08,metalness:.35,emissive:0x2a1c10}),
  awning:mat('black-awning',0x101010,{roughness:.7,side:THREE.DoubleSide}),
  letters:mat('white-letters',0xf3f0e8,{roughness:.5,emissive:0x2a2a2a}),
  plaque:mat('plaque',0x1a1a1a,{roughness:.6}),
  deck:mat('pavers',0x3b3029,{roughness:.9,side:THREE.DoubleSide}), // named like ground materials: drawn over the land cover
  seam:mat('deck-seam',0x231c18,{roughness:1}),
  planter:mat('planter',0x2d2a28,{roughness:.9}),
  plant:mat('planter-shrub',0x4a6d38,{roughness:1}),
  concrete:mat('concrete',0xa9a59c,{roughness:.95}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const local=(l,e)=>({...e,a:toLandmark(l,e.a),b:toLandmark(l,e.b),mid:toLandmark(l,e.mid)});
const turn=e=>new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]));
function onWall(B,material,e,t,w,y0,h,out=.05,depth=.12){
  const x=e.a[0]+e.d[0]*t+e.normal[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.normal[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(turn(e)).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}
const boxAt=(B,material,[x,z],y,e,s)=>B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y,z).multiply(turn(e)).multiply(new THREE.Matrix4().makeScale(...s)));

export function buildBaldwin23(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),Z=izakayaLayout(l),f=local(l,Z.front);
  const n=f.normal,d=f.d,L=f.length,G=IZAKAYA.ground,T=IZAKAYA.top;
  const P=(t,out=0)=>[f.a[0]+d[0]*t+n[0]*out,f.a[1]+d[1]*t+n[1]*out];
  const facing=new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1]));
  const text=(str,t,y,height,material,out=.1,stroke=.15)=>{const q=P(t,out),m=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(facing);
    for(const {geometry,matrix} of textBoxes(str,{height,stroke,depth:.05}))B.add(material,geometry,m.clone().multiply(matrix));};
  B.add(M.concrete,prism(solid(ring),-3,0,{top:false}));
  B.add(M.side,prism(solid(ring),0,T,{top:false}));
  B.add(M.roof,prism(solid(ring),T-.3,T-.25));
  // The dark front, both storeys, with a black cornice.
  onWall(B,M.dark,f,L/2,L,0,T+.15,.1,.14);onWall(B,M.black,f,L/2,L+.1,T+.05,.2,.18,.22);
  // Ground floor: glazed between thin black frames, the door at the left under the barrel awning.
  const door=L*IZAKAYA.doorAt;
  onWall(B,M.glass,f,(L*.36+L-.25)/2,L-.25-L*.36,.35,G-.75,.13,.04);
  for(let t=L*.36;t<=L-.2;t+=(L*.64-.25)/3)onWall(B,M.black,f,t,.07,.35,G-.75,.16,.05);
  onWall(B,M.glass,f,door,1.1,0,2.4,.13,.04);onWall(B,M.black,f,door,1.24,2.4,.08,.16,.06);
  onWall(B,M.black,f,L/2,L,G-.4,.4,.16,.12);onWall(B,M.black,f,L/2,L,0,.35,.16,.12);
  // The barrel awning: a half cylinder over the door, its axis out from the wall.
  {const q=P(door,.7);const m=new THREE.Matrix4().makeTranslation(q[0],2.75,q[1]).multiply(facing).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));
    B.add(M.awning,new THREE.CylinderGeometry(.75,.75,1.4,16,1,true,-Math.PI/2,Math.PI),m);
    const cap=new THREE.Matrix4().makeTranslation(...[P(door,1.4)].map(p=>[p[0],2.75,p[1]])[0]).multiply(facing);B.add(M.awning,new THREE.CircleGeometry(.75,16,0,Math.PI),cap);}
  // Signs: LIGHT CAFE on the fascia (right), the izakaya's name on a plaque beside the door, the number 23 over it.
  text('LIGHT CAFE',L*.66,G-.32,.26,M.letters,.2,.16);
  onWall(B,M.plaque,f,door+1.55,1.75,1.55,.5,.18,.04);
  text('JAPANESE',door+1.55,1.83,.12,M.letters,.21,.18);text('YAKITORI IZAKAYA',door+1.55,1.62,.1,M.letters,.21,.18);
  text('23',door,3.3,.22,M.letters,.18,.16);
  // Upper storey: a screen of white square panels (a lattice of thin bars) across the front, and a round window.
  const y0=G+.35,y1=T-.35,cell=.6;
  for(let y=y0;y<=y1+.01;y+=cell)onWall(B,M.white,f,L/2,L-.4,y,.06,.3,.06);
  for(let t=.2;t<=L-.2+.01;t+=cell)onWall(B,M.white,f,t,.06,y0,y1-y0,.3,.06);
  {const q=P(L*.75,.32),m=new THREE.Matrix4().makeTranslation(q[0],(y0+y1)/2,q[1]).multiply(facing);
    B.add(M.glass,new THREE.CircleGeometry(.62,24),m);B.add(M.black,new THREE.RingGeometry(.62,.74,24),m.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,.01)));}
  // The deck: dark slats from the front to its edge, a little proud of the ground; planter boxes along its edge.
  const cells=[];for(let t=0;t<L;t+=1)for(let s=0;s<IZAKAYA.deck;s+=1){
    const t1=Math.min(L,t+1),s1=Math.min(IZAKAYA.deck,s+1),q=[P(t,s),P(t1,s),P(t1,s1),P(t,s1)].map(([x,z])=>[x,ground(x,z)+.09,z]);cells.push(q.reverse());}
  B.add(M.deck,faces(cells));
  for(let t=.4;t<L;t+=.45){const q=P(t,IZAKAYA.deck/2),g=ground(...q);boxAt(B,M.seam,q,g+.1,f,[.03,.01,IZAKAYA.deck]);}
  for(const [a0,b0] of Z.fence){
    const a=toLandmark(l,a0),b=toLandmark(l,b0),len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],e={d:u};
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],g=ground(...m);boxAt(B,M.planter,m,g+.3,e,[len,.6,.42]);
    for(let s=.35;s<len;s+=.7){const q=[a[0]+u[0]*s,a[1]+u[1]*s];B.add(M.plant,new THREE.IcosahedronGeometry(.34,1),new THREE.Matrix4().makeTranslation(q[0],ground(...q)+.82,q[1]).multiply(new THREE.Matrix4().makeScale(1,.8,1)));}
  }
  const root=new THREE.Group();root.name=`landmark:japanese-yakitori-izakaya:${detail}`;for(const mesh of B.meshes('japanese-yakitori-izakaya'))root.add(mesh);
  root.userData={landmark:'japanese-yakitori-izakaya',osmId:l.osmId,detail,spec:'0082'};
  return root;
}
