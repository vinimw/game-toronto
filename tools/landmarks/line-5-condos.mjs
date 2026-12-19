// Line 5 Condos, 117 and 127 Broadway Ave (docs/specs/0079). Frame: src/landmark-frame.js (outline 1475933552).
// SOURCES: OSM footprints 1475933552 (117 Broadway, north tower) and 1475933553 (127 Broadway, south tower);
// UrbanToronto (2019, 2024): two towers by IBI Group for Reserve Properties and Westdale (38/39 storeys),
// 113.99 m (north) and 106.07 m (south), glass and steel cladding, balconies that alternate on every floor
// (the "zipper"), guards mostly clear glass with sections of black perforated metal, curtain-wall ground floor
// framed in brick, composite-wood door surrounds, a granite drive court, a mid-century nod in the podium design.
// ESTIMATED: the brick colour, bay widths (3.6 m), balcony depth and rhythm, the door and canopy sizes, the roof
// plant. The towers are drawn on the full OSM footprints (the real podium/tower split is not in open data).
// No signage text, no interior, no people. Original geometry; nothing from Street View is used as texture.
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {towersOf,entranceLayout,GROUND_FLOOR,STOREY} from '../../src/line-5-condos.js';

const M={
  glass:mat('glass',0x56707c,{roughness:.1,metalness:.15,side:THREE.DoubleSide}),
  spandrel:mat('spandrel',0x2e3a42,{roughness:.25,metalness:.15}),
  slab:mat('slab',0xcfcdc6,{roughness:.8}),
  mullion:mat('dark-frame',0x1f2326,{roughness:.5,metalness:.15}),
  guardGlass:mat('guard-glass',0xa9c3cc,{roughness:.08,transparent:true,opacity:.45,side:THREE.DoubleSide}),
  guardMetal:mat('perforated-metal',0x24282b,{roughness:.6,metalness:.15}),
  brick:mat('brick',0x6a4a40,{roughness:.95}),
  wood:mat('composite-wood',0xa8734a,{roughness:.75}),
  lit:mat('lobby-glow',0xe0cf9f,{roughness:.6,emissive:0x5a4a2c}),
  granite:mat('granite',0x55585c,{roughness:.7}),
  roof:mat('roof',0x8d8b85,{roughness:.95}),
  plant:mat('roof-plant',0x6f7478,{roughness:.8}),
  core:mat('core',0x1f2528,{roughness:.9}),
  soil:mat('mulch',0x5a4636,{roughness:1}),
  bark:mat('bark',0x6b4a33,{roughness:1}),
  leaves:mat('leaves',0x6d8f48,{roughness:1}),
  seat:mat('planter',0xbfbab0,{roughness:.85}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
function ringEdges(r){
  const sign=area(r)>0?1:-1;
  return r.map((a,i)=>{const b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/L,(b[1]-a[1])/L];return {a,b,L,d,n:[d[1]*sign,-d[0]*sign]};}).filter(e=>e.L>.3);
}
function wallBox(B,material,e,t,w,y0,h,out,depth){
  const x=e.a[0]+e.d[0]*t+e.n[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.n[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}
// A vertical panel along the wall (two triangles, seen from both sides): the balcony guards.
const panel=(B,material,e,t,w,y0,h,out)=>{const p=[e.a[0]+e.d[0]*t+e.n[0]*out,e.a[1]+e.d[1]*t+e.n[1]*out],q=[p[0]+e.d[0]*w,p[1]+e.d[1]*w];
  B.add(material,faces([[[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y0+h,q[1]],[p[0],y0+h,p[1]]]]));};
const quad=(B,material,e,y0,y1)=>B.add(material,faces([[[e.a[0],y0,e.a[1]],[e.b[0],y0,e.b[1]],[e.b[0],y1,e.b[1]],[e.a[0],y1,e.a[1]]].reverse()]));
// A tower wall above the ground floor: glass with a spandrel band and a slab edge at every floor; a balcony
// guard on alternate bays, swapping bays on the next floor (the zipper); glass with some black perforated metal.
function tower(B,e,top,seed,near){
  quad(B,M.glass,e,GROUND_FLOOR,top);
  const bays=Math.max(2,Math.round(e.L/3.6)),bw=e.L/bays,floors=Math.floor((top-GROUND_FLOOR)/STOREY);
  for(let i=0;i<=bays;i++)wallBox(B,M.mullion,e,i*bw,.07,GROUND_FLOOR,top-GROUND_FLOOR,.07,.07);
  for(let f=0;f<floors;f++){
    const y=GROUND_FLOOR+f*STOREY;
    wallBox(B,M.spandrel,e,e.L/2,e.L,y,.9,.05,.08);
    wallBox(B,M.slab,e,e.L/2,e.L,y+.9,.16,.65,.7);
    if(!near)continue;
    for(let i=0;i<bays;i++){
      if((i+f)%2)continue; // alternate bays on alternate floors
      const metal=hash(seed*13+i*5+f*3)<.34,t=(i+.5)*bw;
      panel(B,metal?M.guardMetal:M.guardGlass,e,t-(bw-.2)/2,bw-.2,y+.9,1.05,.6);
    }
  }
}
function treeAt(B,[x,z],ground){const g=ground(x,z);
  B.add(M.bark,new THREE.CylinderGeometry(.09,.15,1.9,6),new THREE.Matrix4().makeTranslation(x,g+.95,z));
  B.add(M.leaves,new THREE.IcosahedronGeometry(1.5,1),new THREE.Matrix4().makeTranslation(x,g+3.1,z).multiply(new THREE.Matrix4().makeScale(1,.85,1)));}

export function buildLine5Condos(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near',towers=towersOf(l).map(t=>({...t,ring:t.ring.map(p=>toLandmark(l,p))}));
  B.add(M.core,prism(l.points.slice(0,-1).map(p=>toLandmark(l,p)),-3,0,{top:false})); // plinth under the low side
  for(const [k,t] of towers.entries()){
    if(!near){B.add(M.glass,prism(t.ring,0,t.height));continue;}
    const E=ringEdges(t.ring);
    for(const e of E){
      // Ground floor: curtain wall between brick piers (every ~4 m), a brick band above.
      quad(B,M.glass,e,0,GROUND_FLOOR);
      const piers=Math.max(2,Math.round(e.L/4.2));
      for(let i=0;i<=piers;i++)wallBox(B,M.brick,e,i*e.L/piers,.9,0,GROUND_FLOOR+1,.3,.45);
      wallBox(B,M.brick,e,e.L/2,e.L,GROUND_FLOOR,1,.3,.45);
      tower(B,e,t.height-1.2,k*7+1,near);
    }
    // An opaque core just behind the glass (no see-through at grazing angles), the roof and its plant.
    const inner=t.ring.map(p=>{const c=t.ring.reduce((m,q)=>[m[0]+q[0]/t.ring.length,m[1]+q[1]/t.ring.length],[0,0]);const d=Math.hypot(p[0]-c[0],p[1]-c[1])||1;return [p[0]+(c[0]-p[0])*.4/d,p[1]+(c[1]-p[1])*.4/d];});
    B.add(M.core,prism(inner,0,t.height-1.25,{top:false}));
    B.add(M.roof,prism(t.ring,t.height-1.25,t.height-1.1,{top:true}));
    wallBox(B,M.slab,E[0],E[0].L/2,E[0].L,t.height-1.25,1.25,.15,.2);
    const c=t.ring.reduce((m,q)=>[m[0]+q[0]/t.ring.length,m[1]+q[1]/t.ring.length],[0,0]);
    B.add(M.plant,BOX,new THREE.Matrix4().makeTranslation(c[0],t.height+1.2,c[1]).multiply(new THREE.Matrix4().makeScale(14,4.6,11)));
  }
  if(near){
    const E=entranceLayout(l),door=toLandmark(l,E.door),n=E.normal,along=E.along,yaw=-Math.atan2(along[1],along[0]);
    const put=(material,x,y,z,s)=>B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s)));
    // Door surround in composite wood, lit glazing, a dark canopy over the drive court.
    put(M.lit,door[0]+n[0]*.5,1.9,door[1]+n[1]*.5,[3.2,3.6,.06]);
    for(const s of [-1,1])put(M.wood,door[0]+n[0]*.55+along[0]*s*1.8,2,door[1]+n[1]*.55+along[1]*s*1.8,[.5,4,.4]);
    put(M.wood,door[0]+n[0]*.55,4.1,door[1]+n[1]*.55,[4.2,.5,.4]);
    put(M.mullion,door[0]+n[0]*2.2,4.6,door[1]+n[1]*2.2,[6.5,.22,3.6]);
    // Granite drive court: 1 m cells draped on the ground over the strip in front of the lobby.
    const court=E.court.map(p=>toLandmark(l,p)),xs=court.map(p=>p[0]),zs=court.map(p=>p[1]),cells=[];
    for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x++)for(let z=Math.floor(Math.min(...zs));z<Math.max(...zs);z++)
      if(inPoly([x+.5,z+.5],court))cells.push([[x,z],[x+1,z],[x+1,z+1],[x,z+1]].map(([px,pz])=>[px,ground(px,pz)+.03,pz]).reverse());
    B.add(M.granite,faces(cells));
    // A planter with a young tree on each side of the entrance.
    for(const s of [-1,1]){const c=[door[0]+n[0]*2.4+along[0]*s*7,door[1]+n[1]*2.4+along[1]*s*7],g=ground(...c);
      put(M.seat,c[0],g+.25,c[1],[3.2,.5,1.4]);put(M.soil,c[0],g+.52,c[1],[3,.04,1.2]);treeAt(B,c,ground);}
  }
  const root=new THREE.Group();root.name=`landmark:line-5-condos:${detail}`;
  for(const mesh of B.meshes('line-5-condos'))root.add(mesh);
  root.userData={landmark:'line-5-condos',osmId:l.osmId,detail,spec:'0079'};
  return root;
}
