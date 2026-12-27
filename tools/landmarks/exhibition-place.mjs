// Exhibition Place and the airport's mainland terminal (docs/specs/0133): BMO Field, Coca-Cola Coliseum, the Princes' Gates and the
// terminal at 2 Eireann Quay. SOURCES: the OSM outlines (way 663457707, 227711310, 22952678, 160135295). ESTIMATED: every height, the
// proportions of the stands, the arch and the canopy, and the colours; no photo is traced or shipped.
import * as THREE from 'three';
import {Batch,mat,prism,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {DROP_OFF,orientedBox,COLISEUM_DOOR} from '../../src/exhibition-place.js';

const M={
  concrete:mat('ep-concrete',0xbdb9b0,{roughness:.9,side:THREE.DoubleSide}),dark:mat('ep-dark-concrete',0x8d8a84,{roughness:.9}),
  seat:mat('ep-seats',0xb02a30,{roughness:.8,side:THREE.DoubleSide}),seatWhite:mat('ep-seat-band',0xe9e6df,{roughness:.8,side:THREE.DoubleSide}),
  grass:mat('ep-pitch',0x4c8a3a,{roughness:1}),line:mat('ep-pitch-lines',0xf2f2ee,{roughness:.9}),
  roof:mat('ep-roof',0xe3e6e8,{roughness:.7,side:THREE.DoubleSide}),steel:mat('ep-steel',0x7d868d,{roughness:.55,side:THREE.DoubleSide}),
  brick:mat('ep-brick',0x8a5440,{roughness:.93,side:THREE.DoubleSide}),cladding:mat('ep-cladding',0xa7b0b8,{roughness:.8,side:THREE.DoubleSide}),red:mat('ep-red',0xc4161c,{roughness:.6}),white:mat('ep-letters',0xf5f5f0,{roughness:.6}),
  stone:mat('ep-stone',0xdcccb0,{roughness:.85}),stoneDark:mat('ep-stone-shade',0xbfae90,{roughness:.9}),bronze:mat('ep-bronze',0x7a6a3a,{roughness:.5}),
  glass:mat('ep-glass',0x8fb4c4,{roughness:.05,transparent:true,opacity:.42,depthWrite:false}),pane:mat('ep-pane',0x2a3944,{roughness:.2}),
  navy:mat('ep-navy',0x14304f,{roughness:.6}),white2:mat('ep-terminal',0xd5d9dc,{roughness:.8,side:THREE.DoubleSide}),light:mat('lighting:ep-lamp',0xffe3b0,{roughness:.4,emissive:0xb08040}),
};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,14);
const signed=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1];},0);
// Open ring, wound like the other landmarks (positive signed area) so the walls face outwards whatever way OSM drew the way.
const open=r=>{const o=r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;return signed(o)<0?[...o].reverse():o;};
const centroid=r=>[r.reduce((s,p)=>s+p[0],0)/r.length,r.reduce((s,p)=>s+p[1],0)/r.length];
const scaled=(r,k,c=centroid(r))=>r.map(([x,z])=>[c[0]+(x-c[0])*k,c[1]+(z-c[1])*k]);
const obb=orientedBox;
// A matrix in the oriented box: u along the long side, v across it, y up.
const frameAt=(o,u,y,v)=>new THREE.Matrix4().makeBasis(new THREE.Vector3(o.U[0],0,o.U[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(-o.U[1],0,o.U[0]))
  .setPosition(o.c[0]+u*o.U[0]+v*o.V[0],y,o.c[1]+u*o.U[1]+v*o.V[1]);
const put=(B,m,g,o,u,y,v,sx,sy,sz)=>B.add(m,g,frameAt(o,u,y,v).multiply(new THREE.Matrix4().makeScale(sx,sy,sz)));
// A flat ring with a hole (a roof slab or a cap).
function slab(outer,inner,y,thickness){
  const shape=new THREE.Shape(outer.map(([x,z])=>new THREE.Vector2(x,-z)));
  if(inner)shape.holes.push(new THREE.Path(inner.map(([x,z])=>new THREE.Vector2(x,-z))));
  const g=new THREE.ShapeGeometry(shape);g.deleteAttribute('uv');g.rotateX(-Math.PI/2);
  const top=g.clone();top.translate(0,y+thickness,0);g.translate(0,y,0);
  return [top,g];
}
function lofted(slices){ // flat-shaded bowl through rings of equal vertex count
  const n=slices[0].ring.length,pos=[];
  for(let s=0;s<slices.length-1;s++)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=[...slices[s].ring[i],slices[s].y],b=[...slices[s].ring[j],slices[s].y],c=[...slices[s+1].ring[j],slices[s+1].y],d=[...slices[s+1].ring[i],slices[s+1].y];
    const P=p=>[p[0],p[2],p[1]];pos.push(...P(a),...P(c),...P(b),...P(a),...P(d),...P(c));
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;
}
const finish=(B,l,detail)=>{const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;for(const m of B.meshes(l.id))root.add(m);root.userData={landmark:l.id,detail,spec:'0133'};return root;};
const lowest=(ring,ground)=>Math.min(...ring.map(p=>ground(...p)))-1.2;
const letters=(B,m,text,matrix,{height,stroke=.14,depth=.12}={})=>{for(const {geometry,matrix:g} of textBoxes(text,{height,stroke,depth}))B.add(m,geometry,matrix.clone().multiply(g));};

// A dark band of windows (or doors) along every wall of at least `min` m, and the frame for letters on a wall: [matrix at the wall's middle, length].
function wallFrames(ring,min){
  const cen=centroid(ring),out=[];
  ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<min)return;
    let n=[(b[1]-a[1])/len,-(b[0]-a[0])/len];const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if((m[0]-cen[0])*n[0]+(m[1]-cen[1])*n[1]<0)n=[-n[0],-n[1]];
    const d=[n[1],-n[0]];out.push({len,m,n,basis:new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0],0,d[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]))});});
  return out;
}
const wallAt=(f,y,out)=>f.basis.clone().setPosition(f.m[0]+f.n[0]*out,y,f.m[1]+f.n[1]*out);
function windowBands(B,ring,Y0,{min,y,h,mullions=true,skip=null}){
  for(const f of wallFrames(ring,min)){
    if(skip&&Math.hypot(f.m[0]-skip[0],f.m[1]-skip[1])<1)continue;
    B.add(M.pane,BOX,wallAt(f,Y0+y,.08).multiply(new THREE.Matrix4().makeScale(f.len-3,h,.14)));
    if(mullions)for(let t=-f.len/2+5;t<f.len/2-4;t+=10)B.add(M.dark,BOX,wallAt(f,Y0+y,.14).multiply(new THREE.Matrix4().makeTranslation(t,0,0)).multiply(new THREE.Matrix4().makeScale(.35,h+.2,.12)));
  }
}

// The walls of a hall as one quad per edge, with the opening of a door in the edge `door.a`-`door.b`: two stubs, and a lintel over the gap.
function hallWalls(B,ring,y0,y1,door){
  const quads=[],q=(a,b,ya,yb)=>quads.push([[a[0],ya,a[1]],[b[0],ya,b[1]],[b[0],yb,b[1]],[a[0],yb,a[1]]]);
  const same=(p,r)=>Math.hypot(p[0]-r[0],p[1]-r[1])<.6;
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(!((same(a,door.a)&&same(b,door.b))||(same(a,door.b)&&same(b,door.a)))){q(a,b,y0,y1);return;}
    const d=[(b[0]-a[0])/len,(b[1]-a[1])/len],w=door.width/2,m=len/2,at=t=>[a[0]+d[0]*t,a[1]+d[1]*t];
    q(a,at(m-w),y0,y1);q(at(m+w),b,y0,y1);q(at(m-w),at(m+w),door.top,y1);
  });
  B.add(M.cladding,faces(quads));
}
// What frames the door on the outside: two dark jambs, a red canopy over the opening and the Gaming Garage board on the wall above it.
function doorFront(B,ring,mid,y){
  const cen=centroid(ring);let n=null;
  ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length];if(Math.hypot((a[0]+b[0])/2-mid[0],(a[1]+b[1])/2-mid[1])<.7){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);n=[(b[1]-a[1])/len,-(b[0]-a[0])/len];}});
  if(!n)return;
  if((mid[0]-cen[0])*n[0]+(mid[1]-cen[1])*n[1]<0)n=[-n[0],-n[1]];
  const d=[n[1],-n[0]],basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0],0,d[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
  const at=(t,h,out)=>basis.clone().setPosition(mid[0]+d[0]*t+n[0]*out,y+h,mid[1]+d[1]*t+n[1]*out);
  const sc=(m,x,yy,z)=>m.multiply(new THREE.Matrix4().makeScale(x,yy,z));
  for(const s of [-1,1])B.add(M.dark,BOX,sc(at(s*5.4,2.4,.3),.9,4.8,.9));
  B.add(M.red,BOX,sc(at(0,4.75,1.6),13,.5,3.4));B.add(M.white,BOX,sc(at(0,5.1,1.6),13.4,.14,3.8));
  B.add(M.red,BOX,sc(at(0,6.3,.2),19,1.5,.3));
  letters(B,M.white,'CNE GAMING GARAGE',at(0,5.95,.4),{height:.7,stroke:.16});
  for(let t=-6;t<=6;t+=1.5)B.add(M.light,BOX,sc(at(t,4.35,3.3),.3,.3,.3));
}
// Seating slopes face up and into the bowl: flip any triangle that points down.
function faceUp(g){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i+=3){
    const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);
    if(b.clone().sub(a).cross(c.clone().sub(a)).y<0){p.setXYZ(i+1,c.x,c.y,c.z);p.setXYZ(i+2,b.x,b.y,b.z);}
  }
  g.computeVertexNormals();return g;
}
// BMO Field: a concourse wall, a red bowl of seating on a white band, the pitch and a white roof over each long stand. The two long stands
// run along the mapped outline's longer sides (about 71° from east); the outline's own box is a little wider across them.
export function buildBmoField(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=open(l.points.map(p=>toLandmark(l,p))),box=obb(ring),low=lowest(ring,ground),c=centroid(ring);
  const field=toLandmark(l,[3734,2119]); // between the outline's centre and the mapped pitch (way 22952579)
  const o={...box,c:field,U:box.V,V:[-box.U[0],-box.U[1]]}; // u along the pitch (north-south on the map: the outline's shorter axis), v across it
  const Y0=Math.max(...ring.map(p=>ground(...p)));
  B.add(M.concrete,prism(ring,low,Y0+9,{top:false,bottom:true}));
  B.add(M.seat,faceUp(lofted([{y:Y0+9,ring:scaled(ring,.985,c)},{y:Y0+3,ring:scaled(ring,.63,c)}])));
  B.add(M.dark,faceUp(lofted([{y:Y0+3,ring:scaled(ring,.63,c)},{y:Y0+1,ring:scaled(ring,.58,c)}])));
  put(B,M.grass,BOX,o,0,Y0+1.1,0,92,.2,60);
  if(detail==='near'){
    for(const [u,v,w,h] of [[0,0,.25,60],[0,0,92,.25],[0,30,92,.25],[0,-30,92,.25],[46,0,.25,60],[-46,0,.25,60],[38,0,.25,36],[-38,0,.25,36]])put(B,M.line,BOX,o,u,Y0+1.25,v,w,.04,h);
    for(const [u,v] of [[-62,-52],[62,-52],[-62,52],[62,52]]){put(B,M.steel,CYL,o,u,Y0+16,v,.5,30,.5);put(B,M.light,BOX,o,u,Y0+31.4,v,3.4,1.4,.5);}
  }
  if(detail==='near')windowBands(B,ring,Y0,{min:10,y:3.4,h:2.4});
  if(detail==='near')for(const f of wallFrames(ring,40).slice(0,4))letters(B,M.white,'BMO FIELD',wallAt(f,Y0+5.2,.25),{height:1.3,stroke:.2,depth:.12});
  // the two long stands carry the roof
  for(const s of [-1,1]){
    put(B,M.roof,BOX,o,0,Y0+21,s*60,150,.7,34);put(B,M.steel,BOX,o,0,Y0+20.5,s*60,150,.3,34.6);
    for(const u of [-70,-35,0,35,70])put(B,M.steel,CYL,o,u,Y0+10.5,s*76,.45,21,.45);
  }
  return finish(B,l,detail);
}

// Coca-Cola Coliseum: a brick hall under a long barrel roof, with a red sign band on both long sides.
export function buildColiseum(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=open(l.points.map(p=>toLandmark(l,p))),o=obb(ring),low=lowest(ring,ground),Y0=Math.max(...ring.map(p=>ground(...p)));
  // The Enercare Centre (way 227711309) is mapped around the arena: it goes with this model, so the two do not overlap as separate buildings.
  for(const e of l.extras??[]){
    const er=open(e.points.map(p=>toLandmark(l,p))),eh=Math.max(...er.map(p=>ground(...p)));
    const bottom=Math.min(...er.map(p=>ground(...p)))-1.2,top=eh+9,da=toLandmark(l,COLISEUM_DOOR.a),db=toLandmark(l,COLISEUM_DOOR.b),doorMid=[(da[0]+db[0])/2,(da[1]+db[1])/2];
    hallWalls(B,er,bottom,top,{a:da,b:db,width:COLISEUM_DOOR.width,top:ground(...doorMid)+COLISEUM_DOOR.height});
    B.add(M.cladding,slab(er,null,top,0)[0]);
    if(detail==='near')doorFront(B,er,doorMid,ground(...doorMid));
    if(detail==='near')windowBands(B,er,eh,{min:20,y:3,h:2.2,mullions:false,skip:doorMid});
    if(detail==='near')for(const [i,f] of wallFrames(er,50).slice(0,3).entries()){
      if(i===0)letters(B,M.white,'ENERCARE CENTRE',wallAt(f,eh+7.1,.25),{height:1.3,stroke:.2,depth:.1});
      B.add(M.pane,BOX,wallAt(f,eh+2,.2).multiply(new THREE.Matrix4().makeScale(16,7,.3)));B.add(M.concrete,BOX,wallAt(f,eh+4.9,2.2).multiply(new THREE.Matrix4().makeScale(18,.4,4.4)));
    }
  }
  const half=new THREE.CylinderGeometry(1,1,1,20,1,false,0,Math.PI);half.rotateZ(Math.PI/2);half.deleteAttribute('uv');
  put(B,M.steel,half,o,0,Y0+9,0,o.hu-1.5,7.5,o.hv-1.5);
  for(const s of [-1,1]){
    put(B,M.red,BOX,o,0,Y0+7.4,s*(o.hv+.15),56,2,.3);
    if(detail==='near')letters(B,M.white,'COCA-COLA COLISEUM',frameAt(o,0,Y0+6.7,s*(o.hv+.3)).multiply(new THREE.Matrix4().makeRotationY(s>0?0:Math.PI)),{height:1.15,stroke:.15});
    put(B,M.glass,BOX,o,o.hu*.4,Y0+3,s*(o.hv+.05),22,4,.2);put(B,M.concrete,BOX,o,o.hu*.4,Y0+5.4,s*(o.hv+2.4),24,.4,5);
    for(const k of [-1,1])put(B,M.dark,BOX,o,o.hu*.4+k*11,Y0+2.7,s*(o.hv+4.6),.5,5.4,.5);
  }
  return finish(B,l,detail);
}

// The Princes' Gates (1927): a central arch between two colonnades and two end pavilions, in pale stone, with a figure on the arch.
export function buildPrincesGates(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=open(l.points.map(p=>toLandmark(l,p))),o=obb(ring),Y0=Math.max(...ring.map(p=>ground(...p))),low=lowest(ring,ground);
  const half=o.hu;
  const block=(u,w,h,d,m=M.stone)=>put(B,m,BOX,o,u,(low+Y0+h)/2,0,w,Y0+h-low,d);
  // the central arch: two piers, a lintel, an attic and the figure
  for(const s of [-1,1])block(s*7.2,6,13,5);
  put(B,M.stone,BOX,o,0,Y0+12,0,22,3.4,5.4);put(B,M.stoneDark,BOX,o,0,Y0+14.4,0,19,1.8,5.8);
  // the opening: a dark soffit under the lintel
  put(B,M.stoneDark,BOX,o,0,Y0+10.9,0,8.4,.5,5);
  put(B,M.stone,BOX,o,0,Y0+16.6,0,4,3,3);put(B,M.bronze,CYL,o,0,Y0+19.6,0,.9,3.6,.9);put(B,M.bronze,BOX,o,0,Y0+20.6,0,6.4,.5,.5);
  // the colonnades and the end pavilions
  for(const s of [-1,1]){
    for(let k=0;k<9;k++)put(B,M.stone,CYL,o,s*(14+k*3),Y0+3.2,0,.62,6.4,.62);
    put(B,M.stone,BOX,o,s*28,Y0+6.9,0,29,1.2,2.2);put(B,M.stoneDark,BOX,o,s*28,Y0+7.8,0,29,.7,2.6);
    block(s*(half-5),8,9.5,5.4);put(B,M.stoneDark,BOX,o,s*(half-5),Y0+10,0,9.4,.8,6);put(B,M.stone,BOX,o,s*(half-5),Y0+10.8,0,6,1.2,3.4);
  }
  return finish(B,l,detail);
}

// Billy Bishop Toronto City Airport, 2 Eireann Quay: the mainland terminal where the tunnel and the ferry to the island begin,
// with a glass front, a canopy over the drop-off loop, a navy sign and a totem.
export function buildBillyBishopTerminal(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=open(l.points.map(p=>toLandmark(l,p))),low=lowest(ring,ground),Y0=Math.max(...ring.map(p=>ground(...p)));
  B.add(M.white2,prism(ring,low,Y0+7.5,{top:true,bottom:true}));
  if(detail==='near')windowBands(B,ring,Y0,{min:8,y:3.6,h:2.4});
  // The front: the edge nearest the drop-off, long enough to carry a canopy.
  const drop=toLandmark(l,DROP_OFF.position);let front=null;
  ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],d=Math.hypot(m[0]-drop[0],m[1]-drop[1]);
    if(len>=6&&(!front||d-len*.6<front.score))front={a,b,len,m,score:d-len*.6};});
  if(front){
    const {a,b,len,m}=front;let n=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
    if((drop[0]-m[0])*n[0]+(drop[1]-m[1])*n[1]<0)n=[-n[0],-n[1]];
    const d=[n[1],-n[0]]; // x along the front, z out of it (towards the drop-off): a right-handed frame
    const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0],0,d[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
    const face=(t,y,out)=>basis.clone().setPosition(m[0]+d[0]*t+n[0]*out,Y0+y,m[1]+d[1]*t+n[1]*out);
    const sc=(r,x,y,z)=>r.multiply(new THREE.Matrix4().makeScale(x,y,z));
    const w=Math.min(len-1,26);
    B.add(M.glass,BOX,sc(face(0,3.2,.15),w,5.4,.2));B.add(M.pane,BOX,sc(face(0,.5,.12),w,1,.2));
    B.add(M.concrete,BOX,sc(face(0,6.3,3.4),w+4,.5,7));
    for(const k of [-1,1])for(const j of [0,1])B.add(M.steel,CYL,sc(face(k*(w/2+1)-k*j*w*.4,3.1,6.3),.22,6.2,.22));
    B.add(M.navy,BOX,sc(face(0,6.2,7.0),Math.min(w+4,26),1.6,.3)); // the sign is the canopy's fascia, so it reads from the drop-off
    if(detail==='near'){
      letters(B,M.white,'BILLY BISHOP',face(0,6.2,7.2),{height:.6,stroke:.12,depth:.1});
      B.add(M.navy,BOX,sc(face(w/2+5,1.8,5.5),2.8,3.6,.35));
      letters(B,M.white,'AIRPORT',face(w/2+5,2.8,5.72),{height:.3,stroke:.18,depth:.06});
      for(const k of [-1,1]){B.add(M.steel,CYL,sc(face(k*(w/2+9),2.4,8.2),.08,4.8,.08));B.add(M.light,BOX,sc(face(k*(w/2+9),4.9,8.2),.3,.3,.3));}
    }
  }
  return finish(B,l,detail);
}
