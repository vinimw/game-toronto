// Varsity Stadium and the Back Campus Fields of the University of Toronto (docs/specs/0145). Frame: src/landmark-frame.js.
// SOURCES: OSM ways of the two landmark records (the stadium's outline, the grandstand 58741954, the Canadian-football pitch 235859937, the soccer
// pitch 306463941, the running track's two rings 235859935 and 235859934; the recreation ground 890560465). Layout shared with the runtime: src/uoft-campus.js.
// ESTIMATED: the turf and track colours (a blue track, green turf), the mowing stripes, the line marking dimensions (a Canadian-football field is
// 110 yd between goal lines and 65 yd wide; a soccer pitch is drawn from the OSM ring), the stands' tiers and seat colour, four floodlight masts, the
// scoreboard, the 2.4 m perimeter fence and the field-hockey pitches of the Back Campus (91.4 m x 55 m, scaled to fit). Original geometry only.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {open,fenceRuns,FENCE_HEIGHT,byOsmId,VARSITY,varsityLayout,backCampusLayout} from '../../src/uoft-campus.js';
import {drape,ribbon,tree,DM} from './park-dressing.mjs';

const BOX=new THREE.BoxGeometry(1,1,1);
const mtx=(x,y,z,yaw=0,s=[1,1,1])=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s));
const yawOf=d=>-Math.atan2(d[1],d[0]);
const M={
  turf:mat('campus-turf',0x4f8f45,{roughness:1}),turfLight:mat('campus-turf-light',0x5a9a4e,{roughness:1}),
  track:mat('campus-track',0x3b66a8,{roughness:1}),line:mat('campus-line',0xf2f1ea,{roughness:.8}),
  seat:mat('campus-seats',0x2e5a9e,{roughness:.8}),seatB:mat('campus-seats-light',0x9fb5d6,{roughness:.8}),
  concrete:mat('campus-concrete',0xa9a8a1,{roughness:.95}),brick:mat('campus-wall-brick',0x8e5b45,{roughness:.95}),
  steel:mat('campus-steel',0x4b5054,{roughness:.5,metalness:.15}),mesh:DM.mesh,
  lit:mat('lighting:campus-floodlights',0xf6f0d8,{roughness:.5,emissive:0xcfc7a0}),board:mat('campus-board',0x23282c,{roughness:.6}),
  boardText:mat('campus-board-text',0xe9e4c8,{roughness:.6}),
};
const scaleRing=(ring,k)=>{const c=ring.reduce((a,p)=>[a[0]+p[0]/ring.length,a[1]+p[1]/ring.length],[0,0]);return ring.map(p=>[c[0]+(p[0]-c[0])*k,c[1]+(p[1]-c[1])*k]);};
const strip=(B,material,c,yaw,len,wid,y,h=.03)=>B.add(material,BOX,mtx(c[0],y,c[1],yaw,[len,h,wid]));

export function buildVarsityStadium(l,detail='near',{ground=()=>0}={}){
  const near=detail==='near',B=new Batch(),L=p=>toLandmark(l,p),R=r=>open(r).map(L),V=varsityLayout(l);
  const outerTrack=byOsmId(l,VARSITY.trackOuter),innerTrack=byOsmId(l,VARSITY.trackInner),soccer=byOsmId(l,VARSITY.soccer);
  if(outerTrack)B.add(M.track,drape(R(outerTrack.points),ground,.03,near?2:6));
  if(innerTrack)B.add(M.turf,drape(R(innerTrack.points),ground,.06,near?2:6));
  const F=V.F,u=F.u,v=F.v,yaw=yawOf(u),yawAcross=yawOf(v),ctr=L(F.centre),gy=ground(...ctr)+.09;
  if(near){
    // Mowing stripes: alternate bands every 10 yd (9.14 m) along the pitch.
    const bands=Math.floor(F.length/9.14);
    for(let i=0;i<bands;i+=2)strip(B,M.turfLight,L(F.at(-F.length/2+(i+.5)*9.14,0)),yawAcross,F.width-1,9.14,gy);
    // Canadian-football markings: sidelines, goal lines and a yard line every 10 yd, hash marks at 1 yd tick.
    const lineW=.12,half=F.length/2-9,hw=Math.min(F.width/2-1,32.5);
    for(const s of [-1,1])strip(B,M.line,L(F.at(0,s*hw)),yaw,F.length-2,lineW,gy+.015);
    strip(B,M.line,L(F.at(-F.length/2+1,0)),yawAcross,hw*2,lineW,gy+.015);strip(B,M.line,L(F.at(F.length/2-1,0)),yawAcross,hw*2,lineW,gy+.015);
    for(let k=-5;k<=5;k++){const s=k*9.14;if(Math.abs(s)>half+1)continue;strip(B,M.line,L(F.at(s,0)),yawAcross,hw*2,lineW,gy+.015);}
    // The soccer pitch's own outline, from OSM.
    if(soccer)B.add(M.line,ribbon(R(soccer.points),ground,.07,.14,false));
    // Goal posts: a Canadian H on each goal line.
    for(const s of [-1,1]){const c=F.at(s*(F.length/2-1),0),g=ground(...L(c));
      for(const t of [-3.5,3.5]){const p=L(F.at(s*(F.length/2-1),t));B.add(M.steel,new THREE.CylinderGeometry(.09,.09,7,6),mtx(p[0],g+3.5,p[1]));}
      const p0=L(c);B.add(M.steel,BOX,mtx(p0[0],g+3.2,p0[1],yawAcross,[.12,.12,7.2]));}
  }
  // Grandstand: a concrete base with stepped blue seat tiers and a roof slab on posts, from the OSM ring.
  if(V.stands){
    const ring=R(V.stands),g0=Math.min(...ring.map(p=>ground(...p)));
    B.add(M.concrete,prism(ring,g0-1.5,g0+2.4,{top:true}));
    const tiers=near?6:3;
    for(let i=0;i<tiers;i++){const k=1-.045*i;B.add(i%2?M.seatB:M.seat,prism(scaleRing(ring,k),g0+2.4+i*1.15,g0+3.55+i*1.15,{top:true}));}
    B.add(M.steel,prism(scaleRing(ring,.8),g0+10.3,g0+10.6,{top:true}));
    if(near)for(let i=0;i<ring.length-1;i+=2){const p=scaleRing(ring,.8)[i];B.add(M.steel,new THREE.CylinderGeometry(.18,.18,7.8,6),mtx(p[0],g0+6.4,p[1]));}
  }
  // Floodlight masts at the track corners and the scoreboard behind the end zone.
  for(const p0 of V.lights){const p=L(p0),g=ground(...p);
    B.add(M.steel,new THREE.CylinderGeometry(.28,.42,28,8),mtx(p[0],g+14,p[1]));
    B.add(M.lit,BOX,mtx(p[0],g+28.4,p[1],yaw,[1.2,3.2,5.6]));}
  {const p=L(V.scoreboard.at),g=ground(...p);
    for(const t of [-4,4]){const q=L(F.at(F.length/2+26,t));B.add(M.steel,new THREE.CylinderGeometry(.2,.2,8,6),mtx(q[0],g+4,q[1]));}
    B.add(M.board,BOX,mtx(p[0],g+8+2.5,p[1],yawOf(v)+Math.PI/2,[.6,V.scoreboard.height,V.scoreboard.width]));
    if(near)B.add(M.boardText,BOX,mtx(p[0]-u[0]*.36,g+10.5,p[1]-u[1]*.36,yawOf(v)+Math.PI/2,[.1,.5,V.scoreboard.width*.8]));}
  // Perimeter chain-link fence with gates (src/uoft-campus.js `fenceRuns`) and brick piers at the gate corners.
  const outline=open(l.points);
  fenceRuns(l).forEach(([a,b],i)=>{const A=L(a),Bp=L(b),len=Math.hypot(Bp[0]-A[0],Bp[1]-A[1]);if(len<.3)return;
    const d=[(Bp[0]-A[0])/len,(Bp[1]-A[1])/len],n=Math.max(1,Math.ceil(len/(near?3:8)));
    for(let k=0;k<n;k++){const s=(k+.5)/n,p=[A[0]+(Bp[0]-A[0])*s,A[1]+(Bp[1]-A[1])*s],g=ground(...p);
      B.add(M.mesh,BOX,mtx(p[0],g+FENCE_HEIGHT/2-.1,p[1],yawOf(d),[len/n+.02,FENCE_HEIGHT,.05]));}
    if(near){const g=ground(...A);B.add(M.steel,new THREE.CylinderGeometry(.06,.06,FENCE_HEIGHT+.2,6),mtx(A[0],g+FENCE_HEIGHT/2,A[1]));
      B.add(M.steel,BOX,mtx((A[0]+Bp[0])/2,ground((A[0]+Bp[0])/2,(A[1]+Bp[1])/2)+FENCE_HEIGHT-.1,(A[1]+Bp[1])/2,yawOf(d),[len,.06,.06]));}});
  if(near)for(const p0 of outline.filter((_,i)=>i%5===0)){const p=L(p0);const g=ground(...p);tree(B,[p[0]+Math.sign(p[0])*1,p[1]],ground,9+(Math.abs(Math.round(p[0]*3))%4),'broadleaf');}
  return finish(B,l,detail);
}

export function buildBackCampusFields(l,detail='near',{ground=()=>0}={}){
  const near=detail==='near',B=new Batch(),L=p=>toLandmark(l,p),G=backCampusLayout(l),F=G.F;
  B.add(M.turf,drape(open(l.points).map(L),ground,.04,near?3:8));
  const yawLen=yawOf(F.v),yawWid=yawOf(F.u),line=(c,len,wid,yaw,g)=>strip(B,M.line,c,yaw,len,wid,g+.07,.02);
  for(const p of G.pitches){
    const c=L(G.at(p,0,0)),g=ground(...c);
    strip(B,M.turfLight,c,yawLen,G.pitchLength,G.pitchWidth,g+.06,.02);
    if(!near)continue;
    // Hockey/soccer markings: boundary, halfway line, 23 m lines, centre circle, shooting circles and the goals.
    const hl=G.pitchLength/2,hw=G.pitchWidth/2,at=(s,t)=>L(G.at(p,s,t));
    for(const t of [-1,1])line(at(0,t*hw),G.pitchLength,.1,yawLen,g);
    for(const s of [-1,1])line(at(s*hl,0),G.pitchWidth,.1,yawWid,g);
    line(at(0,0),G.pitchWidth,.1,yawWid,g);
    for(const s of [-1,1])line(at(s*(hl-23),0),G.pitchWidth,.08,yawWid,g);
    const circle=(cen,r,a0,a1)=>{const pts=[];for(let i=0;i<=24;i++){const a=a0+(a1-a0)*i/24;pts.push(L(G.at(p,cen[0]+Math.sin(a)*r,cen[1]+Math.cos(a)*r)));}B.add(M.line,ribbon(pts,ground,.05,.1,false));};
    circle([0,0],Math.min(9.15,hw*.4),0,Math.PI*2);
    for(const s of [-1,1])circle([s*hl,0],Math.min(14.6,hw*.6),s>0?-Math.PI:0,s>0?0:Math.PI);
    // Goals: two posts and a crossbar, with a net behind.
    for(const s of [-1,1]){const gc=at(s*hl,0),gg=ground(...gc);
      for(const t of [-1.83,1.83]){const q=at(s*hl,t);B.add(DM.post,new THREE.CylinderGeometry(.06,.06,2.14,6),mtx(q[0],gg+1.07,q[1]));}
      B.add(DM.post,BOX,mtx(gc[0],gg+2.1,gc[1],yawWid,[.1,.1,3.7]));
      B.add(DM.net,BOX,mtx(gc[0]+F.v[0]*s*.9,gg+1.05,gc[1]+F.v[1]*s*.9,yawWid,[.04,2.1,3.7]));}
  }
  // Floodlight masts at the four corners of the ground.
  for(const s of [-1,1])for(const t of [-1,1]){const p=L(F.at(s*(F.length/2-3),t*(F.width/2-3))),g=ground(...p);
    B.add(M.steel,new THREE.CylinderGeometry(.24,.36,22,8),mtx(p[0],g+11,p[1]));B.add(M.lit,BOX,mtx(p[0],g+22.3,p[1],yawLen,[4.4,2.4,1]));}
  return finish(B,l,detail);
}
function finish(B,l,detail){
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;
  for(const mesh of B.meshes(l.id))root.add(mesh);
  root.userData={landmark:l.id,osmId:l.osmId,detail,spec:'0145'};return root;
}
