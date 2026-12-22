// Toronto Public Library – Wychwood (docs/specs/0091). SOURCES: the OSM outline and the owner's Street View reference (brick
// gable with limestone trim and an arched door, a modern glass wing, a planter with grasses along the walk). ESTIMATED: every
// proportion, the window rhythm and the colours; no photo is traced or shipped.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {blob,shrub,flowering,DM} from './park-dressing.mjs';
import {HALL,ADDITION,FRONT,PLANTER,BENCH} from '../../src/wychwood-library.js';

const M={
  brick:mat('library-brick',0x7a3f33,{roughness:.93}),stone:mat('library-limestone',0xcbbfa0,{roughness:.8}),
  slate:mat('library-slate',0x464c53,{roughness:.8}),metal:mat('library-metal',0x353b41,{roughness:.6}),
  glass:mat('library-glass',0x8fb0bd,{roughness:.05,metalness:.15,transparent:true,opacity:.35,depthWrite:false}),
  pane:mat('library-pane',0x26323a,{roughness:.15,metalness:.15}),wood:mat('library-door',0x3a2a20,{roughness:.6}),
  concrete:mat('library-concrete',0xb3afa5,{roughness:.9}),soil:mat('library-soil',0x4a3a2c,{roughness:1}),
  green:mat('library-plants',0x55743f,{roughness:1}),purple:mat('library-flowers',0x6e5c8e,{roughness:1}),grass:mat('library-grass',0x93a063,{roughness:1}),
  sign:mat('library-sign',0x1f5fa8,{roughness:.5}),steel:mat('library-steel',0xb8bcc0,{roughness:.4}),
  trunk:mat('library-trunk',0x5b4632,{roughness:1}),leaf:mat('library-leaf',0x5d8a3e,{roughness:1}),leafDark:mat('library-leaf-dark',0x3f6a31,{roughness:1}),
  bench:mat('library-bench',0x9a6a3c,{roughness:.7}),
};
const BOX=new THREE.BoxGeometry(1,1,1),SPH=new THREE.SphereGeometry(1,8,6),CYL=new THREE.CylinderGeometry(1,1,1,8);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
// An arch in a stone surround: an outline with a rounded head, a hole inside it.
const archShape=(w,h,r,hole)=>{const s=new THREE.Shape(),k=w/2;s.moveTo(-k,0);s.lineTo(k,0);s.lineTo(k,h-k);s.absarc(0,h-k,k,0,Math.PI,false);s.lineTo(-k,0);
  if(hole){const q=new THREE.Path(),i=k-r;q.moveTo(-i,0);q.lineTo(-i,h-k);q.absarc(0,h-k,i,Math.PI,0,true);q.lineTo(i,0);q.lineTo(-i,0);s.holes.push(q);}return s;};
const extrude=(shape,depth)=>new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:10});
const gableGeometry=(w,rise,len)=>{const k=w/2,p=[[-k,0,0],[k,0,0],[0,rise,0],[-k,0,-len],[k,0,-len],[0,rise,-len]],f=[[0,1,2],[3,5,4],[0,2,5,3],[1,4,5,2],[0,3,4,1]],pos=[];
  for(const face of f)for(let i=1;i<face.length-1;i++)pos.push(...p[face[0]],...p[face[i]],...p[face[i+1]]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;};

export function buildWychwoodLibrary(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),L=r=>solid(r.map(p=>toLandmark(l,p))),hall=L(HALL),add=L(ADDITION);
  const datum=Math.max(...[FRONT[0],FRONT[1],...ADDITION.slice(0,3)].map(p=>ground(...toLandmark(l,p))));
  const Y=y=>datum+y,low=Math.min(...hall.concat(add).map(p=>ground(...p)))-1;
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;
  const finish=()=>{for(const mesh of B.meshes(l.id))root.add(mesh);root.userData={landmark:l.id,osmId:l.osmId,detail,spec:'0091'};return root;};
  const EAVE=7,RISE=5.2,ADD_H=7.6;
  // A frame along an edge a→b: t along it, y up, `out` away from the building (the outline runs clockwise on the map).
  const frame=(a,b)=>{const la=toLandmark(l,a),lb=toLandmark(l,b),len=Math.hypot(lb[0]-la[0],lb[1]-la[1]),d=[(lb[0]-la[0])/len,(lb[1]-la[1])/len],n=[-d[1],d[0]];
    const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0],0,d[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
    return {o:la,len,d,n,at:(t,y,out)=>new THREE.Matrix4().makeTranslation(la[0],0,la[1]).multiply(basis).multiply(new THREE.Matrix4().makeTranslation(t,Y(y),out))};};
  const put=(F,m,g,t,y,out,sx,sy,sz)=>B.add(m,g,F.at(t,y,out).multiply(new THREE.Matrix4().makeScale(sx,sy,sz)));
  const box=(F,m,t,y,out,w,h,dp)=>put(F,m,BOX,t,y,out,w,h,dp);

  // Shell: the hall's brick, the addition's metal cladding, a plinth under the street.
  B.add(M.brick,prism(hall,low,Y(EAVE),{top:false,bottom:true}));
  B.add(M.metal,prism(add,low,Y(ADD_H),{top:true,bottom:true}));
  const H=frame(FRONT[0],FRONT[1]),W=H.len,DEPTH=24.6;
  // Gable roof (ridge east–west) with a brick gable wall in front, closed ends.
  B.add(M.slate,gableGeometry(W+.5,RISE,DEPTH-.5),H.at(W/2,EAVE,-.5));
  const gw=new THREE.Shape();gw.moveTo(-W/2,0);gw.lineTo(W/2,0);gw.lineTo(0,RISE);gw.lineTo(-W/2,0);
  B.add(M.brick,extrude(gw,.5),H.at(W/2,EAVE,-.5));
  if(detail==='far')return finish();

  // ---- The front (west): plinth, string courses, the arched entrance, the great window, the gable coping.
  box(H,M.stone,W/2,.5,.1,W+.2,1,.25);box(H,M.stone,W/2,4.3,.06,W+.1,.22,.2);box(H,M.stone,W/2,EAVE,.1,W+.3,.28,.3);
  for(const t of [.15,W-.15])box(H,M.stone,t,3.5,.05,.35,7,.35); // quoin piers at the corners
  B.add(M.stone,extrude(archShape(4.6,4.2,.55,true),.4),H.at(W/2,0,.02)); // the arched stone surround
  B.add(M.pane,extrude(archShape(3.5,3.6,0,false),.1),H.at(W/2,.1,-.05)); // proud of the brick
  box(H,M.wood,W/2-.85,1.6,.2,.12,3.1,.12);box(H,M.wood,W/2+.85,1.6,.2,.12,3.1,.12);box(H,M.wood,W/2,3.0,.2,3.2,.12,.12);
  box(H,M.stone,W/2,.1,1.1,5.2,.2,1.5);box(H,M.stone,W/2,.25,.6,4.6,.14,.9);
  for(const t of [2.3,W-2.3]){ // ground-floor windows either side
    box(H,M.stone,t,2.55,.05,2.9,2.9,.12);box(H,M.pane,t,2.55,.13,2.45,2.45,.1);
    box(H,M.stone,t,2.55,.22,.1,2.45,.08);box(H,M.stone,t,2.55,.22,2.45,.1,.08);box(H,M.stone,t,1.05,.25,3.1,.18,.4);}
  // The great window over the door: six panes under a stone frame, with its sill.
  box(H,M.stone,W/2,6.55,.05,6.2,3.8,.12);box(H,M.pane,W/2,6.55,.13,5.6,3.2,.1);
  for(const dx of [-1.4,0,1.4])box(H,M.stone,W/2+dx,6.55,.24,.14,3.2,.12);box(H,M.stone,W/2,6.55,.24,5.6,.14,.12);box(H,M.stone,W/2,4.8,.3,6.4,.2,.4);
  box(H,M.stone,W/2,9.7,.05,.9,1.7,.12);box(H,M.pane,W/2,9.7,.12,.5,1.4,.06); // the slit window in the gable
  for(const s of [-1,1]){const ang=Math.atan2(RISE,W/2),len=Math.hypot(W/2,RISE)+.4; // coping along the sloping edges
    B.add(M.stone,BOX,H.at(W/2+s*W/4,EAVE+RISE/2,.1).multiply(new THREE.Matrix4().makeRotationZ(-s*ang)).multiply(new THREE.Matrix4().makeScale(len,.28,.34)));}
  // ---- The north wall of the hall: two rows of tall windows.
  const N=frame(HALL[0],HALL[1]);
  for(let i=0;i<6;i++){const t=2.6+i*3.4;for(const y of [2.4,5.5]){box(N,M.stone,t,y,.03,1.7,2.4,.1);box(N,M.pane,t,y,.09,1.35,2.05,.08);box(N,M.stone,t,y-1.25,.14,1.9,.14,.3);}}
  // The chimney and a pair of gable skylights stay out; one chimney marks the roofline.
  box(H,M.brick,W/2-3.6,EAVE+RISE-.6,-9,1.2,4,1.2);box(H,M.stone,W/2-3.6,EAVE+RISE+1.5,-9,1.5,.25,1.5);

  // ---- The glass addition: curtain walls on every outline edge, dark panels above, a roof slab, the sign.
  const edgesA=ADDITION.slice(0,-1).map((p,i)=>[p,ADDITION[i+1]]);
  let longest=null;
  for(const [a,b] of edgesA){const F=frame(a,b);if(F.len<1.5)continue;
    box(F,M.glass,F.len/2,3.1,.05,F.len,5.4,.06);box(F,M.metal,F.len/2,.45,.04,F.len,.9,.12);box(F,M.metal,F.len/2,6.9,.04,F.len,1.4,.2);
    const n=Math.max(1,Math.round(F.len/1.6));for(let i=0;i<=n;i++)box(F,M.metal,i*F.len/n,3.1,.08,.1,5.4,.14);
    if(F.n[0]<-.5&&(!longest||F.len>longest.len))longest=F;}
  B.add(M.metal,prism(add.map(([x,z])=>{const c=add.reduce((s,p)=>[s[0]+p[0]/add.length,s[1]+p[1]/add.length],[0,0]);return [x+(x-c[0])*.04,z+(z-c[1])*.04];}),Y(ADD_H),Y(ADD_H+.35),{top:true,bottom:true}));
  if(longest)for(const {geometry,matrix} of textBoxes('LIBRARY',{height:.62,stroke:.12,depth:.04}))
    B.add(M.steel,geometry,longest.at(longest.len/2-1.4,6.85,.17).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(-.4,0,0)).multiply(matrix));

  // ---- The forecourt: the concrete planter with grasses and perennials, a monolith sign, a bench, two young trees.
  const P=frame(PLANTER[0],PLANTER[1]);
  box(P,M.concrete,P.len/2,.3,0,P.len+.4,.6,2.2);box(P,M.soil,P.len/2,.62,0,P.len,.1,1.8);
  // Planting, as in the photo: tufted ornamental grasses, flowering perennials, boxwood lumps and a mulch edge.
  const world=(F,t,out)=>{const e=F.at(t,0,out).elements;return [e[12],e[14]];};
  const hs=i=>{const v=Math.sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v);};
  for(let i=0;i<Math.floor(P.len*2.2);i++){const t=.3+i/2.2,out=(hs(i)-.5)*1.5,[x,z]=world(P,t,out),y=Y(.66);
    if(i%4===0)shrub(B,DM.shrub,[x,z],y,.42+hs(i+3)*.2,i);
    else if(i%4===1)flowering(B,DM.shrubLight,[DM.flowerViolet,DM.flowerWhite,DM.flowerYellow][i%3],[x,z],y,.4+hs(i+5)*.2,i);
    else for(let k=0;k<7;k++){ // a grass tuft: thin blades fanned out, leaning
      const a=k/7*6.283+hs(i+k),lean=.35+hs(i*3+k)*.3,h=.7+hs(i+k*2)*.5;
      B.add(i%2?M.grass:M.green,new THREE.ConeGeometry(.045,h,3),new THREE.Matrix4().makeTranslation(x+Math.cos(a)*.12,y+h*.45,z+Math.sin(a)*.12).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a)*lean,0,-Math.cos(a)*lean))));}}
  box(P,M.steel,P.len*.55,1.4,.9,.5,2.4,.22);box(P,M.sign,P.len*.55,1.75,1.02,.34,1.1,.03);
// The bench stands on the ground (seat, back and iron legs), its back to the library, facing Bathurst.
  const bn=toLandmark(l,BENCH),seat=new THREE.Matrix4().makeTranslation(bn[0],ground(...bn),bn[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(H.n[0],H.n[1])));
  const slat=(m,x,y,z,sx,sy,sz)=>B.add(m,BOX,seat.clone().multiply(new THREE.Matrix4().makeTranslation(x,y,z)).multiply(new THREE.Matrix4().makeScale(sx,sy,sz)));
  for(const x of [-.75,.75]){slat(M.metal,x,.22,0,.07,.44,.46);slat(M.metal,x,.66,-.25,.07,.5,.06);}
  for(const z of [-.16,0,.16])slat(M.bench,0,.46,z,1.8,.05,.13);
  for(const y of [.68,.84])slat(M.bench,0,y,-.21,1.8,.12,.04);
  // Young street trees: a forked trunk with a stake, and a crown of seven smooth lumps in two greens.
  [[W/2-3.5,4.4,6.2],[W+2.5,5.8,7.4]].forEach(([t,out,h],n)=>{const [x,z]=world(H,t,out),k=n*7+3,y0=Y(0);
    const m=(px,py,pz,yaw,sc)=>new THREE.Matrix4().makeTranslation(px,py,pz).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...sc));
    B.add(M.trunk,new THREE.CylinderGeometry(.09,.15,h*.42,7),m(x,y0+h*.21,z,0,[1,1,1]));
    for(const a of [0,2.4,4.4]){B.add(M.trunk,new THREE.CylinderGeometry(.04,.08,h*.3,5),new THREE.Matrix4().makeTranslation(x,y0+h*.5,z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationZ(.5)).multiply(new THREE.Matrix4().makeTranslation(0,h*.12,0)));}
    B.add(M.leaf,blob(1,k),m(x,y0+h*.72,z,hs(k)*6.283,[h*.24,h*.2,h*.24]));
    for(let i=0;i<6;i++){const a=i*1.047+hs(k+i)*.6;B.add(i%2?M.leafDark:M.leaf,blob(i%2,k+i+1),m(x+Math.cos(a)*h*.16,y0+h*(.62+hs(k+i+5)*.18),z+Math.sin(a)*h*.16,a,[h*.15,h*.13,h*.15]));}});
  return finish();
}
