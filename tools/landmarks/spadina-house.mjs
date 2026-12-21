// Spadina House (Spadina Museum), 285 Spadina Rd (docs/specs/0085, revisão 1). Frame: src/landmark-frame.js (outline 22480718).
// SOURCES: OSM outline 22480718 (`building:levels=2`, `roof:levels=1`: two storeys and a third in the roof, the floor
// Albert Austin added in 1912) and node 1138434290 (`tourism=museum`); Wikipedia "Spadina House" (read): an Italianate
// house with later Victorian and Edwardian additions, bay windows, brick chimneys, a brick and stone terrace, about
// 6 acres of restored 1905 gardens. ESTIMATED: wall colour (painted brick, cream), trim, the hip roof over the outline's oriented
// rectangle (the round north bay sits under it) and its slate colour, storey height (3.8 m), window spacing (3.2 m), the
// verandah on the garden front, chimney positions. Original geometry; nothing from Google Maps or Street View.
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {spadinaLayout,verandahRing} from '../../src/spadina-house.js';
import {addDressing} from './park-dressing.mjs';

const M={
  wall:mat('painted-brick',0xe6dcc3,{roughness:.9}),
  plinth:mat('stone-plinth',0x8f8b82,{roughness:.95}),
  trim:mat('white-trim',0xf4f1e8,{roughness:.7}),
  glass:mat('window-glass',0x27333b,{roughness:.15,metalness:.15}),
  shutter:mat('shutter',0x2f4a36,{roughness:.8}),
  roof:mat('slate-roof',0x4d5257,{roughness:.85}),
  brick:mat('chimney-brick',0x8e4a3a,{roughness:.9}),
  deck:mat('verandah-deck',0x9b8c74,{roughness:.9}),
  door:mat('door',0x3a2a20,{roughness:.7}),
  lit:mat('lighting:window-glow',0xf3d9a0,{roughness:.6,emissive:0x8a6a30}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const mtx=(x,y,z,yaw=0,s=[1,1,1])=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s));
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const signedArea=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
const STOREY=3.8,WALL=2*STOREY;
function ringEdges(r){const s=signedArea(r)>0?1:-1;
  return r.map((a,i)=>{const b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,d=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    return {a,b,d,length:l,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],normal:[d[1]*s,-d[0]*s]};});}
// The main block's oriented rectangle (minimum area over the outline's edge directions).
function block(r){
  let best=null;
  for(const e of ringEdges(r)){if(e.length<3)continue;const u=e.d,v=[-u[1],u[0]],pu=r.map(p=>p[0]*u[0]+p[1]*u[1]),pv=r.map(p=>p[0]*v[0]+p[1]*v[1]);
    const a=(Math.max(...pu)-Math.min(...pu))*(Math.max(...pv)-Math.min(...pv));
    if(!best||a<best.a)best={a,u,v,u0:Math.min(...pu),u1:Math.max(...pu),v0:Math.min(...pv),v1:Math.max(...pv)};}
  const at=(s,t)=>[best.u[0]*s+best.v[0]*t,best.u[1]*s+best.v[1]*t];
  return {...best,at};
}
export function buildSpadinaHouse(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),P=p=>toLandmark(l,p),ring=open(l.points).map(P),L=spadinaLayout(l);
  const datum=Math.max(...ring.map(p=>ground(...p)))+.3;
  B.add(M.plinth,prism(ring,Math.min(...ring.map(p=>ground(...p)))-.3,datum,{top:false}));
  B.add(M.wall,prism(ring,datum,datum+WALL,{top:false}));
  // Cornice band, then a hip roof over the outline's oriented rectangle (overhang 0.4 m, ridge 5.2 m up).
  B.add(M.trim,prism(ring,datum+WALL-.35,datum+WALL,{top:true}));
  const k=block(ring),o=.4,u0=k.u0-o,u1=k.u1+o,v0=k.v0-o,v1=k.v1+o,h=5.2,inset=Math.min((u1-u0),(v1-v0))/2*.9,y0=datum+WALL,y1=y0+h;
  const c=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([s,t])=>[...k.at(s,t)]),long=(u1-u0)>=(v1-v0);
  const r0=long?[[u0+inset,(v0+v1)/2],[u1-inset,(v0+v1)/2]]:[[(u0+u1)/2,v0+inset],[(u0+u1)/2,v1-inset]];
  const [ra,rb]=r0.map(([s,t])=>k.at(s,t)),Y=(p,y)=>[p[0],y,p[1]];
  const roof=long?[[c[0],c[1],rb,ra],[c[2],c[3],ra,rb],[c[1],c[2],rb],[c[3],c[0],ra]]:[[c[1],c[2],rb,ra],[c[3],c[0],ra,rb],[c[0],c[1],ra],[c[2],c[3],rb]];
  B.add(M.roof,faces(roof.map(f=>f.map((p,i)=>Y(p,p===ra||p===rb?y1:y0)))));
  B.add(M.roof,faces([[c[3],c[2],c[1],c[0]].map(p=>Y(p,y0))]));
  // Chimneys: two brick stacks on the ridge line (ESTIMATED).
  for(const p of [ra,rb]){const q=[p[0]*.8,p[1]*.8];B.add(M.brick,BOX,mtx(q[0],y1+.6,q[1],0,[.9,3.2,.6]));B.add(M.trim,BOX,mtx(q[0],y1+2.25,q[1],0,[1.1,.15,.8]));}
  if(detail==='near'){
    // Windows: tall sash windows with white surrounds and green shutters, one every 3.2 m on both storeys.
    for(const e of ringEdges(ring)){if(e.length<2.4)continue;const n=Math.max(1,Math.floor(e.length/3.2)),yaw=-Math.atan2(e.d[1],e.d[0]);
      for(let f=0;f<2;f++)for(let i=0;i<n;i++){const t=(i+.5)/n*e.length,x=e.a[0]+e.d[0]*t,z=e.a[1]+e.d[1]*t,y=datum+f*STOREY+1.9;
        const at=(off,along,yy,s,m)=>B.add(m,BOX,mtx(x+e.normal[0]*off+e.d[0]*along,yy,z+e.normal[1]*off+e.d[1]*along,yaw,s));
        at(.05,0,y,[1.25,2.3,.1],M.trim);at(.09,0,y,[1,2.05,.08],M.glass);at(.12,0,y,[1,.06,.05],M.trim);
        at(.08,-.85,y,[.45,2.05,.06],M.shutter);at(.08,.85,y,[.45,2.05,.06],M.shutter);
        if(f===0)at(.12,0,y+1.3,[1.4,.2,.14],M.trim);}}
    const fr=L.front,F=[P(fr.a),P(fr.b)],mid=[(F[0][0]+F[1][0])/2,(F[0][1]+F[1][1])/2],nf=fr.normal,yawF=-Math.atan2(fr.d[1],fr.d[0]);
    B.add(M.trim,BOX,mtx(mid[0]+nf[0]*.12,datum+1.6,mid[1]+nf[1]*.12,yawF,[2.2,3.3,.18]));
    B.add(M.door,BOX,mtx(mid[0]+nf[0]*.2,datum+1.3,mid[1]+nf[1]*.2,yawF,[1.5,2.6,.08]));
    B.add(M.lit,BOX,mtx(mid[0]+nf[0]*.22,datum+2.85,mid[1]+nf[1]*.22,yawF,[1.4,.35,.06]));
    // Front steps and a small portico.
    for(let s=0;s<3;s++)B.add(M.plinth,BOX,mtx(mid[0]+nf[0]*(.6+s*.35),datum-.15-s*.15,mid[1]+nf[1]*(.6+s*.35),yawF,[3,.3,.35]));
    B.add(M.trim,BOX,mtx(mid[0]+nf[0]*1,datum+3.3,mid[1]+nf[1]*1,yawF,[3.2,.25,2]));
    for(const s of [-1.4,1.4])B.add(M.trim,new THREE.CylinderGeometry(.12,.14,3.2,8),mtx(mid[0]+nf[0]*1.8+fr.d[0]*s,datum+1.6,mid[1]+nf[1]*1.8+fr.d[1]*s));
  }
  // The verandah along the garden front: a deck, posts every 2.5 m, a rail and a shallow roof.
  const V=verandahRing(l).map(P),gy=datum-.3;
  B.add(M.deck,prism(V,gy-.6,gy,{top:true}));
  const [va,vb]=[V[3],V[2]],vl=Math.hypot(vb[0]-va[0],vb[1]-va[1]),vn=Math.max(1,Math.round(vl/2.5));
  for(let i=0;i<=vn;i++){const p=[va[0]+(vb[0]-va[0])*i/vn,va[1]+(vb[1]-va[1])*i/vn];B.add(M.trim,new THREE.CylinderGeometry(.09,.1,3,8),mtx(p[0],gy+1.5,p[1]));}
  B.add(M.roof,prism(V.map(p=>p),gy+3,gy+3.2,{top:true,bottom:true}));
  if(detail==='near'){const yaw=-Math.atan2(vb[1]-va[1],vb[0]-va[0]);B.add(M.trim,BOX,mtx((va[0]+vb[0])/2,gy+.9,(va[1]+vb[1])/2,yaw,[vl,.08,.08]));
    B.add(M.trim,BOX,mtx((va[0]+vb[0])/2,gy+3.05,(va[1]+vb[1])/2,yaw,[vl+.2,.3,.12]));}
  // The grounds: the mapped hedge (and anything else in `extras`).
  if(detail==='near')addDressing(B,l,ground);
  const root=new THREE.Group();root.name=`landmark:spadina-house:${detail}`;
  for(const mesh of B.meshes('spadina-house'))root.add(mesh);
  root.userData={landmark:'spadina-house',osmId:l.osmId,detail,spec:'0085'};
  return root;
}
