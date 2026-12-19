// Redpath Ave & Roehampton Ave (docs/specs/0078, revisão 4). Frame: src/landmark-frame.js (outline
// 1422571402, landuse=construction). Layout: src/redpath-roehampton.js.
// SOURCES: OSM (the site outline; 150 Redpath's parts 1024100992/3/4; the sidewalks 1464993564,
// 1464993560, 1179807418; Acadian Court 56495110); the owner (a tower under construction there for
// years); Street View 2026 (looked at, not copied): the plaza under 150 Redpath's east wings with
// planters, a mural wall and large public sculptures, and 177 Redpath's corner with stepped stone seats
// and a planting bed. ESTIMATED / ORIGINAL: the tower's size and frame, the crane, the hoarding, the
// sculptures (stand-ins in the spirit of what is there, not replicas), the mural's pattern. No signage
// text, no logos, no people. Revisão 5: the mural is a flowing composition (no grid); smoother
// sculptures on plinths; stall lines (parked cars: runtime) on the parking behind 150 Redpath
// and the Eglinton lot (satellite looked at); the corner trees moved to the sector layer (3D trees).
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {siteLayout,frontageLayout,cornerLayout,parkingLayout} from '../../src/redpath-roehampton.js';

const M={
  hoarding:mat('hoarding',0xe6e2d6,{roughness:.9}),
  band:mat('hoarding-band',0x2f5d8a,{roughness:.8}),
  concrete:mat('site-concrete',0xb8b3a8,{roughness:.95}),
  concreteDark:mat('site-concrete-dark',0x8e8a82,{roughness:.95}),
  formwork:mat('formwork',0xc4964f,{roughness:.85}),
  glass:mat('site-glass',0x3c4a52,{roughness:.12,metalness:.15,side:THREE.DoubleSide}),
  screen:mat('safety-screen',0xd8dcdf,{roughness:.8,transparent:true,opacity:.88,side:THREE.DoubleSide}),
  screenBand:mat('safety-screen-band',0x2f5d8a,{roughness:.8,side:THREE.DoubleSide}),
  craneYellow:mat('crane-yellow',0xe0ad1c,{roughness:.6,metalness:.1}),
  craneDark:mat('crane-dark',0x2c2e30,{roughness:.6,metalness:.15}),
  cable:mat('crane-cable',0x1d1e1f,{roughness:.5}),
  rebar:mat('rebar',0x6e4a36,{roughness:.8}),
  office:mat('site-office',0xe9ecee,{roughness:.7}),
  officeTrim:mat('site-office-trim',0x3d6f9c,{roughness:.7}),
  window:mat('site-office-window',0x34424b,{roughness:.2,metalness:.1}),
  toilet:mat('portable-toilet',0x2e63a8,{roughness:.6}),
  mesh:mat('chain-link',0x7b8186,{roughness:.6,transparent:true,opacity:.45,side:THREE.DoubleSide}),
  paver:mat('pavers',0xc2bdb1,{roughness:.9}),
  column:mat('plaza-column',0xe4e1da,{roughness:.8}),
  soffit:mat('wing-soffit',0x5d6366,{roughness:.8}),
  planter:mat('planter-concrete',0xbab4a6,{roughness:.9}),
  soil:mat('mulch',0x5a4636,{roughness:1}),
  shrub:mat('shrub',0x56783c,{roughness:1}),
  yellow:mat('sculpture-yellow',0xe7b524,{roughness:.55}),
  white:mat('sculpture-white',0xeeece6,{roughness:.6}),
  red:mat('sculpture-red',0xc8402f,{roughness:.6}),
  blue:mat('sculpture-blue',0x2f63b8,{roughness:.6}),
  black:mat('sculpture-black',0x232426,{roughness:.6}),
  granite:mat('granite-steps',0x9c978e,{roughness:.85}),
  bed:mat('planting-bed',0x6b5640,{roughness:1}),
  tuft:mat('grass-tuft',0x7c9a4c,{roughness:1}),
  stall:mat('stall-paint',0xe8e4d6,{roughness:.8}),
  plinth:mat('sculpture-plinth',0x8f8b84,{roughness:.85}),
};
const MURAL=[0x2a3f8f,0xd8452f,0xf0c33c,0x2f9a8a,0x8a3c8f,0xe98b2f,0x1f1f24,0x5fb0d8].map((c,i)=>mat(`mural-${i}`,c,{roughness:.8}));
const BOX=new THREE.BoxGeometry(1,1,1);
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const down=r=>area(r)>0?[...r].reverse():r; // `faces` wants this winding to face up
// A box between two ground points a→b (local), `w` wide across, from y0 up h.
function beam(B,material,a,b,y0,h,w){
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)return;
  B.add(material,BOX,new THREE.Matrix4().makeTranslation((a[0]+b[0])/2,y0+h/2,(a[1]+b[1])/2).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b[1]-a[1],b[0]-a[0]))).multiply(new THREE.Matrix4().makeScale(L,h,w)));
}
// A strut between two 3D points (x,y,z), square section `t`.
function strut(B,material,p,q,t){
  const v=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),L=v.length();if(L<.01)return;
  const quat=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
  B.add(material,BOX,new THREE.Matrix4().compose(new THREE.Vector3((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2),quat,new THREE.Vector3(t,L,t)));
}
const flat=(B,material,ring,y)=>B.add(material,faces([down(ring).map(([x,z])=>[x,y,z])]));

function hoarding(B,S,P,ground){
  const ring=S.ring.map(P),gate=[S.gate.from,S.gate.to].map(s=>P(S.at(s,0)));
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    // The gate opens in the street edge: split that edge around it.
    const pieces=[];const onStreet=Math.abs((a[0]+b[0])/2-(gate[0][0]+gate[1][0])/2)<40&&[a,b].every(p=>Math.abs(((p[0]-gate[0][0])*(gate[1][1]-gate[0][1])-(p[1]-gate[0][1])*(gate[1][0]-gate[0][0])))/Math.hypot(gate[1][0]-gate[0][0],gate[1][1]-gate[0][1])<.6);
    if(onStreet){const ka=Math.hypot(gate[0][0]-a[0],gate[0][1]-a[1])<Math.hypot(gate[1][0]-a[0],gate[1][1]-a[1])?0:1;pieces.push([a,gate[ka]],[gate[1-ka],b]);}
    else pieces.push([a,b]);
    for(const [p,q] of pieces){
      const L=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(L/6));
      for(let k=0;k<n;k++){const s=[p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n],e=[p[0]+(q[0]-p[0])*(k+1)/n,p[1]+(q[1]-p[1])*(k+1)/n],g=Math.min(ground(...s),ground(...e));
        beam(B,M.hoarding,s,e,g-.3,2.75,.08);beam(B,M.band,s,e,g+1.95,.4,.1);}
    }
  }
  // Chain-link gate leaves and posts.
  const g=ground(...gate[0]);
  for(const p of gate)B.add(M.craneDark,BOX,new THREE.Matrix4().makeTranslation(p[0],g+1.3,p[1]).multiply(new THREE.Matrix4().makeScale(.14,2.6,.14)));
  beam(B,M.mesh,gate[0],gate[1],g+.05,2.2,.03);beam(B,M.craneDark,gate[0],gate[1],g+2.2,.06,.06);
}

function towerFrame(B,S,P,ground,detail){
  const T=S.tower,g=Math.min(...T.corners.map(p=>ground(...P(p)))),at=(s,t)=>P(S.at(s,t));
  const quad=(s0,t0,s1,t1)=>[at(s0,t0),at(s1,t0),at(s1,t1),at(s0,t1)];
  const levels=T.finished+T.frame,top=g+levels*T.floor;
  // Core (lift and stairs), always to the top + one level of formwork above.
  B.add(M.concrete,prism(T.core.map(P),g,top+3.1));
  B.add(M.formwork,prism(T.core.map(P).map(p=>p),top+3.1,top+3.4));
  if(detail==='far'){B.add(M.glass,prism(quad(T.s0,T.t0,T.s1,T.t1),g,g+5*T.floor));B.add(M.concrete,prism(quad(T.s0,T.t0,T.s1,T.t1),g+5*T.floor,top));return;}
  const cols=[];for(let s=T.s0+.4;s<=T.s1-.4+1e-6;s+=(T.s1-T.s0-.8)/5)for(let t=T.t0+.4;t<=T.t1-.4+1e-6;t+=(T.t1-T.t0-.8)/4)cols.push([s,t]);
  for(let k=0;k<levels;k++){
    const y=g+k*T.floor,slab=quad(T.s0,T.t0,T.s1,T.t1);
    B.add(k%2?M.concreteDark:M.concrete,prism(slab,y+T.floor-.25,y+T.floor,{top:true,bottom:true}));
    for(const [s,t] of cols){const c=at(s,t);B.add(M.concrete,BOX,new THREE.Matrix4().makeTranslation(c[0],y+(T.floor-.25)/2,c[1]).multiply(new THREE.Matrix4().makeScale(.6,T.floor-.25,.6)));}
    // The lower floors are closed in (curtain wall installed); the next ones are open slabs.
    if(k<5){const r=slab;for(let i=0;i<4;i++){const a=r[i],b=r[(i+1)%4];beam(B,M.glass,a,b,y+.05,T.floor-.35,.06);}}
  }
  // The climbing screens around the top three levels, and the formwork tables on the top slab.
  const r=quad(T.s0-.6,T.t0-.6,T.s1+.6,T.t1+.6);
  for(let i=0;i<4;i++){const a=r[i],b=r[(i+1)%4];beam(B,M.screen,a,b,top-3*T.floor+.4,3*T.floor+.8,.05);beam(B,M.screenBand,a,b,top-1.1,.5,.07);}
  for(let i=0;i<6;i++){const s=T.s0+2+i*5,c=at(s,T.t0+6);B.add(M.formwork,BOX,new THREE.Matrix4().makeTranslation(c[0],top+.15,c[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(S.u[1],S.u[0]))).multiply(new THREE.Matrix4().makeScale(4,.3,2.4)));}
  // Rebar starters on the top columns.
  for(const [s,t] of cols.filter((_,i)=>i%2===0)){const c=at(s,t);for(const d of [-.18,.18])B.add(M.rebar,BOX,new THREE.Matrix4().makeTranslation(c[0]+d,top+.8,c[1]+d).multiply(new THREE.Matrix4().makeScale(.04,1.6,.04)));}
}

function crane(B,S,P,ground,detail){
  const C=S.crane,b=P(C.base),g=ground(...b),H=g+C.height,d=C.dir,n=[-d[1],d[0]];
  B.add(M.concreteDark,BOX,new THREE.Matrix4().makeTranslation(b[0],g+.4,b[1]).multiply(new THREE.Matrix4().makeScale(6,.8,6)));
  const yaw=-Math.atan2(d[1],d[0]),cab=new THREE.Matrix4().makeTranslation(b[0],H+1.2,b[1]).multiply(new THREE.Matrix4().makeRotationY(yaw));
  if(detail==='far'){
    B.add(M.craneYellow,BOX,new THREE.Matrix4().makeTranslation(b[0],g+C.height/2,b[1]).multiply(new THREE.Matrix4().makeScale(1.8,C.height,1.8)));
    B.add(M.craneYellow,BOX,new THREE.Matrix4().makeTranslation(b[0]+d[0]*(C.jib-C.counter)/2,H+1.6,b[1]+d[1]*(C.jib-C.counter)/2).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(C.jib+C.counter,1.4,1.3)));
    return;
  }
  // Mast: four chords, braced every 3 m on each face.
  const h=.9,corner=(i,y)=>[b[0]+(i&1?h:-h),y,b[1]+(i&2?h:-h)],order=[0,1,3,2];
  for(const i of order)strut(B,M.craneYellow,corner(i,g+.8),corner(i,H),.16);
  for(let y=g+.8;y<H-1;y+=3)for(let f=0;f<4;f++){const i=order[f],j=order[(f+1)%4];strut(B,M.craneYellow,corner(i,y),corner(j,y+3),.08);strut(B,M.craneYellow,corner(i,y),corner(j,y),.08);}
  // Slewing unit, cab, apex and the two arms.
  B.add(M.craneYellow,BOX,cab.clone().multiply(new THREE.Matrix4().makeScale(2.6,1.6,2.6)));
  B.add(M.craneDark,BOX,new THREE.Matrix4().makeTranslation(b[0]+n[0]*1.6,H+1.5,b[1]+n[1]*1.6).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(2,2,1.6)));
  const apex=[b[0],H+8,b[1]];
  for(const s of [-1,1])strut(B,M.craneYellow,[b[0]+n[0]*s*.8,H+2,b[1]+n[1]*s*.8],apex,.16);
  const arm=(len,sign,yb)=>{const e=k=>[b[0]+d[0]*k*sign,yb,b[1]+d[1]*k*sign];
    const top=k=>[b[0]+d[0]*k*sign,yb+1.6,b[1]+d[1]*k*sign],side=(k,s)=>[b[0]+d[0]*k*sign+n[0]*s*.7,yb,b[1]+d[1]*k*sign+n[1]*s*.7];
    for(const s of [-1,1])strut(B,M.craneYellow,side(0,s),side(len,s),.14);strut(B,M.craneYellow,top(0),top(len-1),.12);
    for(let k=0;k<len-2;k+=2.5)for(const s of [-1,1]){strut(B,M.craneYellow,side(k,s),top(k+1.25),.06);strut(B,M.craneYellow,top(k+1.25),side(k+2.5,s),.06);}
    return {end:top(len-1),e};};
  const jib=arm(C.jib,1,H+2),counter=arm(C.counter,-1,H+2);
  strut(B,M.cable,apex,jib.end,.05);strut(B,M.cable,apex,counter.end,.05);
  for(let k=0;k<3;k++){const p=counter.e(C.counter-2.5-k*1.6);B.add(M.concreteDark,BOX,new THREE.Matrix4().makeTranslation(p[0],H+.6,p[2]).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(1.4,2.4,2.2)));}
  // Trolley 30 m out, the hook line and a bundle of rebar on it.
  const t=jib.e(30),hookY=H-22;
  B.add(M.craneDark,BOX,new THREE.Matrix4().makeTranslation(t[0],H+1.6,t[2]).multiply(new THREE.Matrix4().makeScale(1.2,.6,1.2)));
  strut(B,M.cable,[t[0],H+1.3,t[2]],[t[0],hookY,t[2]],.05);
  B.add(M.craneDark,BOX,new THREE.Matrix4().makeTranslation(t[0],hookY-.3,t[2]).multiply(new THREE.Matrix4().makeScale(.6,.7,.4)));
  for(const s of [-1,1])strut(B,M.cable,[t[0],hookY-.6,t[2]],[t[0]+d[0]*2.5*s,hookY-2.3,t[2]+d[1]*2.5*s],.03);
  for(let i=0;i<5;i++)B.add(M.rebar,BOX,new THREE.Matrix4().makeTranslation(t[0]+n[0]*(i-2)*.12,hookY-2.4-(i%2)*.1,t[2]+n[1]*(i-2)*.12).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(6,.08,.08)));
}

function siteYard(B,S,P,ground){
  const o=S.office.map(P),g=Math.min(...o.map(p=>ground(...p)));
  for(let k=0;k<2;k++){B.add(M.office,prism(o,g+k*2.7,g+k*2.7+2.6,{top:true}));
    beam(B,M.window,o[0],o[1],g+k*2.7+1,1,3.12);beam(B,M.officeTrim,o[0],o[1],g+k*2.7+2.45,.15,3.14);}
  // Outside stair to the upper office.
  beam(B,M.craneDark,P(S.at(11.5,40)),P(S.at(11.5,43)),g+2.6,.1,1.1);
  for(let i=0;i<8;i++){const p=P(S.at(12.1,40.4+i*.33));B.add(M.craneDark,BOX,new THREE.Matrix4().makeTranslation(p[0],g+.3+i*.32,p[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(S.v[1],S.v[0]))).multiply(new THREE.Matrix4().makeScale(.28,.05,1)));}
  // Portable toilet by the gate, stacks of formwork and rebar.
  const wc=P(S.at(11,2.4));B.add(M.toilet,BOX,new THREE.Matrix4().makeTranslation(wc[0],ground(...wc)+1.15,wc[1]).multiply(new THREE.Matrix4().makeScale(1.15,2.3,1.15)));
  for(let k=0;k<4;k++){const p=P(S.at(41+k*.1,31));B.add(M.formwork,BOX,new THREE.Matrix4().makeTranslation(p[0],ground(...p)+.12+k*.14,p[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(S.u[1],S.u[0])+.04*k)).multiply(new THREE.Matrix4().makeScale(2.4,.12,1.2)));}
  for(let i=0;i<9;i++){const p=P(S.at(30+(i%3)*.15,30+Math.floor(i/3)*.15));B.add(M.rebar,BOX,new THREE.Matrix4().makeTranslation(p[0],ground(...p)+.1+Math.floor(i/3)*.08,p[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(S.u[1],S.u[0]))).multiply(new THREE.Matrix4().makeScale(9,.06,.06)));}
}

function frontage(B,F,P,ground){
  const lift=.07,face=F.face.map(P),kerb=F.plaza.slice(F.face.length).reverse().map(P);
  for(let i=1;i<face.length;i++){const q=[face[i-1],face[i],kerb[i],kerb[i-1]];B.add(M.paver,faces([down(q).map(([x,z])=>[x,ground(x,z)+lift,z])]));}
  for(const c of F.columns.map(P))B.add(M.column,BOX,new THREE.Matrix4().makeTranslation(c[0],ground(...c)+3.5,c[1]).multiply(new THREE.Matrix4().makeScale(.6,7,.6)));
  mural(B,F,P,ground);
  // Planters along the sidewalk, shrubs in them.
  for(const p of F.planters){const s=P(p.from),e=P(p.to),gp=Math.min(ground(...s),ground(...e));
    beam(B,M.planter,s,e,gp,.5,1.3);beam(B,M.soil,s,e,gp+.5,.02,1.1);
    const L2=Math.hypot(e[0]-s[0],e[1]-s[1]);for(let k=.6;k<L2-.4;k+=1.25){const q=[s[0]+(e[0]-s[0])*k/L2,s[1]+(e[1]-s[1])*k/L2];B.add(M.shrub,new THREE.IcosahedronGeometry(.48+hash(k*3)*.12,1),new THREE.Matrix4().makeTranslation(q[0],gp+.85,q[1]).multiply(new THREE.Matrix4().makeScale(1,.8,1)));}}
  for(const s of F.sculptures){const c=P(s.at),gs=ground(...c);
    if(s.kind==='walker')walker(B,c,gs);else creature(B,c,gs);}
}

// Revisão 5: the mural is a painted composition, not a grid: a deep blue ground crossed by four flowing
// ribbons and three discs (an original pattern; the real mural is not copied).
function mural(B,F,P,ground){
  const a=P(F.mural.a),b=P(F.mural.b),L=Math.hypot(b[0]-a[0],b[1]-a[1]),g=ground(...a),H=F.mural.y1-F.mural.y0;
  const ang=Math.atan2(b[1]-a[1],b[0]-a[0]),dir=[(b[0]-a[0])/L,(b[1]-a[1])/L];
  const onWall=(s,y)=>[a[0]+dir[0]*s,g+F.mural.y0+y,a[1]+dir[1]*s];
  const piece=(material,s,y,len,thick,depth,tilt=0)=>{const q=onWall(s,y);
    B.add(material,BOX,new THREE.Matrix4().makeTranslation(...q).multiply(new THREE.Matrix4().makeRotationY(-ang)).multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(len,thick,depth)));};
  piece(MURAL[0],L/2,H/2,L,H,.06);
  const ribbons=[[5,.22,.62,.55,1.1,.3],[2,.42,.5,.75,.8,1.9],[3,.62,.42,.6,1.3,3.7],[1,.8,.36,.5,.9,5.1]];
  ribbons.forEach(([colour,base,thick,amp,wave,phase],i)=>{
    const y=s=>H*base+amp*Math.sin(s/(L*wave)*Math.PI*2+phase),step=.3;
    for(let s=0;s<L-.01;s+=step){const e=Math.min(L,s+step),y0=y(s),y1=y(e);
      piece(MURAL[colour],(s+e)/2,(y0+y1)/2,Math.hypot(e-s,y1-y0)+.04,thick*(.75+.25*Math.sin(s*1.7+i)),.08+.012*i,Math.atan2(y1-y0,e-s));}
  });
  const disc=new THREE.CylinderGeometry(1,1,1,28);
  for(const [colour,s,y,r] of [[7,.18,.72,.55],[4,.55,.3,.42],[2,.84,.66,.7]]){const q=onWall(L*s,H*y);
    B.add(MURAL[colour],disc,new THREE.Matrix4().makeTranslation(...q).multiply(new THREE.Matrix4().makeRotationY(-ang)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)).multiply(new THREE.Matrix4().makeScale(r,.16,r)));}
}
// A round tapered tube from p (radius r0) to q (radius r1).
function tube(B,material,p,q,r0,r1,seg=12){
  const v=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),L=v.length();if(L<.01)return;
  const quat=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
  B.add(material,new THREE.CylinderGeometry(r1,r0,L,seg),new THREE.Matrix4().compose(new THREE.Vector3((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2),quat,new THREE.Vector3(1,1,1)));
}
const ball=(B,material,p,r,scale=[1,1,1])=>B.add(material,new THREE.SphereGeometry(r,18,12),new THREE.Matrix4().makeTranslation(...p).multiply(new THREE.Matrix4().makeScale(...scale)));
function plinth(B,c,gs,r){B.add(M.plinth,new THREE.CylinderGeometry(r,r+.06,.28,32),new THREE.Matrix4().makeTranslation(c[0],gs+.14,c[1]));}
// A tall yellow figure on four long jointed legs (original stand-in): smooth body, neck and head.
function walker(B,c,gs){
  plinth(B,c,gs,2.7);const top=gs+.28,body=[c[0],top+5,c[1]];
  ball(B,M.yellow,body,1,[1.2,.78,1.05]);
  tube(B,M.yellow,[body[0]+.5,body[1]+.4,body[2]],[body[0]+.85,body[1]+1.25,body[2]],.32,.22);
  ball(B,M.yellow,[body[0]+.95,body[1]+1.55,body[2]],.48,[1.1,.95,.95]);
  for(let k=0;k<4;k++){const ang=Math.PI/4+k*Math.PI/2,cx=Math.cos(ang),cz=Math.sin(ang);
    const hip=[c[0]+cx*.6,top+4.7,c[1]+cz*.6],knee=[c[0]+cx*1.9,top+3.4,c[1]+cz*1.9],foot=[c[0]+cx*2.3,top+.05,c[1]+cz*2.3];
    tube(B,M.yellow,hip,knee,.2,.15);ball(B,M.yellow,knee,.19);tube(B,M.yellow,knee,foot,.15,.08);
    B.add(M.yellow,new THREE.CylinderGeometry(.26,.3,.08,16),new THREE.Matrix4().makeTranslation(foot[0],top+.04,foot[2]));}
}
// A low white creature with red, blue and black spikes on short dark legs (original stand-in).
function creature(B,c,gs){
  plinth(B,c,gs,1.6);const top=gs+.28,body=[c[0],top+1.3,c[1]];
  ball(B,M.white,body,1,[1,.82,1.2]);
  for(let k=0;k<16;k++){const th=k*2.39996,ph=.35+((k*.618)%1)*1.15,dir=new THREE.Vector3(Math.cos(th)*Math.sin(ph),Math.cos(ph),Math.sin(th)*Math.sin(ph));
    const base=new THREE.Vector3(...body).addScaledVector(new THREE.Vector3(dir.x,dir.y*.82,dir.z*1.2),.92);
    const quat=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
    B.add([M.red,M.blue,M.black][k%3],new THREE.ConeGeometry(.13,.75+.25*((k*.37)%1),12),new THREE.Matrix4().compose(base.addScaledVector(dir,.3),quat,new THREE.Vector3(1,1,1)));}
  for(let k=0;k<4;k++){const ang=Math.PI/4+k*Math.PI/2;tube(B,M.black,[c[0]+Math.cos(ang)*.45,top+.75,c[1]+Math.sin(ang)*.55],[c[0]+Math.cos(ang)*.8,top,c[1]+Math.sin(ang)*.95],.12,.08);}
  for(const side of [-1,1])ball(B,M.black,[body[0]+side*.32,body[1]+.25,body[2]+1.12],.1);
}

// Revisão 5: stall lines (the parked cars are instanced at runtime: src/toronto-landmarks.js).
function parking(B,P,ground){
  const K=parkingLayout();
  for(const [a,b] of K.lines){const p=P(a),q=P(b);beam(B,M.stall,p,q,ground(...p)+.07,.012,.11);}
}

function corner(B,C,P,ground){
  const lift=.065,pl=C.plaza.map(P);
  B.add(M.paver,faces([down(pl).map(([x,z])=>[x,ground(x,z)+lift,z])]));
  const bed=C.planting.map(P);B.add(M.bed,faces([down(bed).map(([x,z])=>[x,ground(x,z)+lift+.01,z])]));
  for(let i=1;i<bed.length-1;i++)beam(B,M.granite,bed[i],bed[i+1],ground(...bed[i])+lift-.05,.2,.18);
  for(let k=0;k<14;k++){const i=1+Math.floor(hash(k)*(bed.length-2)),f=.2+hash(k+5)*.6,p=[bed[0][0]+(bed[i][0]-bed[0][0])*f,bed[0][1]+(bed[i][1]-bed[0][1])*f];
    B.add(M.tuft,new THREE.ConeGeometry(.18,.3,5),new THREE.Matrix4().makeTranslation(p[0],ground(...p)+lift+.15,p[1]));}
  for(const s of C.steps){const a=P(s.a),b=P(s.b);beam(B,M.granite,a,b,ground(...a)-.1,s.h+.1,s.depth);}
}

export function buildRedpathRoehampton(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),S=siteLayout(l),P=p=>toLandmark(l,p);
  towerFrame(B,S,P,ground,detail);crane(B,S,P,ground,detail);
  if(detail==='near'){
    hoarding(B,S,P,ground);siteYard(B,S,P,ground);
    const F=frontageLayout(l);if(F){frontage(B,F,P,ground);
      // Soffits under 150 Redpath's raised wings (the importer starts them at 7 m).
      for(const id of [1024100993,1024100994]){const r=l.refs.find(x=>x.osmId===id)?.points;if(r){const q=r.slice(0,-1).map(P),g=q.reduce((s,p)=>s+ground(...p),0)/q.length;B.add(M.soffit,prism(q,g+6.75,g+7,{top:false,bottom:true}));}}}
    const C=cornerLayout(l);if(C)corner(B,C,P,ground);
    parking(B,P,ground);
  }
  const root=new THREE.Group();root.name=`landmark:redpath-roehampton:${detail}`;
  for(const mesh of B.meshes('redpath-roehampton'))root.add(mesh);
  root.userData={landmark:'redpath-roehampton',osmId:l.osmId,detail,spec:'0078'};
  return root;
}
