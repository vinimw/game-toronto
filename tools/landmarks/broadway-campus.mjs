// Spec 0100. Authored geometry, OSM footprints; reference photos are not shipped.
import * as THREE from 'three';
import {Batch,mat,prism,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {edges} from '../../src/the-parker.js';
import {athleticsFrame,stadiumRing,athleticsFence,TRACK} from '../../src/broadway-campus.js';

const M={stone:mat('broadway-limestone',0xb6b2a5),wall:mat('school-grey-panels',0x787e7d),
  pane:mat('broadway-glazing',0x42636c,{roughness:.2}),dark:mat('broadway-dark-metal',0x303a3d),
  trim:mat('broadway-aluminium',0xb5babb),lime:mat('school-lime-panels',0x91b428),
  roof:mat('church-slate',0x535b60),white:mat('athletics-markings',0xe8e6d9),
  turf:mat('athletics-turf',0x3c7546),stripe:mat('athletics-turf-alternate',0x477f4d),
  red:mat('athletics-endzones',0x8b3834),track:mat('athletics-running-track',0x343b42),
  steel:mat('athletics-fence',0x48534d),goal:mat('athletics-goalposts',0xd8bd52)};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,6);
function kit(l,ground){
  const B=new Batch(),root=new THREE.Group(),local=p=>toLandmark(l,p),
    y=p=>ground(...local(p)),v=(p,h=0)=>{const [x,z]=local(p);return new THREE.Vector3(x,y(p)+h,z);};
  const box=(material,p,height,w,h,d,angle=0)=>{const q=v(p,height);B.add(material,BOX,new THREE.Matrix4().makeTranslation(q.x,q.y,q.z).multiply(new THREE.Matrix4().makeRotationY(angle)).multiply(new THREE.Matrix4().makeScale(w,h,d)));};
  const rod=(material,a,b,r=.04)=>{const delta=b.clone().sub(a),center=a.clone().add(b).multiplyScalar(.5);
    B.add(material,CYL,new THREE.Matrix4().compose(center,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()),new THREE.Vector3(r,delta.length(),r)));};
  const frame=(a,b,datum)=>{
    const la=local(a),lb=local(b),len=Math.hypot(lb[0]-la[0],lb[1]-la[1]),d=[(lb[0]-la[0])/len,(lb[1]-la[1])/len],n=[-d[1],d[0]];
    const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0],0,d[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
    return {len,n,at:(t,h,out=0)=>new THREE.Matrix4().makeTranslation(la[0],datum,la[1]).multiply(basis).multiply(new THREE.Matrix4().makeTranslation(t,h,out))};
  };
  const wall=(e,datum)=>frame(((-e.d[1])*e.normal[0]+e.d[0]*e.normal[1])>0?e.a:e.b,((-e.d[1])*e.normal[0]+e.d[0]*e.normal[1])>0?e.b:e.a,datum);
  const panel=(F,m,t,h,out,w,hh,d)=>B.add(m,BOX,F.at(t,h,out).multiply(new THREE.Matrix4().makeScale(w,hh,d)));
  const text=(F,m,value,t,h,out,size)=>{for(const item of textBoxes(value,{height:size,stroke:.085,depth:.035}))B.add(m,item.geometry,F.at(t,h,out).multiply(item.matrix));};
  const finish=detail=>{for(const mesh of B.meshes(l.id))root.add(mesh);root.name=`landmark:${l.id}:${detail}`;root.userData={landmark:l.id,detail,spec:'0100'};return root;};
  return {B,root,local,y,v,box,rod,frame,wall,panel,text,finish};
}

export function buildNorthTorontoCollegiate(l,detail='near',{ground=()=>0}={}){
  const K=kit(l,ground),{B,local,y,wall,panel,text}=K;
  const datum=Math.max(...l.points.slice(0,2).map(y))+.1,low=Math.min(...l.points.map(y))-1,H=14.4;
  B.add(M.wall,prism(l.points.map(local),low,datum+H,{top:true}));
  B.add(M.trim,prism(l.points.map(local),datum+H,datum+H+.28,{top:true}));
  const sides=edges(l.points).filter(e=>e.length>3);
  for(const e of sides){const F=wall(e,datum);
    for(let floor=0;floor<4;floor++){
      const h=1.65+floor*3.45;
      panel(F,M.pane,F.len/2,h,.055,F.len-.55,1.7,.08);
      panel(F,M.trim,F.len/2,h-1.0,.16,F.len,.12,.36);
      if(detail==='near'){
        for(let t=1.4;t<F.len-1;t+=1.65)panel(F,M.dark,t,h,.12,.065,1.7,.1);
        panel(F,M.trim,F.len/2,h+1.0,.35,F.len,.1,.65);
      }
    }
    if(detail==='near')for(let t=0;t<F.len;t+=4.5)panel(F,M.trim,t,H/2,.04,.09,H,.12);
  }
  if(detail==='near'){
    const front=sides.filter(e=>e.normal[1]<-.7).sort((a,b)=>b.length-a.length)[0],F=wall(front,datum);
    panel(F,M.dark,F.len/2,2,.18,9,3.9,.2);
    for(const t of [-3,-1,1,3]){panel(F,M.pane,F.len/2+t,1.7,.32,1.8,3.1,.12);panel(F,M.trim,F.len/2+t,.12,.65,1.9,.24,1.2);}
    panel(F,M.dark,F.len/2,3.95,1.6,12,.28,3.6);
    text(F,M.white,'NORTH TORONTO COLLEGIATE',F.len/2,4.35,.18,.64);
    const west=sides.filter(e=>e.normal[0]<-.7).sort((a,b)=>b.length-a.length)[0],W=wall(west,datum),span=Math.min(20,W.len-1);
    panel(W,M.pane,span/2,7,.13,span,13,.15);
    for(let t=.3;t<span;t+=1.35){panel(W,M.trim,t,7,.28,.1,13,.18);panel(W,M.lime,t+.65,1.6,.3,1.16,2,.14);}
    for(let h=3;h<14;h+=.7)panel(W,M.trim,span/2,h,.65,span,.055,1.1);
    // The preserved historic school material is represented by a warm entrance wall, not a second generic block.
    panel(F,M.stone,2.1,2,.1,3.6,4,.16);
  }
  return K.finish(detail);
}

function roofGable(width,rise,depth){
  const w=width/2,A=[[-w,0,0],[w,0,0],[0,rise,0]],B=A.map(([x,y])=>[x,y,-depth]);
  return faces([[A[0],A[2],B[2],B[0]],[A[2],A[1],B[1],B[2]],[...B].reverse()]);
}
export function buildStMonicas(l,detail='near',{ground=()=>0}={}){
  const K=kit(l,ground),{B,local,y,frame,panel,text}=K;
  const A=l.points[0],C=l.points[19],datum=Math.max(y(A),y(C))+.12,base=frame(A,C,datum),F={...base,at:(t,h,out=0)=>base.at(t,h,out+1.1)},W=F.len;
  B.add(M.stone,prism(l.points.map(local),Math.min(...l.points.map(y))-1,datum+5.2,{top:true}));
  B.add(M.roof,roofGable(W+1.4,8.5,39.5),F.at(W/2,5.2,.5));
  const gable=faces([[[-W/2,0,0],[W/2,0,0],[0,8.5,0]]]);
  B.add(M.stone,gable,F.at(W/2,5.2,.04));
  panel(F,M.trim,W/2,14.7,-.8,.2,2.7,.18);panel(F,M.trim,W/2,15.3,-.8,1.65,.18,.18);
  if(detail==='far')return K.finish(detail);
  panel(F,M.stone,W/2,2.6,-.07,W,5.2,.15);
  // Tall triangular glazing over the recessed entrance, as in the parish's existing-building photo.
  const shape=new THREE.Shape();shape.moveTo(-4.6,0);shape.lineTo(4.6,0);shape.lineTo(4.6,5.6);shape.lineTo(0,11.3);shape.lineTo(-4.6,5.6);shape.closePath();
  B.add(M.pane,new THREE.ShapeGeometry(shape),F.at(W/2-1,1.15,.08));
  for(let t=-4.6;t<=4.61;t+=1.15){const top=5.6+(1-Math.abs(t)/4.6)*5.7;panel(F,M.dark,W/2-1+t,1.15+top/2,.16,.075,top,.1);}
  for(const h of [2.8,5.2,7.5]){const ww=h<=6.75?9.2:9.2*(1-(h-6.75)/5.7);panel(F,M.trim,W/2-1,h,.18,ww,.09,.12);}
  for(let h=.75;h<5.2;h+=.8)panel(F,M.trim,W/2,h,.06,W,.018,.018);
  panel(F,M.dark,W/2-1,1.25,.26,7.3,2.5,.2);
  for(const dx of [-2.4,-.8,.8,2.4]){panel(F,M.pane,W/2-1+dx,1.2,.39,1.45,2.3,.08);panel(F,M.trim,W/2-1+dx,1.2,.46,.06,2.3,.08);}
  panel(F,M.dark,W/2-1,2.9,1.4,10,.22,3.1);
  for(const t of [W/2-5.2,W/2+3.2])panel(F,M.stone,t,1.4,2.2,.26,2.8,.28);
  text(F,M.dark,"SAINT MONICA'S",W/2+5.4,3.6,.13,.42);
  // White fascia outlines the pitched front, visually distinct from surrounding apartment slabs.
  const [a,b,c]=[[0,5.2],[W/2,13.7],[W,5.2]];
  for(const [p,q] of [[a,b],[b,c]]){
    const dx=q[0]-p[0],dy=q[1]-p[1];B.add(M.trim,BOX,F.at((p[0]+q[0])/2,(p[1]+q[1])/2,.3).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(dy,dx))).multiply(new THREE.Matrix4().makeScale(Math.hypot(dx,dy),.28,.55)));
  }
  for(const e of edges(l.points).filter(e=>e.length>7)){
    const S=K.wall(e,datum);for(let t=2;t<S.len-1;t+=3.8)panel(S,M.pane,t,3.5,.06,1.1,2.1,.08);
  }
  return K.finish(detail);
}

export function buildNtciAthletics(l,detail='near',{ground=()=>0}={}){
  const K=kit(l,ground),{B,local,y,v,rod}=K,F=athleticsFrame(l);
  const point=(x,z,h=.022)=>v(F.at(x,z),h).toArray();
  const strip=(material,a,b,width,h=.022)=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/length*width/2,nz=(b[0]-a[0])/length*width/2,quads=[];
    for(let i=0;i<Math.ceil(length/3);i++){
      const t=i/Math.ceil(length/3),u=(i+1)/Math.ceil(length/3),P=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      const p=P(t),q=P(u);quads.push([point(p[0]-nx,p[1]-nz,h),point(q[0]-nx,q[1]-nz,h),point(q[0]+nx,q[1]+nz,h),point(p[0]+nx,p[1]+nz,h)]);
    }
    const geometry=faces(quads);B.add(material,geometry);B.add(material,faces(quads.map(q=>[...q].reverse())));
  };
  const rect=(material,x0,z0,x1,z1,h=.025)=>{for(let z=z0;z<z1;z+=3)strip(material,[x0,(z+Math.min(z+3,z1))/2],[x1,(z+Math.min(z+3,z1))/2],Math.min(3,z1-z),h);};
  // Every surface samples the same HRDEM/street grade as gameplay, avoiding a floating playing field.
  for(let i=0;i<11;i++)rect(i%2?M.stripe:M.turf,-F.width/2,-F.length/2+i*F.length/11,F.width/2,-F.length/2+(i+1)*F.length/11);
  for(const side of [-1,1])rect(M.red,-F.width/2,side<0?-F.length/2-7:F.length/2,F.width/2,side<0?-F.length/2:F.length/2+7);
  const inner=stadiumRing(F,TRACK.innerRadius).map(local),outer=stadiumRing(F,TRACK.innerRadius+6).map(local),track=[];
  for(let i=1;i<inner.length;i++){
    const p=(q,h)=>[q[0],ground(...q)+h,q[1]];
    track.push([p(inner[i-1],.018),p(inner[i],.018),p(outer[i],.018),p(outer[i-1],.018)]);
  }
  B.add(M.track,faces(track));B.add(M.track,faces(track.map(q=>[...q].reverse())));
  const loop=(radius,width)=>{
    const ring=stadiumRing(F,radius);for(let i=1;i<ring.length;i++){
      const p=ring[i-1],q=ring[i],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz),nx=-dz/len*width/2,nz=dx/len*width/2;
      const vv=p=>v(p,.032).toArray(),quad=[vv([p[0]+nx,p[1]+nz]),vv([q[0]+nx,q[1]+nz]),vv([q[0]-nx,q[1]-nz]),vv([p[0]-nx,p[1]-nz])];
      B.add(M.white,faces([quad]));B.add(M.white,faces([[...quad].reverse()]));
    }
  };
  for(let lane=0;lane<=6;lane++)if(detail==='near'||lane===0||lane===6)loop(TRACK.innerRadius+lane,.065);
  for(let i=0;i<=11;i++){const z=-F.length/2+i*F.length/11;strip(M.white,[-F.width/2,z],[F.width/2,z],.12,.045);}
  for(const x of [-F.width/2,F.width/2])strip(M.white,[x,-F.length/2-7],[x,F.length/2+7],.12,.045);
  for(const side of [-1,1]){
    const p=F.at(0,side*F.length/2),base=v(p),cross=base.clone().add(new THREE.Vector3(0,3.05,0));
    rod(M.goal,base,cross,.1);
    const a=v(F.at(-2.82,side*F.length/2),3.05),b=v(F.at(2.82,side*F.length/2),3.05);
    rod(M.goal,a,b,.07);rod(M.goal,a,a.clone().add(new THREE.Vector3(0,4.6,0)),.06);rod(M.goal,b,b.clone().add(new THREE.Vector3(0,4.6,0)),.06);
  }
  if(detail==='far')return K.finish(detail);
  const label=(value,x,z,side=1,size=1.5)=>{
    const p=F.at(x,z),q=v(p,.06),basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(F.u[0]*side,0,F.u[1]*side),new THREE.Vector3(F.v[0]*side,0,F.v[1]*side),new THREE.Vector3(0,-1,0));
    for(const item of textBoxes(value,{height:size,stroke:.07,depth:.008})){
      const geometry=item.geometry.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(q.x,q.y,q.z).multiply(basis).multiply(item.matrix));
      const positions=geometry.attributes.position;
      for(let i=0;i<positions.count;i++)positions.setY(i,positions.getY(i)+ground(positions.getX(i),positions.getZ(i))-(q.y-.06));
      B.add(M.white,geometry);
    }
  };
  for(let i=1;i<11;i++){
    const number=String(Math.min(i,11-i)*10),z=-F.length/2+i*F.length/11;
    label(number,-F.width/2+5,z,1);label(number,F.width/2-5,z,-1);
    for(const x of [-F.width/2+1,-6,6,F.width/2-1])for(let k=1;k<5;k++)strip(M.white,[x,z+k*F.length/55],[x+.6,z+k*F.length/55],.07,.05);
  }
  label('NORTH TORONTO',0,-F.length/2-5,1,1.5);label('NORSEMEN',0,F.length/2+5,-1,1.6);
  for(const {a,b} of athleticsFence(l)){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),count=Math.ceil(len/3),at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    rod(M.steel,v(a),v(a,1.6),.045);rod(M.steel,v(a,1.6),v(b,1.6),.025);rod(M.steel,v(a,.15),v(b,.15),.018);
    for(let i=0;i<count;i++){const p=at(i/count),q=at((i+1)/count);rod(M.steel,v(p,.25),v(q,1.5),.012);rod(M.steel,v(p,1.5),v(q,.25),.012);}
  }
  return K.finish(detail);
}
