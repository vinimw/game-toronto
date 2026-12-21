// Tower Hill Plaza (docs/specs/0088): the dressing of the lawn in front of the Tower Hill towers, from the owner's Street
// View capture: a low wall of rough stone blocks along St Clair Ave W, big rocks, shrubs, young trees in mulch beds,
// black heritage lamp posts, benches and a low fence along the back. Layout: src/tower-hill-plaza.js. The lawn, the trail and
// the steps are the sectors'. Everything is estimated; no photo is shipped.
import * as THREE from 'three';
import {Batch,mat} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {WALL_RUNS,BOULDERS,SHRUBS,SAPLINGS,MULCH,LAMPS,BENCHES,FENCE} from '../../src/tower-hill-plaza.js';

const M={
  block:mat('stone-block',0xa8a59b,{roughness:.95}),
  blockDark:mat('stone-block-dark',0x8d8a82,{roughness:.95}),
  rock:mat('boulder',0xb9b2a2,{roughness:.95}),
  shrub:mat('shrub',0x48733a,{roughness:1}),
  shrubLight:mat('shrub-light',0x6f9a47,{roughness:1}),
  crown:mat('sapling-crown',0x9ec25f,{roughness:1}),
  trunk:mat('sapling-trunk',0x5b4636,{roughness:1}),
  mulch:mat('mulch',0x4a3628,{roughness:1}),
  iron:mat('black-iron',0x1d1f21,{roughness:.5,metalness:.15}),
  lamp:mat('lighting:heritage-lamp',0xffe3b0,{roughness:.4,emissive:0xb08040}),
  wood:mat('bench-wood',0x7a5636,{roughness:.8}),
  mesh:mat('fence-rail',0x6d7377,{roughness:.6,metalness:.1}),
};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10),SPH=new THREE.SphereGeometry(1,8,6);
// A boulder: an icosphere with every vertex pushed in or out by a stable hash, so the rocks read rough and different.
const rockGeometry=seed=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,r=rnd(seed),k=new Map();
  for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3)).join();if(!k.has(key))k.set(key,.8+r()*.4);const f=k.get(key);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f);}
  g.computeVertexNormals();return g;};
const rnd=seed=>{let s=seed>>>0;return ()=>((s=Math.imul(s^s>>>15,2246822507)^Math.imul(s^s>>>13,3266489909),(s^=s>>>16)>>>0)/4294967296);};

export function buildTowerHillPlaza(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),rand=rnd(88),ROCKS=[rockGeometry(1),rockGeometry(2),rockGeometry(3)],P=([x,z])=>toLandmark(l,[x,z]);
  const T=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
  const put=(m,g,[x,z],dy,sx,sy,sz,yaw=0,tilt=0)=>B.add(m,g,T(x,ground(x,z)+dy,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(sx,sy,sz)));
  // The wall: rough blocks of uneven length and height, laid in a row.
  for(const run of WALL_RUNS)for(let i=1;i<run.length;i++){
    const a=run[i-1],b=run[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(let t=0;t<len;){const bl=Math.min(len-t,1.1+rand()*1.1),h=.38+rand()*.16,c=(t+bl/2)/len,x=a[0]+(b[0]-a[0])*c,z=a[1]+(b[1]-a[1])*c;
      put(rand()<.5?M.block:M.blockDark,BOX,P([x,z]),h/2-.05,bl-.04,h,.55+rand()*.08,yaw+(rand()-.5)*.04);t+=bl;}
  }
  // Boulders: squashed, turned and half buried.
  BOULDERS.forEach(([x,z,s],i)=>put(M.rock,ROCKS[i%3],P([x,z]),s*.22,s*.62,s*.46,s*.5,rand()*6.28));
  // Shrubs: a clump of three lobes.
  for(const [x,z,s] of SHRUBS)for(let k=0;k<3;k++){const o=[(rand()-.5)*s*.9,(rand()-.5)*s*.9];put(k?M.shrubLight:M.shrub,SPH,P([x+o[0],z+o[1]]),s*.4,s*.55,s*.45,s*.55);}
  // Young trees in mulch beds: a thin trunk and a few light crowns.
  for(const [x,z,a,b] of MULCH)put(M.mulch,CYL,P([x,z]),.03,a/2,.06,b/2,-.25);
  for(const [x,z] of SAPLINGS){const p=P([x,z]);put(M.trunk,CYL,p,1.2,.035,2.4,.035);for(let k=0;k<4;k++){const o=[(rand()-.5)*.9,(rand()-.5)*.9];put(M.crown,SPH,[p[0]+o[0],p[1]+o[1]],2.4+rand()*.8,.42,.32,.42);}}
  // Black heritage lamp posts: a fluted base, a slim pole and a pair of lanterns on scrolled arms.
  for(const [x,z] of LAMPS){const p=P([x,z]);
    put(M.iron,CYL,p,.35,.2,.7,.2);put(M.iron,CYL,p,2.2,.07,3.6,.07);put(M.iron,BOX,p,3.7,.9,.06,.06);
    for(const s of [-1,1]){put(M.iron,BOX,[p[0]+s*.42,p[1]],3.9,.3,.3,.3);put(M.lamp,BOX,[p[0]+s*.42,p[1]],3.9,.22,.26,.22);put(M.iron,BOX,[p[0]+s*.42,p[1]],4.1,.34,.05,.34);}}
  // Benches: a wooden seat and back on iron ends.
  for(const [x,z,yaw] of BENCHES){const p=P([x,z]),f=(dx,dz)=>[p[0]+Math.cos(-yaw)*dx-Math.sin(-yaw)*dz,p[1]+Math.sin(-yaw)*dx+Math.cos(-yaw)*dz];
    put(M.wood,BOX,p,.45,1.7,.06,.5,yaw);put(M.wood,BOX,f(0,-.22),.75,1.7,.4,.05,yaw);
    for(const s of [-1,1])put(M.iron,BOX,f(s*.78,0),.22,.06,.45,.45,yaw);}
  // The fence along the back: posts and two rails.
  for(let i=1;i<FENCE.length;i++){const a=FENCE[i-1],b=FENCE[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(let t=0;t<=len;t+=3)put(M.iron,BOX,P([a[0]+(b[0]-a[0])*t/len,a[1]+(b[1]-a[1])*t/len]),.7,.07,1.4,.07);
    for(const h of [.5,1.2])put(M.mesh,BOX,P([(a[0]+b[0])/2,(a[1]+b[1])/2]),h,len,.04,.04,yaw);}
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;
  for(const mesh of B.meshes(l.id))root.add(mesh);
  root.userData={landmark:l.id,detail,spec:'0088'};
  return root;
}
