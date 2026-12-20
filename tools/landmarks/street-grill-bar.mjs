// Street Grill Bar, 20 Baldwin St (docs/specs/0082). Frame: src/landmark-frame.js (outline OSM 122168593).
// SOURCES: the OSM outline (Bing trace, 9.6 m of frontage, 21.7 m deep) and node 11800708015 (name, address).
// FACADE, revisão 1: the owner's street-level photo, looked at only and described here in our own words (no image
// is used, traced or shipped): a one-storey box of grey stucco with a straight parapet; a tall black sign at the left
// end with white lettering; the name in black letters on the parapet to the right; two bays of dark glass, each with
// a glass door, a dark pier between them; a low black canopy across the front with lanterns hanging under it; a patio
// of brick paving behind a low fence of horizontal wooden slats, and a menu easel. The tall sign's real lettering is
// not English: in the game it reads GRILL, top to bottom (the game is English only). Proportions are ESTIMATED.
// Original geometry; nothing from Google Maps or Street View. No interior, no menu text, no people.
import * as THREE from 'three';
import {Batch,mat,prism,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {grillLayout,GRILL} from '../../src/street-grill-bar.js';

const M={
  stucco:mat('grey-stucco',0x9a9b98,{roughness:.95}),
  coping:mat('parapet-coping',0x7f807d,{roughness:.9}),
  black:mat('black-trim',0x151515,{roughness:.6}),
  pier:mat('dark-pier',0x2a2a2a,{roughness:.7}),
  glass:mat('dark-glass',0x1d2326,{roughness:.1,metalness:.15}),
  door:mat('door-glass',0x3a4448,{roughness:.1,metalness:.15}),
  white:mat('white-letters',0xf2f0ea,{roughness:.5,emissive:0x2a2a2a}),
  letters:mat('black-letters',0x111111,{roughness:.5}),
  lantern:mat('lantern-glow',0xd8402c,{roughness:.6,emissive:0x6a1a10}),
  brick:mat('pavers',0x8e4b3a,{roughness:.95,side:THREE.DoubleSide}), // named like ground materials: drawn over the land cover
  slat:mat('wood-slat',0x8a6440,{roughness:.85}),
  post:mat('fence-post',0x5a4028,{roughness:.85}),
  board:mat('menu-board',0x1c1c1c,{roughness:.7}),
  chalk:mat('menu-chalk',0xdedbd2,{roughness:.8}),
  concrete:mat('concrete',0xa9a59c,{roughness:.95}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const local=(l,e)=>({...e,a:toLandmark(l,e.a),b:toLandmark(l,e.b),mid:toLandmark(l,e.mid)});
const turn=(e)=>new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]));
function onWall(B,material,e,t,w,y0,h,out=.05,depth=.12){
  const x=e.a[0]+e.d[0]*t+e.normal[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.normal[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(turn(e)).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}
const boxAt=(B,material,[x,z],y,e,s)=>B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y,z).multiply(turn(e)).multiply(new THREE.Matrix4().makeScale(...s)));

export function buildStreetGrillBar(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),G=grillLayout(l),f=local(l,G.front);
  const n=f.normal,d=f.d,L=f.length,H=GRILL.ground,TOP=GRILL.parapet;
  const P=(t,out=0)=>[f.a[0]+d[0]*t+n[0]*out,f.a[1]+d[1]*t+n[1]*out];
  const facing=new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1]));
  const text=(str,t,y,height,material,out=.1,stroke=.15)=>{const q=P(t,out),m=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(facing);
    for(const {geometry,matrix} of textBoxes(str,{height,stroke,depth:.05}))B.add(material,geometry,m.clone().multiply(matrix));};
  // The box: grey stucco to the parapet, a flat roof, a coping along the top.
  B.add(M.concrete,prism(solid(ring),-3,0,{top:false}));
  B.add(M.stucco,prism(solid(ring),0,TOP,{top:false}));
  B.add(M.roof,prism(solid(ring),TOP-.45,TOP-.4));
  onWall(B,M.coping,f,L/2,L+.1,TOP-.02,.1,.08,.22);
  // Shop front: two bays of dark glass with a glass door each, a dark pier between them, a black head and base.
  const bays=[[.25,L/2-.22],[L/2+.22,L-.25]];
  onWall(B,M.pier,f,L/2,.44,0,H,.1,.16);
  for(const t of [.12,L-.12])onWall(B,M.pier,f,t,.24,0,H,.1,.16);
  onWall(B,M.black,f,L/2,L,H-.35,.35,.12,.14);onWall(B,M.black,f,L/2,L,0,.3,.12,.14);
  bays.forEach(([t0,t1],i)=>{
    const w=t1-t0,door=i===0?L*GRILL.doorAt:t1-.75;
    onWall(B,M.glass,f,(t0+t1)/2,w,.3,H-.65,.05,.04);
    onWall(B,M.black,f,door,1.08,.3,2.32,.08,.06);onWall(B,M.door,f,door,.92,.32,2.2,.1,.04); // the glass door in its frame
    onWall(B,M.white,f,door+.32,.04,1.05,.35,.13,.03); // pull handle
    for(const t of [t0+w/3,t0+2*w/3])if(Math.abs(t-door)>.65)onWall(B,M.black,f,t,.06,.3,H-.65,.08,.05); // mullions
  });
  // The tall black sign at the left end (white letters, one above the other) and the name on the parapet.
  // The front edge runs right to left as seen from the street: V(t) is t metres from the viewer's left.
  const V=t=>L-t,sx=V(.62);
  onWall(B,M.black,f,sx,.9,2.95,TOP+1.35-2.95,.22,.16);
  [...'GRILL'].forEach((ch,i)=>text(ch,sx,TOP+.85-i*.5,.36,M.white,.24,.17));
  text('STREET GRILL BAR',V(L/2+.6),H+.2,.46,M.letters,.07,.16);
  text('20',V(L-.75),H-.3,.2,M.white,.14,.16);
  // The low black canopy across the front, on two thin posts at the patio fence, with lanterns under it.
  const out=GRILL.forecourt-.25,Y=GRILL.canopy;
  {const q=P(L/2,out/2+.05);boxAt(B,M.black,q,Y+.06,f,[L-.2,.1,out+.1]);boxAt(B,M.black,P(L/2,out),Y-.12,f,[L-.2,.28,.06]);}
  for(const t of [.3,L-.3]){const q=P(t,out),g=ground(...q);boxAt(B,M.black,q,(g+Y)/2,f,[.08,Y-g,.08]);}
  for(let t=1.1;t<L-.6;t+=1.6){const q=P(t,out-.35);
    B.add(M.black,new THREE.CylinderGeometry(.012,.012,.3,4),new THREE.Matrix4().makeTranslation(q[0],Y-.15,q[1]));
    B.add(M.lantern,new THREE.SphereGeometry(.17,10,8),new THREE.Matrix4().makeTranslation(q[0],Y-.45,q[1]).multiply(new THREE.Matrix4().makeScale(1,1.25,1)));}
  // Patio: brick paving to the fence, draped on the ground.
  const cells=[];for(let t=0;t<L;t+=1)for(let s=0;s<GRILL.forecourt;s+=1){
    const t1=Math.min(L,t+1),s1=Math.min(GRILL.forecourt,s+1),q=[P(t,s),P(t1,s),P(t1,s1),P(t,s1)].map(([x,z])=>[x,ground(x,z)+.05,z]);cells.push(q.reverse());}
  B.add(M.brick,faces(cells));
  // The fence: posts every ~1.2 m and three horizontal slats, 0.9 m high.
  for(const [a0,b0] of G.fence){
    const a=toLandmark(l,a0),b=toLandmark(l,b0),len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],e={d:u};
    const k=Math.max(1,Math.round(len/1.2));
    for(let i=0;i<=k;i++){const q=[a[0]+u[0]*len*i/k,a[1]+u[1]*len*i/k],g=ground(...q);boxAt(B,M.post,q,g+.47,e,[.09,.94,.09]);}
    for(const y of [.3,.55,.8]){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],g=ground(...m);boxAt(B,M.slat,m,g+y,e,[len,.14,.04]);}
  }
  // The menu easel (an A-frame board, blank: no menu is written).
  {const q=toLandmark(l,G.easel),g=ground(...q);
    for(const s of [-1,1]){const m=new THREE.Matrix4().makeTranslation(q[0]+n[0]*s*.12,g+.5,q[1]+n[1]*s*.12).multiply(turn(f)).multiply(new THREE.Matrix4().makeRotationX(s*.22)).multiply(new THREE.Matrix4().makeScale(.55,.95,.04));
      B.add(M.board,BOX,m);}
    boxAt(B,M.chalk,q,g+.98,f,[.5,.04,.3]);}
  const root=new THREE.Group();root.name=`landmark:street-grill-bar:${detail}`;for(const mesh of B.meshes('street-grill-bar'))root.add(mesh);
  root.userData={landmark:'street-grill-bar',osmId:l.osmId,detail,spec:'0082'};
  return root;
}
