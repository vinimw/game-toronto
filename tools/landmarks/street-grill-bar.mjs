// Street Grill Bar, 20 Baldwin St (docs/specs/0082). Frame: src/landmark-frame.js (outline OSM 122168593).
// SOURCES: the OSM outline (Bing trace, 9.6 m of frontage, 21.7 m deep) and node 11800708015 (name, address);
// the City of Toronto 3D Massing (mean height 6.4 m) for the eaves; the sectors' sidewalk and street trees for
// the forecourt depth. FACADE: ESTIMATED from the typology of the Baldwin St row (two-storey brick house-forms
// with a front gable whose ground floor was opened as a shop or restaurant front, set back behind a paved
// forecourt). No reference image of this front was used or copied; the owner's preferred reference is still
// awaited (spec 0082). The sign carries only the restaurant's English name and the street number. Original
// geometry; nothing from Google Maps or Street View. No interior, no menu, no people.
import * as THREE from 'three';
import {Batch,mat,prism,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {grillLayout,GRILL} from '../../src/street-grill-bar.js';

const M={
  brick:mat('red-brick',0x8a4a38,{roughness:.95}),
  trim:mat('painted-trim',0xe6e0d2,{roughness:.7}),
  frame:mat('dark-frame',0x1e2224,{roughness:.5,metalness:.15}),
  glass:mat('warm-glass',0x6b5a48,{roughness:.12,metalness:.15,emissive:0x4a3018}),
  upper:mat('window-glass',0x5f7480,{roughness:.12,metalness:.15}),
  band:mat('sign-band',0x1b1b1d,{roughness:.6}),
  letters:mat('sign-letters',0xf3d9a4,{roughness:.5,emissive:0x6a4a1a}),
  roof:mat('roof-shingle',0x4a4644,{roughness:.95,side:THREE.DoubleSide}),
  concrete:mat('concrete',0xa9a59c,{roughness:.95}),
  pavers:mat('pavers',0x9c958a,{roughness:.95,side:THREE.DoubleSide}), // named like ground materials: drawn over the land cover
  planter:mat('planter',0x5b5550,{roughness:.9}),
  plant:mat('planter-shrub',0x4f6f3a,{roughness:1}),
  step:mat('step',0xb6b1a8,{roughness:.9}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const local=(l,e)=>({...e,a:toLandmark(l,e.a),b:toLandmark(l,e.b),mid:toLandmark(l,e.mid)});
function onWall(B,material,e,t,w,y0,h,out=.05,depth=.12){
  const x=e.a[0]+e.d[0]*t+e.normal[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.normal[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}

export function buildStreetGrillBar(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),G=grillLayout(l),f=local(l,G.front);
  const n=f.normal,d=f.d,L=f.length,D=G.depth,E=GRILL.eaves,R=GRILL.ridge,Y=GRILL.ground;
  const P=(t,out=0)=>[f.a[0]+d[0]*t+n[0]*out,f.a[1]+d[1]*t+n[1]*out];
  const text=(str,t,y,height,material,out=.1,stroke=.15)=>{const q=P(t,out),m=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1])));
    for(const {geometry,matrix} of textBoxes(str,{height,stroke,depth:.05}))B.add(material,geometry,m.clone().multiply(matrix));};
  // Massing: the outline as a brick block to the eaves, set into the ground on its low side.
  B.add(M.concrete,prism(solid(ring),-3,0,{top:false}));
  B.add(M.brick,prism(solid(ring),0,E,{top:true}));
  // Front gable roof: the ridge runs back from the middle of the Baldwin front; a 0.3 m overhang.
  const o=.3,v=(p,y)=>[p[0],y,p[1]];
  const fa=P(-o,o),fb=P(L+o,o),fm=P(L/2,o),ba=P(-o,-D-o),bb=P(L+o,-D-o),bm=P(L/2,-D-o);
  B.add(M.roof,faces([[v(fa,E-.15),v(fm,R),v(bm,R),v(ba,E-.15)],[v(fm,R),v(fb,E-.15),v(bb,E-.15),v(bm,R)]]));
  // The gable ends in brick, a hair inside the roof.
  const ga=P(0,0),gb=P(L,0),gm=P(L/2,0),ka=P(0,-D),kb=P(L,-D),km=P(L/2,-D);
  B.add(M.brick,faces([[v(ga,E),v(gb,E),v(gm,R-.25)],[v(kb,E),v(ka,E),v(km,R-.25)]]));
  B.add(M.trim,faces([[v(P(-o,.06),E-.15),v(P(L/2,.06),R+.02),v(P(L/2,.06),R-.2),v(P(-o+.25,.06),E-.15)],
    [v(P(L/2,.06),R+.02),v(P(L+o,.06),E-.15),v(P(L+o-.25,.06),E-.15),v(P(L/2,.06),R-.2)]])); // bargeboards
  // Upper storey: two tall sash windows with stone sills and heads; a small window in the gable.
  for(const t of [L*.28,L*.72]){
    onWall(B,M.trim,f,t,1.45,Y+.65,2.05,.1,.12);onWall(B,M.upper,f,t,1.15,Y+.8,1.75,.12,.04);
    onWall(B,M.trim,f,t,1.15,Y+1.65,.06,.14,.04);onWall(B,M.trim,f,t,1.7,Y+.55,.12,.18,.2);onWall(B,M.trim,f,t,1.7,Y+2.75,.16,.16,.16);
  }
  onWall(B,M.trim,f,L/2,.95,E+.35,1.2,.1,.12);onWall(B,M.upper,f,L/2,.7,E+.5,.9,.12,.04);
  // Ground floor: the restaurant front. Dark frame, a glazed front either side of the door, a black sign band
  // with STREET GRILL BAR in warm letters, the number 20 over the door, a step at the door.
  const door=L*GRILL.doorAt;
  onWall(B,M.frame,f,L/2,L-.3,0,Y,.1,.12);
  onWall(B,M.glass,f,(door-.65)/2+.2,door-.65-.5,.55,2.45,.14,.04);
  onWall(B,M.glass,f,(door+.65+L-.2)/2,L-.2-door-.65-.3,.55,2.45,.14,.04);
  for(const t of [.25,door-.6,door+.6,L-.25])onWall(B,M.frame,f,t,.14,0,Y-.75,.16,.1);
  onWall(B,M.glass,f,door,1.0,0,2.3,.12,.04);onWall(B,M.frame,f,door,1.1,2.3,.08,.16,.05);
  onWall(B,M.band,f,L/2,L-.1,Y-.75,.75,.24,.18);
  text('STREET GRILL BAR',L/2+.2,Y-.6,.42,M.letters,.27,.16);
  text('20',door,2.45,.2,M.trim,.18,.16);
  {const q=P(door,.35),g=ground(...q);B.add(M.step,BOX,new THREE.Matrix4().makeTranslation(q[0],g+.07,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1]))).multiply(new THREE.Matrix4().makeScale(1.5,.14,.7)));}
  // Forecourt: paving from the front to the sidewalk, draped on the ground; two planters at its front corners.
  const cells=[];for(let t=0;t<L;t+=1)for(let s=0;s<GRILL.forecourt;s+=1){
    const t1=Math.min(L,t+1),s1=Math.min(GRILL.forecourt,s+1),q=[P(t,s),P(t1,s),P(t1,s1),P(t,s1)].map(([x,z])=>[x,ground(x,z)+.05,z]);cells.push(q.reverse());}
  B.add(M.pavers,faces(cells));
  for(const c of G.planters.map(p=>toLandmark(l,p))){const g=ground(...c);
    B.add(M.planter,BOX,new THREE.Matrix4().makeTranslation(c[0],g+.35,c[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1]))).multiply(new THREE.Matrix4().makeScale(.9,.7,.9)));
    B.add(M.plant,new THREE.IcosahedronGeometry(.48,1),new THREE.Matrix4().makeTranslation(c[0],g+.95,c[1]).multiply(new THREE.Matrix4().makeScale(1,.75,1)));}
  const root=new THREE.Group();root.name=`landmark:street-grill-bar:${detail}`;for(const mesh of B.meshes('street-grill-bar'))root.add(mesh);
  root.userData={landmark:'street-grill-bar',osmId:l.osmId,detail,spec:'0082'};
  return root;
}
