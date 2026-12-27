// Rogers Centre (docs/specs/0043, fase C). Frame: src/landmark-frame.js (outline 7969701).
// SOURCES: OSM outline 7969701 (height 86, 31 levels) and its building:part ways (podium and
// hotel 20–53 m, bowl `roof:shape=dome` 86 m, 1104122006); OSM gates (refs 2, 5, 6, 9A, 12, 14).
// Wikipedia (Rogers Centre): four roof panels, the north one fixed, two middle panels sliding over
// it, the south semicircular panel rotating into the stack; "31-storey-high" roof. Modelled
// CLOSED (the documented configuration seen from the street most of the year).
// ESTIMATED: bowl wall height (32 m, as the podium parts around it), the roof's rise profile, the
// panel seam positions (quarters along the bowl's long axis), rib spacing, pilaster rhythm, gate
// portal size, the panel-edge fascia (3.4 m), the concourse band (9–11.5 m), sign height (3 m), the seam lip, podium fin rhythm (6 m), the upper concourse window band. No sculptures (artworks are not replicated), no interior.
import * as THREE from 'three';
import {ROGERS_CENTRE_MEMORY} from '../../src/rogers-centre-memory.js';
import {Batch,mat,faces,prism,loft} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {textBoxes} from './letters.mjs';

const M={
  concrete:mat('precast',0xd3cfc5,{roughness:.86}),
  concreteDark:mat('precast-shade',0xaaa59b,{roughness:.9}),
  pilaster:mat('pilaster',0xe2ded5,{roughness:.8}),
  glass:mat('glass-band',0x56656d,{roughness:.25,side:THREE.DoubleSide}),
  // Revisão 2026-12-10: the roof reads near-white in daylight photos (painted steel panels).
  // No environment map here: a faint emissive stands in for the sky the white steel reflects on
  // the side away from the (north-west) sun.
  roof:mat('roof-panels',0xf3f4f2,{roughness:.5,emissive:0x50535a}),
  rib:mat('roof-ribs',0xc3c7c9,{roughness:.45}),
  // Revisão 6 (foto 4): the sliding panel's edge is a thick white arched fascia, not a grey seam.
  seam:mat('roof-seam',0xe8eae9,{roughness:.5,emissive:0x2c2e30}),
  band:mat('concourse-band',0x2f6656,{roughness:.6,emissive:0x0a1a15,side:THREE.DoubleSide}),
  sign:mat('sign-red',0xd0181f,{roughness:.45,emissive:0x5a0808}),
  portal:mat('gate-portal',0x1f2326,{roughness:.7}),
  cap:mat('roof-membrane',0x7d7f7b,{roughness:.95}),
  // Spec 0193: Gate 14 on Blue Jays Way (the leaning concrete tower with the glass wall and the blue banner).
  banner:mat('gate-banner',0x0d3f9b,{roughness:.55,emissive:0x04122e}),
  white:mat('gate-letters',0xf4f4f0,{roughness:.5,emissive:0x303030}),
  leaf:mat('gate-leaf',0xd8301f,{roughness:.55,emissive:0x400a05,side:THREE.DoubleSide}),
  gold:mat('gate-gold',0xc89a3c,{roughness:.45,emissive:0x2a1c05}),
  planter:mat('gate-planter',0x8d8a82,{roughness:.9}),
  flowers:mat('gate-flowers',0x9c3a6e,{roughness:.9}),
  grass:mat('gate-grass',0x7b8a3c,{roughness:.9}),
  barrier:mat('gate-barrier',0xaaa9a2,{roughness:.9}),
  paving:mat('gate-paving',0xb9b5ab,{roughness:.9}),
  dark:mat('gate-recess',0x15181a,{roughness:.8}),
};
const WALL=32;

const ringOf=(l,points)=>{const r=points.slice(0,-1).map(p=>toLandmark(l,p));return r;};
const centroid=r=>r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0]);
function principal(ring){
  const [cx,cz]=centroid(ring);let xx=0,zz=0,xz=0;
  for(const [x,z] of ring){xx+=(x-cx)**2;zz+=(z-cz)**2;xz+=(x-cx)*(z-cz);}
  const a=.5*Math.atan2(2*xz,xx-zz);return {c:[cx,cz],u:[Math.cos(a),Math.sin(a)],v:[-Math.sin(a),Math.cos(a)]};
}
// Resample a ring to `n` points evenly by arc length.
function resample(ring,n){
  const segs=ring.map((p,i)=>{const q=ring[(i+1)%ring.length];return [p,q,Math.hypot(q[0]-p[0],q[1]-p[1])];});
  const total=segs.reduce((s,x)=>s+x[2],0),out=[];let k=0,acc=0;
  for(let i=0;i<n;i++){const d=i/n*total;while(acc+segs[k][2]<d){acc+=segs[k][2];k++;}const [p,q,l]=segs[k],t=(d-acc)/(l||1);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
  return out;
}

// Facade of a podium part: walls with glazed ribbons (by levels) and a parapet.
function podium(B,ring,h,levels){
  const storeys=Math.max(1,levels||Math.round(h/4));const step=h/storeys;
  B.add(M.concrete,prism(ring,0,h,{top:false}));
  const out=[];
  // Foto 4: a few long horizontal openings, not a band on every storey.
  for(let k=1;k<storeys;k+=2){
    const y0=k*step+step*.55,y1=k*step+step*.8;
    for(let i=0;i<ring.length;i++){
      const p=ring[i],q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<4)continue;
      const nx=(q[1]-p[1])/l,nz=-(q[0]-p[0])/l,ccw=area(ring)>0?1:-1,o=.06*ccw;
      const a=[p[0]+nx*o+(q[0]-p[0])*.04,p[1]+nz*o+(q[1]-p[1])*.04],b=[q[0]+nx*o-(q[0]-p[0])*.04,q[1]+nz*o-(q[1]-p[1])*.04];
      out.push([[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]]);
    }
  }
  B.add(M.glass,faces(out.map(f=>area(ring)>0?f:f.slice().reverse())));
  B.add(M.cap,prism(ring,h-.02,h,{top:true}));
  // Vertical precast fins every ~6 m (ESTIMATED rhythm): the podium reads as the stadium's
  // ribbed concrete base, not as a parking deck of plain horizontal bands.
  const fin=new THREE.BoxGeometry(.7,h,.6);fin.translate(0,h/2,0);
  const ccw=area(ring)>0?1:-1;
  for(let i=0;i<ring.length;i++){
    const p=ring[i],q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<4)continue;
    const a=Math.atan2(q[1]-p[1],q[0]-p[0]),nx=(q[1]-p[1])/l*ccw,nz=-(q[0]-p[0])/l*ccw,count=Math.max(1,Math.round(l/6));
    for(let j=0;j<=count;j++){const t=j/count,x=p[0]+(q[0]-p[0])*t+nx*.3,z=p[1]+(q[1]-p[1])*t+nz*.3;
      B.add(M.pilaster,fin,new THREE.Matrix4().makeTranslation(x,0,z).multiply(new THREE.Matrix4().makeRotationY(-a)));}
  }
}
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;

// Spec 0193: Gate 14, the entrance of the west side, on Blue Jays Way. SOURCES: two street photographs of the entrance (the owner's) and the OSM outline edge it sits on. ESTIMATED: every
// size. A leaning tower of raw concrete (34 m wide at the foot, 20 m at the top, 36 m high, 3 m deep) on the outline's west edge, a recessed doorway under a blue banner with
// TORONTO BLUE JAYS, a blue panel with a red maple leaf at its right foot, a wall of glass over the banner and two concrete balconies at the top. The sculpture group that sits in
// the balconies in real life is an artwork and is not replicated (as for the other sculptures, spec 0043). The gate is the one with the memory in front of it (spec 0193).
function gate14(B,l,gate,ground){
  const ring=ringOf(l,l.points);
  // The outline edge nearest to the gate, on the west side: its outward normal points away from the stadium's centre.
  const [gx,gz]=toLandmark(l,gate.point),cen=centroid(ring);let best=null;
  for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length],dx=q[0]-p[0],dz=q[1]-p[1],L2=dx*dx+dz*dz||1;
    const k=Math.max(0,Math.min(1,((gx-p[0])*dx+(gz-p[1])*dz)/L2)),px=p[0]+dx*k,pz=p[1]+dz*k,d=Math.hypot(gx-px,gz-pz);
    if(Math.hypot(dx,dz)>20&&(!best||d<best.d))best={d,p,q,at:[px,pz]};}
  const L=Math.hypot(best.q[0]-best.p[0],best.q[1]-best.p[1]),t=[(best.q[0]-best.p[0])/L,(best.q[1]-best.p[1])/L];
  let n=[t[1],-t[0]];if(n[0]*(best.at[0]-cen[0])+n[1]*(best.at[1]-cen[1])<0)n=[-n[0],-n[1]];
  // Centre of the tower along the edge: level with the gate.
  const W=[gx,gz],along=(W[0]-best.at[0])*t[0]+(W[1]-best.at[1])*t[1],origin=[best.at[0]+t[0]*along,best.at[1]+t[1]*along];
  // Spec 0193 (revisão 3): the floor of the plaza is the ground where the memory stands (it floated 1.5 m over the lawn), and everything stands on footings 8 m deep that the ground hides.
  const spot=toLandmark(l,ROGERS_CENTRE_MEMORY),g=ground(spot[0],spot[1]);
  const P=(x,y,z)=>[origin[0]+t[0]*x+n[0]*z,g+y,origin[1]+t[1]*x+n[1]*z];
  const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(t[0],0,t[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
  const at=(x,y,z)=>new THREE.Matrix4().makeTranslation(...P(x,y,z)).multiply(basis);
  const box=(material,w,h,d,x,y,z)=>B.add(material,new THREE.BoxGeometry(w,h,d),at(x,y+h/2,z+d/2).clone());
  // A quad facing out of the solid: flipped if its normal points at `inside`.
  const inside=P(0,12,1);
  const quad=(pts)=>{const [a,b,c]=pts,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    return nn[0]*(inside[0]-a[0])+nn[1]*(inside[1]-a[1])+nn[2]*(inside[2]-a[2])>0?pts.slice().reverse():pts;};
  const H=38,D=5,foot=17,top=10;
  const half=y=>foot-(foot-top)*y/H;
  const solid=[
    [P(-foot,0,D),P(foot,0,D),P(top,H,D),P(-top,H,D)],  // front
    [P(-foot,0,0),P(-foot,0,D),P(-top,H,D),P(-top,H,0)], // left lean
    [P(foot,0,D),P(foot,0,0),P(top,H,0),P(top,H,D)],     // right lean
    [P(-top,H,D),P(top,H,D),P(top,H,0),P(-top,H,0)],     // roof
  ].map(quad);
  B.add(M.concrete,faces(solid));
  box(M.concrete,foot*2,8,D,0,-8,0);
  // Doorway: a dark recess, glass doors and the gate number.
  box(M.dark,20,8.4,.5,0,0,D+.02);
  box(M.glass,18,6.2,.2,0,.4,D+.5);
  for(let i=-4;i<=4;i++)box(M.pilaster,.25,6.4,.3,i*2.1,.4,D+.55);
  for(const {geometry,matrix} of textBoxes('14',{height:1.1,stroke:.2,depth:.15}))B.add(M.white,geometry,at(8.2,7.2,D+.55).multiply(matrix));
  // Blue banner over it.
  box(M.banner,25,3.1,.6,0,9,D+.02);
  for(const {geometry,matrix} of textBoxes('TORONTO BLUE JAYS',{height:1.25,stroke:.17,depth:.15,advance:.95}))B.add(M.white,geometry,at(0,9.9,D+.62).multiply(matrix));
  // A glass wall over the banner (a grid of 5 by 3 panes) and its concrete frame.
  const gw=22;box(M.glass,gw,10,.2,0,13.5,D+.02);
  for(let i=0;i<=5;i++)box(M.pilaster,.35,10.2,.3,-gw/2+i*gw/5,13.4,D+.1);
  for(let j=0;j<=3;j++)box(M.pilaster,gw+.3,.35,.3,0,13.5+j*10/3,D+.1);
  // The blue panel with the red maple leaf at the right foot.
  box(M.banner,6,12.5,.5,foot-4.6,0,D+.02);
  const leaf=new THREE.Shape(),pts=[[0,1],[.18,.62],[.5,.7],[.42,.38],[.78,.28],[.64,.12],[.9,-.1],[.4,-.1],[.4,-.55],[.04,-.45],[0,-.9],[-.04,-.45],[-.4,-.55],[-.4,-.1],[-.9,-.1],[-.64,.12],[-.78,.28],[-.42,.38],[-.5,.7],[-.18,.62]];
  pts.forEach(([x,y],i)=>i?leaf.lineTo(x*2.4,y*2.4):leaf.moveTo(x*2.4,y*2.4));leaf.closePath();
  B.add(M.leaf,new THREE.ShapeGeometry(leaf),at(foot-4.6,6.6,D+.55));
  // Two concrete balconies near the top, where the sculpture group sits (not replicated).
  for(const [y,w] of [[24.5,13],[30,10]]){box(M.concrete,w,.9,3.2,1,y,D-.2);box(M.concrete,w,.7,.9,1,y+4.3,D+2.1);box(M.dark,w-1,3.4,.4,1,y+.9,D-.1);}
  // The sculpture group (a simplified one: seven gilded figures leaning out of the two balconies, a
  // pointing arm, binoculars, a camera) so the tower reads as the one in the photographs; the artwork itself is not copied.
  const figure=(x,y,z,arm)=>{
    B.add(M.gold,new THREE.SphereGeometry(.55,10,8),at(x,y+1.9,z));
    B.add(M.gold,new THREE.CapsuleGeometry(.55,1.2,4,8),at(x,y+.7,z));
    B.add(M.gold,new THREE.CylinderGeometry(.14,.14,2.2,6).rotateZ(Math.PI/2).rotateY(arm),at(x+.5,y+1.5,z+.3));
  };
  [-2.8,.2,3.4].forEach((dx,i)=>figure(1+dx,24.5+.9,D+1.2,i*.3-.3));
  [-1.8,1.4,4].forEach((dx,i)=>figure(1+dx,30+.9,D+1.2,i*.4));
  // Plaza: paving wider than the tower, planters with grass and flowers at both ends and a row of
  // concrete barriers along the edge (photograph 2), flush with the pavement.
  box(M.paving,44,8.02,12,0,-8,D);
  for(const sx of [-1,1]){
    box(M.planter,8,9,3.2,sx*19,-8,D+1);box(M.grass,7.4,.15,2.6,sx*19,1.0,D+1.3);
    for(let k=0;k<6;k++)box(M.flowers,.7,.5,.7,sx*19+(k-2.5)*1.1,1.1,D+2.2);
  }
  for(let k=-6;k<=6;k++)if(Math.abs(k)>1)box(M.barrier,2.6,.9,.6,k*3.4,0,D+10.8);
  // The blue wing on the left of the banner, as in the second photograph.
  box(M.banner,7,8.5,.4,-foot+.9,0,D+.02);
}

export function buildRogersCentre(l,detail='near',{ground=()=>0}={}){
  const B=new Batch();const near=detail==='near';
  const bowlPart=l.parts.find(p=>p.roof==='dome');
  for(const part of l.parts){
    if(part===bowlPart)continue;
    const ring=ringOf(l,part.points),h=part.height??(part.levels?part.levels*4:20);
    if(near)podium(B,ring,h,part.levels);else B.add(M.concrete,prism(ring,0,h));
  }
  // Bowl wall: the dome part's outline, pilasters and a top band.
  const bowl=ringOf(l,bowlPart.points);
  const n=near?192:64,edge=resample(area(bowl)>0?bowl:bowl.slice().reverse(),n);
  B.add(M.concrete,loft([{y:0,ring:edge},{y:WALL-2.2,ring:edge}]));
  B.add(M.concreteDark,loft([{y:WALL-2.2,ring:edge},{y:WALL,ring:edge}]));
  if(near){
    // Upper concourse windows: a dark band just under the cornice (ESTIMATED 23–28 m), set
    // 5 cm proud of the wall; the pilasters cross it.
    const ccw=area(edge)>0?1:-1,band=[];
    for(let i=0;i<n;i++){const p=edge[i],q=edge[(i+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=(q[1]-p[1])/l*ccw*.05,nz=-(q[0]-p[0])/l*ccw*.05;
      band.push([[p[0]+nx,23,p[1]+nz],[q[0]+nx,23,q[1]+nz],[q[0]+nx,28,q[1]+nz],[p[0]+nx,28,p[1]+nz]]);}
    B.add(M.glass,faces(band.map(f=>ccw>0?f:f.slice().reverse())));
  }
  const {c,u,v}=principal(bowl);
  const toUV=([x,z])=>[(x-c[0])*u[0]+(z-c[1])*u[1],(x-c[0])*v[0]+(z-c[1])*v[1]];
  const sMax=Math.max(...edge.map(p=>Math.abs(toUV(p)[0])));
  if(near){
    // Pilasters every ~7 m around the bowl (ESTIMATED rhythm).
    const box=new THREE.BoxGeometry(1.1,WALL-2.4,.8);box.translate(0,(WALL-2.4)/2,0);
    for(let i=0;i<n;i+=2){const p=edge[i],q=edge[(i+1)%n];const a=Math.atan2(q[1]-p[1],q[0]-p[0]);
      const nrm=[Math.sin(a),-Math.cos(a)];B.add(M.pilaster,box,new THREE.Matrix4().makeTranslation(p[0]+nrm[0]*.35,0,p[1]+nrm[1]*.35).multiply(new THREE.Matrix4().makeRotationY(-a)));}
    // Gate portals at the OSM gates: dark recess on the nearest stretch of the bowl or podium.
    const portal=new THREE.BoxGeometry(8,6,1.2);portal.translate(0,3,0);
    for(const g of l.entrances){
      if(g.name==='Gate 14'){gate14(B,l,g,ground);continue;} // spec 0193: it has its own tower
      const [x,z]=toLandmark(l,g.point);let best=null;
      for(let i=0;i<n;i++){const p=edge[i],d=Math.hypot(p[0]-x,p[1]-z);if(!best||d<best.d)best={d,i};}
      const p=edge[best.i],q=edge[(best.i+1)%n],a=Math.atan2(q[1]-p[1],q[0]-p[0]);
      const at=best.d<12?p:[x,z];
      // The portal stands on the ground at the gate: up to 9 m above the stadium's lowest corner
      // (Gates 2, 12 and 14 are on the podium side), where a portal at y = 0 was buried.
      B.add(M.portal,portal,new THREE.Matrix4().makeTranslation(at[0],ground(at[0],at[1]),at[1]).multiply(new THREE.Matrix4().makeRotationY(-a)));
    }
  }
  // Roof (closed): a shell from the wall top to 86 m; the centre is the bowl's centroid, so the
  // crown follows the OSM outline.
  const rings=near?28:10,top=bowlPart.height??86;
  const rise=k=>WALL+(top-WALL)*Math.sqrt(Math.max(0,1-k*k));
  const slices=[];for(let j=0;j<=rings;j++){const k=1-j/rings;slices.push({y:0,ring:edge.map(([x,z])=>[c[0]+(x-c[0])*k,c[1]+(z-c[1])*k])});}
  const pos=[];
  for(let j=0;j<rings;j++){const k0=1-j/rings,k1=1-(j+1)/rings;
    for(let i=0;i<n;i++){const a=slices[j].ring[i],b=slices[j].ring[(i+1)%n],cc=slices[j+1].ring[(i+1)%n],d=slices[j+1].ring[i];
      pos.push([[a[0],rise(k0),a[1]],[d[0],rise(k1),d[1]],[cc[0],rise(k1),cc[1]],[b[0],rise(k0),b[1]]]);}}
  B.add(M.roof,faces(pos));
  if(near){
    // Panel seams (three, across the long axis) and ribs: transverse on the middle panels, radial
    // on the two end panels.
    const surf=(s,t)=>{const x=c[0]+u[0]*s+v[0]*t,z=c[1]+u[1]*s+v[1]*t;
      // k: fraction of the way to the edge along the ray from the centre.
      const ang=Math.atan2(z-c[1],x-c[0]);let e=edge[0],dot=-2;
      for(const p of edge){const d=Math.cos(Math.atan2(p[1]-c[1],p[0]-c[0])-ang);if(d>dot){dot=d;e=p;}}
      const k=Math.hypot(x-c[0],z-c[1])/Math.max(1,Math.hypot(e[0]-c[0],e[1]-c[1]));return k<1?[x,rise(k)+.25,z]:null;};
    // Raised members along the surface: boxes between consecutive points (the arched trusses and
    // the panel edges stand out of the skin and catch the light).
    const unit=new THREE.BoxGeometry(1,1,1);
    const strip=(pts,w,material,h=.8)=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(!a||!b)continue;
      const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=d.length();if(L<.01)continue;
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),d.clone().normalize());
      B.add(material,unit,new THREE.Matrix4().compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2+h/2-.2,(a[2]+b[2])/2),q,new THREE.Vector3(L+.05,h,w)));}};
    const tSpan=sMax*1.2;
    // Panel edges: the four panels overlap at three seams, seen as a stepped lip (ESTIMATED 2.2 m).
    for(const s of [-sMax*.5,0,sMax*.5]){const line=[];for(let t=-tSpan;t<=tSpan;t+=3)line.push(surf(s,t));strip(line,3,M.seam,3.4);}
    // Transverse arches on the two sliding barrel panels, radial ribs on the end panels.
    for(let s=-sMax*.5+9;s<sMax*.5-4;s+=9){if(Math.abs(s)<4)continue;const line=[];for(let t=-tSpan;t<=tSpan;t+=4)line.push(surf(s,t));strip(line,.5,M.rib,.35);}
    for(const sign of [-1,1])for(let k=1;k<12;k++){const a=(k/12-.5)*Math.PI,line=[];
      for(let r=0;r<=sMax;r+=4)line.push(surf(sign*(sMax*.5+Math.cos(a)*r),Math.sin(a)*r));strip(line,.45,M.rib,.3);}
  }
  if(near){
    // Dark green concourse band around the base (foto 4: the band at about a third of the wall;
    // ESTIMATED 9–11.5 m), on the bowl and on every podium part tall enough to carry it.
    // Each stretch sits above the street there (the site climbs up to 9 m across the stadium).
    const bandRing=(r,y0,y1,off)=>{const ccw=area(r)>0?1:-1,q=[];for(let i=0;i<r.length;i++){const p=r[i],e=r[(i+1)%r.length],L=Math.hypot(e[0]-p[0],e[1]-p[1])||1,nx=(e[1]-p[1])/L*ccw*off,nz=-(e[0]-p[0])/L*ccw*off;
      const g=ground((p[0]+e[0])/2,(p[1]+e[1])/2);q.push([[p[0]+nx,g+y0,p[1]+nz],[e[0]+nx,g+y0,e[1]+nz],[e[0]+nx,g+y1,e[1]+nz],[p[0]+nx,g+y1,p[1]+nz]]);}return faces(q.map(f=>ccw>0?f:f.slice().reverse()));};
    B.add(M.band,bandRing(edge,8.5,11.5,.7));
    for(const part of l.parts)if(part!==bowlPart&&(part.height??20)>12)B.add(M.band,bandRing(ringOf(l,part.points),8.5,11.5,.7));
    // "ROGERS CENTRE" twice on the south facade, near the top of the wall (foto 4), in the block
    // letters of letters.mjs (not the logotype): 3 m high, red, 0.3 m proud of the outer face.
    const parts=l.parts.filter(p=>p!==bowlPart).map(p=>({ring:ringOf(l,p.points),h:p.height??(p.levels?p.levels*4:20)}));
    const inside=([x,z],r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
    const top=pt=>Math.max(inside(pt,edge)?WALL:0,...parts.filter(p=>inside(pt,p.ring)).map(p=>p.h));
    const signY=WALL-7.5;
    for(const deg of [-28,28]){
      // From far out on the south side, walk toward the bowl's centre until a face tall enough.
      const a=Math.PI/2+deg*Math.PI/180;let hit=null;
      for(let d=260;d>0;d-=.25){const pt=[c[0]+Math.cos(a)*d,c[1]+Math.sin(a)*d];if(top(pt)>=signY+4){hit=pt;break;}}
      if(!hit)continue;
      // The face: the outer edge 8 m to each side of the hit; its normal points away from the bowl.
      const side=e=>{const t=[-Math.sin(a),Math.cos(a)];for(let d=-6;d<=10;d+=.25){const pt=[hit[0]+t[0]*e+Math.cos(a)*d,hit[1]+t[1]*e+Math.sin(a)*d];if(top(pt)<signY+4)return pt;}return [hit[0]+t[0]*e,hit[1]+t[1]*e];};
      const L=side(-8),R=side(8),tx=R[0]-L[0],tz=R[1]-L[1],tl=Math.hypot(tx,tz)||1;
      let n=[tz/tl,-tx/tl];if(n[0]*Math.cos(a)+n[1]*Math.sin(a)<0)n=[-n[0],-n[1]];
      const face=[(L[0]+R[0])/2,(L[1]+R[1])/2],t=[n[1],-n[0]];
      const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(t[0],0,t[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
      const place=new THREE.Matrix4().makeTranslation(face[0]+n[0]*.7,signY,face[1]+n[1]*.7).multiply(basis); // in front of the 0.6 m fins
      for(const {geometry,matrix} of textBoxes('ROGERS CENTRE',{height:3.4,stroke:.2}))B.add(M.sign,geometry,place.clone().multiply(matrix));
    }
  }
  const root=new THREE.Group();root.name=`landmark:rogers-centre:${detail}`;
  for(const mesh of B.meshes('rogers-centre'))root.add(mesh);
  root.userData={landmark:'rogers-centre',osmId:l.osmId,detail,spec:'0043',configuration:'roof closed'};
  return root;
}
