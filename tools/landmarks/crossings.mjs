// SkyWalk and Rod Robbie (John Street) Bridge exteriors (docs/specs/0043, fase E).
// Frame: src/landmark-frame.js. Heights follow the runtime ground (HRDEM, src/toronto-ground.js),
// passed in as `ground(x, z)` in the landmark frame relative to the landmark's origin.
// SOURCES: OSM 32023075 (SkyWalk: enclosed footway, bridge, level 2) and 1385897212 (bridge area);
// Wikipedia: SkyWalk ~160 m enclosed walkway (1989); John Street pedestrian bridge cable-stayed.
// ESTIMATED: floor height, tube section and glazing rhythm, pier size (shared with the collision in
// src/landmark-crossings.js), the bridge's single pylon at mid-span and its stay count, rail height.
// The playable route does not use either deck (spec 0043: outdoor route through Lower Simcoe St).
import * as THREE from 'three';
import {Batch,mat,faces} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {SKYWALK,skywalkPiers,bridgeAxis} from '../../src/landmark-crossings.js';

const M={
  glass:mat('skywalk-glass',0x6f8f9c,{roughness:.1,metalness:.3,transparent:true,opacity:.55,side:THREE.DoubleSide}),
  frame:mat('skywalk-frame',0xd8d9d6,{roughness:.5,metalness:.4}),
  deck:mat('deck-concrete',0xa9a59c,{roughness:.9,side:THREE.DoubleSide}),
  // Revisão 7: a closed slab, single-sided: the double-sided deck plane self-shadowed in stripes.
  slab:mat('bridge-deck',0xa9a59c,{roughness:.9}),
  pier:mat('pier-concrete',0xb3aea4,{roughness:.9}),
  steel:mat('bridge-steel',0x4c5a63,{roughness:.5,metalness:.55}),
  cable:mat('stay-cable',0x2b2f33,{roughness:.4,metalness:.7}),
};
const at=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const rotY=a=>new THREE.Matrix4().makeRotationY(a);
const scale=(x,y,z)=>new THREE.Matrix4().makeScale(x,y,z);
// A box from p to q (y included) of section w × h, its top at the line.
function beam(B,material,p,q,w,h){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],L=Math.hypot(dx,dy,dz);if(L<.01)return;
  const g=new THREE.BoxGeometry(1,1,1);g.translate(.5,-.5,0);
  const m=new THREE.Matrix4().lookAt(new THREE.Vector3(0,0,0),new THREE.Vector3(dx,dy,dz),new THREE.Vector3(0,1,0));
  // lookAt points -z at the target: rotate the unit box (along +x) onto that direction.
  m.multiply(new THREE.Matrix4().makeRotationY(Math.PI/2));
  B.add(material,g,at(...p).multiply(m).multiply(scale(L,h,w)));
}

export function buildSkywalk(l,detail='near',{ground}){
  const B=new Batch(),pts=l.points.map(p=>toLandmark(l,p)),{floor,width,height}=SKYWALK;
  const base=Math.max(...pts.map(([x,z])=>ground(x,z)))+floor; // level floor over the whole run
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0]),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const m=at(mid[0],base,mid[1]).multiply(rotY(yaw));
    const slab=new THREE.BoxGeometry(L+.4,.9,width+.6);slab.translate(0,-.45,0);B.add(M.deck,slab,m);
    const roof=new THREE.BoxGeometry(L+.4,.5,width+.4);roof.translate(0,height+.25,0);B.add(M.frame,roof,m);
    for(const s of [-1,1]){
      const pane=new THREE.PlaneGeometry(L,height);pane.translate(0,height/2,s*width/2);B.add(M.glass,pane,m);
      for(let d=-L/2;d<=L/2+.01;d+=L/Math.max(1,Math.round(L/2.4))){const post=new THREE.BoxGeometry(.14,height,.14);post.translate(d,height/2,s*width/2);B.add(M.frame,post,m);}
    }
  }
  // Overhead OSM bridge buildings: the SkyWalk's own outline is the tube above; the PATH bridge
  // over Lower Simcoe St is a glazed box from its min level (levels of 4 m above the SkyWalk floor
  // base, ESTIMATED) to its top.
  for(const e of l.extras){
    const min=Number(e.tags?.['building:min_level']);if(!Number.isFinite(min))continue;
    const ring=e.points.slice(0,-1).map(p=>toLandmark(l,p)),levels=Number(e.tags['building:levels'])||min+1;
    const y0=Math.max(...ring.map(([x,z])=>ground(x,z)))+floor+(min-2)*4,y1=y0+(levels-min)*4;
    const quads=ring.map((p,i)=>{const q=ring[(i+1)%ring.length];return [[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]]];});
    B.add(M.glass,faces(quads));
    const cap=y=>{const shape=new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z)));const g=new THREE.ShapeGeometry(shape);g.deleteAttribute('uv');g.rotateX(-Math.PI/2);g.translate(0,y,0);return g;};
    B.add(M.deck,cap(y0));B.add(M.frame,cap(y1));
  }
  for(const p of skywalkPiers(l.points)){
    const [x,z]=toLandmark(l,[p.x,p.z]),g=ground(x,z),h=base-.9-g;
    const pier=new THREE.BoxGeometry(SKYWALK.pier[0],h,SKYWALK.pier[1]);pier.translate(0,h/2,0);B.add(M.pier,pier,at(x,g,z).multiply(rotY(p.yaw)));
  }
  const root=new THREE.Group();root.name=`landmark:skywalk:${detail}`;
  for(const mesh of B.meshes('skywalk'))root.add(mesh);
  root.userData={landmark:'skywalk',osmId:l.osmId,detail,spec:'0043',floor:base};
  return root;
}

export function buildRodRobbieBridge(l,detail='near',{ground}){
  const B=new Batch(),ax=bridgeAxis(l.points),s=toLandmark(l,ax.start),e=toLandmark(l,ax.end);
  const ys=ground(...s)+.25,ye=ground(...e)+.25,w=ax.width,u=[(e[0]-s[0])/ax.length,(e[1]-s[1])/ax.length],n=[-u[1],u[0]];
  const P=(t,off=0,dy=0)=>[s[0]+(e[0]-s[0])*t+n[0]*off,ys+(ye-ys)*t+dy,s[1]+(e[1]-s[1])*t+n[1]*off];
  // Deck: a shallow arch over the tracks (+0.6 m at mid-span), steel edge girders, railings.
  const N=24,arch=t=>.6*Math.sin(Math.PI*t);
  for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N;
    for(const side of [-1,1]){beam(B,M.steel,P(t0,side*w/2,arch(t0)),P(t1,side*w/2,arch(t1)),.35,1.1);
      beam(B,M.steel,P(t0,side*(w/2-.15),arch(t0)+1.1),P(t1,side*(w/2-.15),arch(t1)+1.1),.08,.08);
      const post=new THREE.BoxGeometry(.08,1.1,.08);post.translate(0,.55,0);B.add(M.steel,post,at(...P(t0,side*(w/2-.15),arch(t0))));}}
  for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N;beam(B,M.slab,P(t0,0,arch(t0)),P(t1,0,arch(t1)),w,.4);}
  // Piers at the two thirds (shared with the collision) and the mid-span pylon with fan stays.
  for(const t of [.38,.62]){const [x,y,z]=P(t,0,arch(t)),g=ground(x,z),h=y-.8-g;
    const pier=new THREE.BoxGeometry(1.8,h,w);pier.translate(0,h/2,0);B.add(M.pier,pier,at(x,g,z).multiply(rotY(Math.atan2(-u[1],u[0]))));}
  const top=P(.5,0,arch(.5)+18);
  for(const side of [-1,1])beam(B,M.steel,P(.5,side*(w/2+.4),arch(.5)-.6),top,.7,.7);
  if(detail==='near')for(const side of [-1,1])for(let k=1;k<=5;k++)for(const t of [.5-k*.085,.5+k*.085])
    beam(B,M.cable,[top[0],top[1]-.4,top[2]],P(t,side*(w/2-.1),arch(t)),.05,.05);
  const root=new THREE.Group();root.name=`landmark:rod-robbie-bridge:${detail}`;
  for(const mesh of B.meshes('rod-robbie-bridge'))root.add(mesh);
  root.userData={landmark:'rod-robbie-bridge',osmId:l.osmId,detail,spec:'0043'};
  return root;
}
