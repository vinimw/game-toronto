// Redpath Ave & Roehampton Ave (docs/specs/0078, revisão 4). Frame: src/landmark-frame.js (outline
// 1422571402, landuse=construction). Layout: src/redpath-roehampton.js.
// SOURCES: OSM (the site outline; 150 Redpath's parts 1024100992/3/4; the sidewalks 1464993564,
// 1464993560, 1179807418; Acadian Court 56495110); the owner (a tower under construction there for
// years); Street View 2026 (looked at, not copied): the plaza under 150 Redpath's east wings with
// planters, a mural wall and large public sculptures, and 177 Redpath's corner with stepped stone seats
// and a planting bed. ESTIMATED / ORIGINAL: the tower's size and frame, the crane, the hoarding, the
// sculptures (stand-ins in the spirit of what is there, not replicas), the mural's pattern. No signage
// text, no logos, no people.
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {siteLayout,frontageLayout,cornerLayout} from '../../src/redpath-roehampton.js';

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
  bark:mat('bark',0x5e4a3a,{roughness:1}),
  leaves:mat('leaves',0x6d8f48,{roughness:1}),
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
  // The mural: a field of colour bands on the wall between the wings.
  const a=P(F.mural.a),b=P(F.mural.b),L=Math.hypot(b[0]-a[0],b[1]-a[1]),cols=Math.max(4,Math.round(L/1.1)),rows=5,g=ground(...a);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const s=[a[0]+(b[0]-a[0])*i/cols,a[1]+(b[1]-a[1])*i/cols],e=[a[0]+(b[0]-a[0])*(i+1)/cols,a[1]+(b[1]-a[1])*(i+1)/cols];
    const h=(F.mural.y1-F.mural.y0)/rows;beam(B,MURAL[Math.floor(hash(i*7+j*13)*MURAL.length)],s,e,g+F.mural.y0+j*h,h,.06);}
  // Planters along the sidewalk, shrubs in them.
  for(const p of F.planters){const s=P(p.from),e=P(p.to),gp=Math.min(ground(...s),ground(...e));
    beam(B,M.planter,s,e,gp,.5,1.3);beam(B,M.soil,s,e,gp+.5,.02,1.1);
    const L2=Math.hypot(e[0]-s[0],e[1]-s[1]);for(let k=.6;k<L2-.4;k+=1.25){const q=[s[0]+(e[0]-s[0])*k/L2,s[1]+(e[1]-s[1])*k/L2];B.add(M.shrub,new THREE.IcosahedronGeometry(.48+hash(k*3)*.12,1),new THREE.Matrix4().makeTranslation(q[0],gp+.85,q[1]).multiply(new THREE.Matrix4().makeScale(1,.8,1)));}}
  for(const s of F.sculptures){const c=P(s.at),gs=ground(...c);
    if(s.kind==='walker'){
      // A tall yellow figure on four long splayed legs (original stand-in).
      B.add(M.yellow,new THREE.IcosahedronGeometry(1,1),new THREE.Matrix4().makeTranslation(c[0],gs+5.2,c[1]).multiply(new THREE.Matrix4().makeScale(1.1,.85,1)));
      B.add(M.yellow,new THREE.IcosahedronGeometry(.55,1),new THREE.Matrix4().makeTranslation(c[0]+.3,gs+6.25,c[1]));
      for(let k=0;k<4;k++){const ang=Math.PI/4+k*Math.PI/2,foot=[c[0]+Math.cos(ang)*2.3,gs,c[1]+Math.sin(ang)*2.3],knee=[c[0]+Math.cos(ang)*1.6,gs+3.3,c[1]+Math.sin(ang)*1.6];
        strut(B,M.yellow,[c[0]+Math.cos(ang)*.5,gs+4.8,c[1]+Math.sin(ang)*.5],knee,.22);strut(B,M.yellow,knee,foot,.18);
        B.add(M.yellow,BOX,new THREE.Matrix4().makeTranslation(foot[0],gs+.06,foot[2]).multiply(new THREE.Matrix4().makeScale(.5,.12,.5)));}
    }else{
      // A low white creature with red, blue and black spikes (original stand-in).
      B.add(M.white,new THREE.IcosahedronGeometry(.95,1),new THREE.Matrix4().makeTranslation(c[0],gs+1.35,c[1]).multiply(new THREE.Matrix4().makeScale(1,.85,1.2)));
      for(let k=0;k<11;k++){const th=k*2.4,ph=.4+hash(k)*1.1,dir=new THREE.Vector3(Math.cos(th)*Math.sin(ph),Math.cos(ph),Math.sin(th)*Math.sin(ph)),base=new THREE.Vector3(c[0],gs+1.35,c[1]).addScaledVector(dir,.8);
        const quat=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
        B.add([M.red,M.blue,M.black][k%3],new THREE.ConeGeometry(.16,.9,6),new THREE.Matrix4().compose(base.addScaledVector(dir,.4),quat,new THREE.Vector3(1,1,1)));}
      for(let k=0;k<3;k++){const ang=k*Math.PI*2/3;strut(B,M.black,[c[0]+Math.cos(ang)*.4,gs+.9,c[1]+Math.sin(ang)*.4],[c[0]+Math.cos(ang)*.9,gs,c[1]+Math.sin(ang)*.9],.12);}
    }}
}

function corner(B,C,P,ground){
  const lift=.065,pl=C.plaza.map(P);
  B.add(M.paver,faces([down(pl).map(([x,z])=>[x,ground(x,z)+lift,z])]));
  const bed=C.planting.map(P);B.add(M.bed,faces([down(bed).map(([x,z])=>[x,ground(x,z)+lift+.01,z])]));
  for(let i=1;i<bed.length-1;i++)beam(B,M.granite,bed[i],bed[i+1],ground(...bed[i])+lift-.05,.2,.18);
  for(let k=0;k<14;k++){const i=1+Math.floor(hash(k)*(bed.length-2)),f=.2+hash(k+5)*.6,p=[bed[0][0]+(bed[i][0]-bed[0][0])*f,bed[0][1]+(bed[i][1]-bed[0][1])*f];
    B.add(M.tuft,new THREE.ConeGeometry(.18,.3,5),new THREE.Matrix4().makeTranslation(p[0],ground(...p)+lift+.15,p[1]));}
  for(const s of C.steps){const a=P(s.a),b=P(s.b);beam(B,M.granite,a,b,ground(...a)-.1,s.h+.1,s.depth);}
  for(const t of C.trees.map(P)){const g=ground(...t);B.add(M.bark,new THREE.CylinderGeometry(.14,.2,3.4,7),new THREE.Matrix4().makeTranslation(t[0],g+1.7,t[1]));
    B.add(M.leaves,new THREE.IcosahedronGeometry(2.1,1),new THREE.Matrix4().makeTranslation(t[0],g+4.6,t[1]).multiply(new THREE.Matrix4().makeScale(1,.85,1)));}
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
  }
  const root=new THREE.Group();root.name=`landmark:redpath-roehampton:${detail}`;
  for(const mesh of B.meshes('redpath-roehampton'))root.add(mesh);
  root.userData={landmark:'redpath-roehampton',osmId:l.osmId,detail,spec:'0078'};
  return root;
}
