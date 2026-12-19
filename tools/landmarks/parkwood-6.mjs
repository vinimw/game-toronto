// 6 Parkwood Ave and the fronts of its street (docs/specs/0081). Frame: src/landmark-frame.js (outline 106100836).
// FACADE (observed by the owner in a reference photo, described here in our own words; no image is used or copied):
// a modern condominium of grey metal-panel cladding with floor-to-ceiling glazing in pale frames, vertical columns of
// warm copper/wood-tone panels between window bays, a dark brick plinth, a glazed ground floor between tan piers, and
// recessed balconies with glass guards on the upper floors.
// SOURCES: OSM outline 106100836 (apartments, 9 levels) and its building:part ways (stepped massing, 9/8/7/6/5/4/3/1 levels);
// the neighbouring houses of Parkwood Ave (refs) for porches, hedges and lawns; the sectors' walks and roads to keep
// every addition clear of the public way. ESTIMATED: the storey height (3 m), bay width (3.2 m), brick colour, window
// size, the door and canopy sizes and the planting. No owner reference of the entrance facade was received, so the
// door is an interpretation. No signage, no unit information, no interior, no people. Original geometry; nothing
// from Google Maps or Street View is used.
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {massing,heightAt,entranceLayout,STOREY,BAY} from '../../src/parkwood.js';
import {edges} from '../../src/the-parker.js';

const M={
  panel:mat('metal-panel',0x8d959a,{roughness:.55,metalness:.15}),
  brick:mat('dark-brick',0x4a4244,{roughness:.95}),
  copper:mat('copper-panel',0xc4895a,{roughness:.5,metalness:.15}),
  recess:mat('balcony-recess',0x4a545a,{roughness:.9}),
  guard:mat('guard-glass',0xa9c3cc,{roughness:.08,transparent:true,opacity:.45,side:THREE.DoubleSide}),
  trim:mat('stone-trim',0x6c757b,{roughness:.7}),
  glass:mat('window-glass',0xa8c2cc,{roughness:.1,metalness:.15,side:THREE.DoubleSide}),
  frame:mat('window-frame',0xcfd3d4,{roughness:.6}),
  door:mat('door',0x2f3a40,{roughness:.5}),
  lit:mat('lobby-glow',0xe0cf9f,{roughness:.6,emissive:0x5a4a2c}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
  plant:mat('roof-plant',0x8a8d90,{roughness:.8}),
  steps:mat('concrete',0xb4b1aa,{roughness:.9}),
  lawn:mat('pavers',0x6f9a4e,{roughness:1}), // named like ground materials: drawn over the land cover
  hedge:mat('hedge',0x3f6a35,{roughness:1}),
  soil:mat('mulch',0x5a4636,{roughness:1}),
  bark:mat('bark',0x6b4a33,{roughness:1}),
  leaves:mat('leaves',0x6d8f48,{roughness:1}),
  lamp:mat('lamp-post',0x23282b,{roughness:.6,metalness:.15}),
  bulb:mat('lamp-glow',0xf0e2b0,{roughness:.6,emissive:0x6a5a30}),
  wood:mat('bench-wood',0x8a5a35,{roughness:.85}),
  porch:mat('porch',0xe8e2d4,{roughness:.8}),
  tile:mat('porch-roof',0x4a4440,{roughness:.9}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const mtx=(x,y,z,yaw=0,s=[1,1,1])=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s));
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const segDist=([x,z],a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
const lineDist=(p,pts)=>Math.min(...pts.slice(1).map((q,i)=>segDist(p,pts[i],q)));
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const polyDist=(p,ring)=>inPoly(p,ring)?0:Math.min(...ring.map((a,i)=>segDist(p,a,ring[(i+1)%ring.length])));
const yawOf=d=>-Math.atan2(d[1],d[0]);

// What is already there: the sector's walks, roads and buildings (world metres), so additions stay clear of them.
async function surroundings(l){
  const sector=JSON.parse(await readFile('public/data/toronto-context/toronto_22_-19.json','utf8'));
  return {walks:[...sector.walks,...sector.roads.map(r=>({points:r.points,half:4.2}))].filter(w=>w.points),buildings:[...sector.buildings.map(b=>b.points),l.points,...(l.refs??[]).map(r=>r.points)]};
}
const clear=(env,p,m=1.1)=>!env.walks.some(w=>lineDist(p,w.points)<(w.half??1.3)+m)&&!env.buildings.some(b=>polyDist(p,b.slice(0,-1))<m);

function treeAt(B,[x,z],ground,s=1){const g=ground(x,z);
  B.add(M.bark,new THREE.CylinderGeometry(.1*s,.17*s,2*s,6),mtx(x,g+s,z));
  B.add(M.leaves,new THREE.IcosahedronGeometry(1.7*s,1),mtx(x,g+3.3*s,z,0,[1,.85,1]));}
function lampAt(B,[x,z],ground){const g=ground(x,z);
  B.add(M.lamp,new THREE.CylinderGeometry(.06,.09,4.2,6),mtx(x,g+2.1,z));B.add(M.bulb,BOX,mtx(x,g+4.3,z,0,[.35,.2,.35]));}
function benchAt(B,[x,z],yaw,ground){const g=ground(x,z);
  B.add(M.wood,BOX,mtx(x,g+.48,z,yaw,[1.6,.07,.5]));B.add(M.wood,BOX,mtx(x,g+.8,z+0,yaw,[1.6,.45,.06]).multiply(new THREE.Matrix4().makeTranslation(0,0,-.2)));
  for(const s of [-.7,.7])B.add(M.lamp,BOX,mtx(x,g+.24,z,yaw,[.06,.48,.4]).multiply(new THREE.Matrix4().makeTranslation(s/.06*.06,0,0)));}

export async function buildParkwood6(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near';
  const L=p=>toLandmark(l,p),parts=massing(l).map(m=>({...m,ring:m.ring.map(L)}));
  // Massing: every part as a block (a hair apart so shared walls do not flicker), a flat roof with a parapet.
  parts.forEach((m,i)=>{
    const c=m.ring.reduce((a,q)=>[a[0]+q[0]/m.ring.length,a[1]+q[1]/m.ring.length],[0,0]),k=1-i*.0004;
    const ring=m.ring.map(q=>[c[0]+(q[0]-c[0])*k,c[1]+(q[1]-c[1])*k]);
    B.add(M.panel,prism(ring,-3,m.height,{top:false}));
    B.add(M.roof,prism(ring,m.height,m.height+.12,{top:true}));
  });
  const top=Math.max(...parts.map(p=>p.height));
  const core=parts.find(p=>p.height===top);
  if(!near)return finish(B,l,detail);
  // Facade on every outline edge: a stone course, a window in every bay of every floor, a cornice and a parapet.
  const E=edges(l.points.slice(0,-1)).filter(e=>e.length>=1.5),env=await surroundings(l);
  for(const e of E){
    const a=L(e.a),d=e.d,n=e.normal,yaw=yawOf(d),bays=Math.max(1,Math.round(e.length/BAY)),bw=e.length/bays;
    for(let i=0;i<bays;i++){
      const t=(i+.5)*bw,w=[e.a[0]+d[0]*t,e.a[1]+d[1]*t],h=heightAt(l,[w[0]-n[0]*.4,w[1]-n[1]*.4]);
      if(h<=0)continue;
      const c=L(w);
      const put=(material,o,y,size,k=0)=>B.add(material,BOX,mtx(c[0]+n[0]*o+d[0]*k,y,c[1]+n[1]*o+d[1]*k,yaw,size));
      put(M.brick,.1,.55,[bw,1.1,.2]); // dark brick plinth
      const floors=Math.round(h/STOREY),door=e.normal[0]>.6&&Math.abs(t-e.length*.45)<2.4;
      // A copper column between every third bay, full height; the ground floor stands on tan piers.
      if(i%3===0)put(M.copper,.09,h/2,[1,h,.18],-bw/2);
      for(let f=0;f<floors;f++){
        if(f===0&&door)continue;
        const y0=f*STOREY;
        if(f===0){ // ground floor: glazing between the piers
          put(M.frame,.06,y0+1.6,[bw-1,2.6,.1]);put(M.glass,.11,y0+1.6,[bw-1.2,2.4,.04]);continue;}
        // recessed balcony on some upper bays (never on the lowest two floors): dark recess and a glass guard
        if(f>=3&&hash(i*7+f*3+Math.round(e.length))<.22){
          put(M.recess,.04,y0+1.5,[bw-.8,2.5,.1]);put(M.guard,.2,y0+.95,[bw-.9,1.0,.04]);put(M.trim,.15,y0+.5,[bw-.7,.12,.3]);continue;}
        // floor-to-ceiling window in a pale frame over a grey spandrel
        put(M.frame,.06,y0+1.75,[bw-1.15,2.3,.1]);put(M.glass,.11,y0+1.8,[bw-1.4,2.1,.04]);
        put(M.trim,.1,y0+.45,[bw-.1,.12,.2]);
      }
      B.add(M.trim,BOX,mtx(c[0]+n[0]*.1,h-.3,c[1]+n[1]*.1,yaw,[bw,.3,.3]));   // cornice
      B.add(M.panel,BOX,mtx(c[0]+n[0]*.02,h+.4,c[1]+n[1]*.02,yaw,[bw,.8,.25]));   // parapet
    }
  }
  // Rooftop: a stair/lift housing and a plant box on the 9-storey core.
  if(core){const c=core.ring.reduce((a,q)=>[a[0]+q[0]/core.ring.length,a[1]+q[1]/core.ring.length],[0,0]);
    B.add(M.plant,BOX,mtx(c[0],top+1.5,c[1],0,[5,3,4]));B.add(M.roof,BOX,mtx(c[0]+8,top+.5,c[1]+3,0,[2,1,2]));}
  // The front entrance on Parkwood Ave: a recessed glazed door in a stone surround, a flat canopy, three steps and
  // two planters. A step stays within 1.2 m of the wall: the public sidewalk is close.
  const En=entranceLayout(l),door=L(En.door),n=En.normal,al=En.along,yaw=yawOf(al);
  const put=(material,o,y,s,k=0)=>B.add(material,BOX,mtx(door[0]+n[0]*o+al[0]*k,y,door[1]+n[1]*o+al[1]*k,yaw,s));
  put(M.glass,.1,1.4,[2.4,2.6,.08]);put(M.lit,.12,1.3,[2.2,2.4,.05]);put(M.door,.14,1.4,[.06,2.6,.1],0);
  for(const s of [-1.45,1.45])put(M.copper,.15,1.9,[.5,3.8,.3],s);
  put(M.trim,.15,3.7,[3.4,.4,.3]);put(M.trim,.7,3.95,[3.8,.14,1.4]);
  for(let s=0;s<3;s++)put(M.steps,.55+s*.4,.1+(2-s)*.12,[3.2,.12*(3-s)+.1,.4]);
  for(const s of [-2.4,2.4]){put(M.porch,.8,.35,[.9,.7,.9],s);put(M.soil,.8,.72,[.8,.04,.8],s);}
  // The building's lawns and beds where the ground is free (away from the sidewalk and neighbours): trees, hedges, lamps.
  const lawn=[];
  for(const e of E){
    if(e.length<4)continue;
    for(let t=1.5;t<e.length-1.5;t+=2.2){
      const p=[e.a[0]+e.d[0]*t+e.normal[0]*1.1,e.a[1]+e.d[1]*t+e.normal[1]*1.1];
      if(!clear(env,p,.5))continue;
      const q=L(p);B.add(M.hedge,BOX,mtx(q[0],ground(q[0],q[1])+.4,q[1],yawOf(e.d),[2.1,.8,.7]));
    }
    const deep=[e.a[0]+e.d[0]*e.length*.5+e.normal[0]*4.5,e.a[1]+e.d[1]*e.length*.5+e.normal[1]*4.5];
    if(clear(env,deep,2.2)&&e.length>10){const q=L(deep);treeAt(B,q,ground,1+hash(e.length)*.3);}
  }
  const lampSpot=[En.door[0]+n[0]*3.6+al[0]*7,En.door[1]+n[1]*3.6+al[1]*7];
  if(clear(env,lampSpot,.6))lampAt(B,L(lampSpot),ground);
  const bench=[En.door[0]+n[0]*1.4+al[0]*-5.5,En.door[1]+n[1]*1.4+al[1]*-5.5];
  if(clear(env,bench,.5))benchAt(B,L(bench),yaw,ground);
  // Neighbouring fronts (refs): a porch with steps, a hedge and a front lawn on each house's street side.
  const streets=env.walks.filter(w=>w.points);
  (l.refs??[]).forEach((r,k)=>{
    const ring=r.points.slice(0,-1),es=edges(ring).filter(e=>e.length>=5);if(!es.length)return;
    // The edge that faces the nearest walk.
    const facing=es.map(e=>({e,dist:Math.min(...streets.map(w=>lineDist(e.mid,w.points)))})).sort((u,v)=>u.dist-v.dist)[0];
    if(!facing)return;
    const {e}=facing,yawE=yawOf(e.d),mid=[e.a[0]+e.d[0]*e.length*.35,e.a[1]+e.d[1]*e.length*.35],o=L(mid);
    const at=(dist,along=0)=>[o[0]+e.normal[0]*dist+e.d[0]*along,o[1]+e.normal[1]*dist+e.d[1]*along];
    const front=[mid[0]+e.normal[0]*1.4,mid[1]+e.normal[1]*1.4];
    if(!clear(env,front,.4))return;
    const g=(p)=>ground(p[0],p[1]);
    // Porch: a deck, two posts, a roof; steps toward the street.
    for(const [dist,along,w,h,dd] of [[.9,0,2.6,.35,1.8]]){const p=at(dist,along);B.add(M.porch,BOX,mtx(p[0],g(p)+h/2,p[1],yawE,[w,h,dd]));}
    for(const s of [-1.15,1.15]){const p=at(1.5,s);B.add(M.porch,BOX,mtx(p[0],g(p)+1.3,p[1],yawE,[.14,2.1,.14]));}
    {const p=at(.9,0);B.add(M.tile,BOX,mtx(p[0],g(p)+2.4,p[1],yawE,[2.9,.18,2.1]));}
    {const p=at(2.0,0);B.add(M.steps,BOX,mtx(p[0],g(p)+.1,p[1],yawE,[1.6,.2,.5]));}
    // A hedge on each side of the walk to the porch, where free.
    for(const s of [-1,1])for(let a=2.2;a<=6.5;a+=2.1){const hp=[mid[0]+e.normal[0]*1.7+e.d[0]*s*a,mid[1]+e.normal[1]*1.7+e.d[1]*s*a];
      if(clear(env,hp,.4)){const q=L(hp);B.add(M.hedge,BOX,mtx(q[0],ground(q[0],q[1])+.35,q[1],yawE,[2,.7,.6]));}}
  });
  return finish(B,l,detail);
}
function finish(B,l,detail){
  const root=new THREE.Group();root.name=`landmark:parkwood-6:${detail}`;
  for(const mesh of B.meshes('parkwood-6'))root.add(mesh);
  root.userData={landmark:'parkwood-6',osmId:l.osmId,detail,spec:'0081'};
  return root;
}
