// Spec 0119: Sankofa Square (Yonge-Dundas Square, "the square of screens and billboards"). Large lit panels on the walls that face the
// square, drawn from original generic artwork (colour fields, shapes and plain English words; no brands, logos or real adverts).
// One shared texture of 8 panels and one unlit mesh per sector: a single draw call, cheap on a phone.
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {EATON_CENTRE} from './downtown-facades.js';
import {acquireTexture,canvas,canvasTexture} from './toronto-batch.js';
import {normalizeRing} from './building-shape.js';
import {groundY} from './toronto-ground.js';

const STOREY=2.85;
const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
// Height of the wall at an edge: the lowest block that stands behind its midpoint (a podium part is lower than the plan's tallest part).
export function wallHeight(plan,e){
  const probe=[e.mid[0]-e.normal[0]*1.5,e.mid[1]-e.normal[1]*1.5];let h=null;
  for(const part of plan.parts??[]){const r=normalizeRing(part.points);if(!r||!part.levels||!inRing(probe,r))continue;const top=part.levels*STOREY;h=h===null?top:Math.max(h,top);}
  return h??plan.height;
}

export const SQUARE=[6831,-424];
const STAND=1.7; // metres off the wall
export const SCREEN_RANGE=[18,95]; // metres from the square's centre
const CELLS=[4,2];
const WORDS=['LIVE TONIGHT','NEW SEASON','CITY SALE','NOW SHOWING','FRESH & LOCAL','TORONTO','OPEN LATE','FESTIVAL'];
const PALETTE=[['#ff3d6e','#ffb23d'],['#2b6fff','#2bd4ff'],['#7a2bff','#ff5de0'],['#16c784','#c8ff3d'],['#ff7a1a','#ffd23d'],['#0fb5ae','#2b6fff'],['#e8173a','#7a2bff'],['#111827','#ff3d6e']];

export function screensTexture(size){
  const w=size*2,h=size,[c,ctx]=canvas(w,h),cw=w/CELLS[0],ch=h/CELLS[1];
  for(let i=0;i<CELLS[0]*CELLS[1];i++){
    const x=(i%CELLS[0])*cw,y=Math.floor(i/CELLS[0])*ch,[a,b]=PALETTE[i];
    const g=ctx.createLinearGradient(x,y,x+cw,y+ch);g.addColorStop(0,a);g.addColorStop(1,b);ctx.fillStyle=g;ctx.fillRect(x,y,cw,ch);
    ctx.fillStyle='rgba(255,255,255,.18)';
    for(let k=0;k<5;k++){ctx.beginPath();ctx.arc(x+cw*(.15+.17*k),y+ch*(.3+.12*((k+i)%3)),ch*(.1+.04*((k*3+i)%4)),0,Math.PI*2);ctx.fill();}
    ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(x,y+ch*.62,cw,ch*.3);
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${Math.round(ch*.17)}px sans-serif`;
    ctx.fillText(WORDS[i],x+cw/2,y+ch*.77,cw*.9);
  }
  const t=canvasTexture(c,{repeat:false,anisotropy:4});return t;
}

export const EATON_SIGN='CF TORONTO EATON CENTRE';
function eatonSignTexture(){
  const [c,ctx]=canvas(1024,128);
  ctx.fillStyle='#1c1f24';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#c7a35a';ctx.fillRect(0,0,1024,8);ctx.fillRect(0,120,1024,8);
  ctx.fillStyle='#f4efe6';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 64px sans-serif';ctx.fillText(EATON_SIGN,512,66,980);
  return canvasTexture(c,{repeat:false,anisotropy:4});
}
// The Eaton Centre's fascia sign and entrance canopy on its longest wall that faces the square (null when this sector has none).
export function eatonFrontage(plans){
  let best=null;
  for(const plan of plans){
    if(Number(plan.osmId)!==EATON_CENTRE||!plan.edges)continue;
    for(const e of plan.edges){
      if(e.length<14)continue;
      const dx=SQUARE[0]-e.mid[0],dz=SQUARE[1]-e.mid[1],d=Math.hypot(dx,dz)||1;
      if(d>140||(dx*e.normal[0]+dz*e.normal[1])/d<.25)continue;
      if(!best||e.length>best.e.length)best={plan,e};
    }
  }
  return best;
}

const stable=id=>{let h=(Number(id)%2147483647)>>>0;h=Math.imul(h^h>>>16,0x45d9f3b)>>>0;return (h^h>>>16)>>>0;};

// Panels on the edges of `plans` (the generator's building plans) that face the square. Returns null when the sector has none.
const cross=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};
// True when another building in the sector stands between the square's centre and the point, taller than `y` (it would hide the panel's foot).
export function blockedFromSquare(plans,own,point,y){
  for(const plan of plans){
    if(plan===own||(plan.height??0)<=y)continue;
    const ring=normalizeRing(plan.ring??[]);if(!ring)continue;
    for(let i=0;i<ring.length;i++)if(cross(SQUARE,point,ring[i],ring[(i+1)%ring.length]))return true;
  }
  return false;
}
// Spec 0127: where a panel hangs clear on a wall: its width `w`, height `h`, foot `y` above the sidewalk and the distance `out` from the mapped edge to
// the face it is bolted to. Mapped parts often stand a few metres proud of the outline, so a panel hung on the outline was swallowed or cut in two by
// them. A tall part carries the panel on its own face; a lower one in front lifts the panel above its roof. Null when nothing fits.
const FOOT=7.5,TALL=16;
export function panelSpot(plans,plan,e){
  const full=Math.min(e.length*.7,15),t=[(e.b[0]-e.a[0])/e.length,(e.b[1]-e.a[1])/e.length];
  const solids=plans.flatMap(p=>{
    const parts=(p.parts??[]).filter(q=>q.levels).map(q=>({ring:normalizeRing(q.points),top:q.levels*STOREY})).filter(s=>s.ring);
    return parts.length?parts:[{ring:normalizeRing(p.ring??[]),top:p.height??0}].filter(s=>s.ring);
  }).filter(s=>s.top>FOOT-.5);
  let best=null;
  for(const k of [1,.8,.6,.45]){
    const w=full*k;if(w<5.5)break;
    const faces=[];let wall=Infinity;
    const columns=[-.5,-.25,0,.25,.5].map(s=>{
      const m=s*(w+.8),tops=[];
      for(let o=-1.5;o<=9;o+=.5){const x=e.mid[0]+t[0]*m+e.normal[0]*o,z=e.mid[1]+t[1]*m+e.normal[1]*o;let top=0;for(const b of solids)if(b.top>top&&inRing([x,z],b.ring))top=b.top;tops.push([o,top]);}
      return tops;
    });
    for(const tops of columns){let face=null,h=0;for(const [o,top] of tops)if(o<=4&&top>=TALL){face=o;h=top;}faces.push(face);wall=Math.min(wall,h);}
    if(faces.includes(null)||Math.max(...faces)-Math.min(...faces)>2)continue;
    const out=Math.max(0,Math.max(...faces)+.25);let front=0,shut=false;
    for(const tops of columns)for(const [o,top] of tops)if(o>out&&o<=out+STAND+3){if(top>=TALL)shut=true;front=Math.max(front,top);}
    const y=front?front+1.5:FOOT,h=Math.min(w*.62,wall-y-1);
    if(shut||h<Math.max(3.4,w*.3))continue;
    if(!best||w*h>best.w*best.h)best={w,h,y,out};
  }
  return best;
}
export function buildSankofaBillboards(plans,{quality='high',max=14}={}){
  const panels=[];
  for(const plan of plans){
    if(plan.type==='house'||plan.type==='canopy'||!plan.edges||(plan.height??0)<16)continue;
    for(const e of plan.edges){
      if(e.length<8)continue;
      const dx=SQUARE[0]-e.mid[0],dz=SQUARE[1]-e.mid[1],d=Math.hypot(dx,dz);
      if(d<SCREEN_RANGE[0]||d>SCREEN_RANGE[1])continue;
      if((dx*e.normal[0]+dz*e.normal[1])/d<.55)continue;
      const wall=wallHeight(plan,e);if(wall<16)continue; // a panel is only hung on a wall that rises above it
      if(blockedFromSquare(plans,plan,[e.mid[0]+e.normal[0]*2,e.mid[1]+e.normal[1]*2],8.5))continue; // and one the square can see
      const spot=panelSpot(plans,plan,e);if(!spot)continue;
      panels.push({plan,e,d,...spot});
    }
  }
  panels.sort((p,q)=>p.d-q.d);
  const picked=panels.slice(0,quality==='low'?Math.min(6,max):max);
  const eaton=eatonFrontage(plans);
  if(!picked.length&&!eaton)return null;
  const lease=acquireTexture('sankofa-screens',quality==='low'?256:512,screensTexture);
  const lit=new Batch(),frame=new Batch(),DARK=new THREE.Color(0x15181d),arm=new THREE.BoxGeometry(1,1,1);
  for(const {plan,e,w,h,y,out} of picked){
    const cell=stable(Number(plan.osmId)+e.index*7919)%8;
    const base=groundY(e.mid[0]+e.normal[0],e.mid[1]+e.normal[1]),t=[(e.b[0]-e.a[0])/e.length,(e.b[1]-e.a[1])/e.length],n=e.normal;
    const y0=base+y;
    const u0=(cell%CELLS[0])/CELLS[0],u1=u0+1/CELLS[0],row=Math.floor(cell/CELLS[0]),v1=1-row/CELLS[1],v0=v1-1/CELLS[1];
    const c=[e.mid[0]+n[0]*out,e.mid[1]+n[1]*out];
    const P=(s,y,o)=>[c[0]+t[0]*s+n[0]*o,y,c[1]+t[1]*s+n[1]*o];
    // brackets: two slim arms from the wall to the panel, so it clears balcony slabs (up to 1.5 m deep)
    for(const sx of [-w/3,w/3])for(const fy of [.2,.8]){const q=P(sx,y0+h*fy,STAND/2);frame.add(arm,place(q[0],q[1],q[2],-Math.atan2(t[1],t[0]),[.12,.12,STAND]),DARK);}
    Batch.lift=0;
    frame.quad(P(-w/2-.3,y0-.3,STAND),P(w/2+.3,y0-.3,STAND),P(w/2+.3,y0+h+.3,STAND),P(-w/2-.3,y0+h+.3,STAND),DARK,[n[0],0,n[1]]);
    lit.quad(P(-w/2,y0,STAND+.06),P(w/2,y0,STAND+.06),P(w/2,y0+h,STAND+.06),P(-w/2,y0+h,STAND+.06),0xffffff,[n[0],0,n[1]],[[u1,v0],[u0,v0],[u0,v1],[u1,v1]]);
  }
  // The Eaton Centre's own frontage: a fascia sign over a glazed entrance with a steel canopy.
  let signLease=null,signMesh=null;
  if(eaton){
    const {e}=eaton,base=groundY(e.mid[0]+e.normal[0],e.mid[1]+e.normal[1]),t=[(e.b[0]-e.a[0])/e.length,(e.b[1]-e.a[1])/e.length],n=e.normal,w=Math.min(e.length*.3,11),h=w/8;
    const P=(sx,y,o)=>[e.mid[0]+t[0]*sx+n[0]*o,base+y,e.mid[1]+t[1]*sx+n[1]*o];
    signLease=acquireTexture('eaton-fascia',1,eatonSignTexture);
    const sg=new Batch();sg.quad(P(w/2,5.2,1.1),P(-w/2,5.2,1.1),P(-w/2,5.2+h,1.1),P(w/2,5.2+h,1.1),0xffffff,[n[0],0,n[1]],[[0,0],[1,0],[1,1],[0,1]]);
    const geo=sg.geometry();signMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:signLease.texture,toneMapped:false}));signMesh.name='toronto:eaton-fascia';
    // canopy: a slab on slim posts over a wide entrance, drawn with the frame batch
    const box=new THREE.BoxGeometry(1,1,1),yaw=-Math.atan2(t[1],t[0]),cw=Math.min(e.length*.4,16),STEEL=new THREE.Color(0x30353b),GLASSC=new THREE.Color(0x6f9fb3);
    const c0=P(0,0,1.8);frame.add(box,place(c0[0],base+4.4,c0[2],yaw,[cw,.25,3.6]),STEEL);
    for(const sx of [-cw/2+.3,cw/2-.3]){const q=P(sx,0,3.4);frame.add(box,place(q[0],base+2.2,q[2],yaw,[.22,4.4,.22]),STEEL);}
    const q=P(0,0,.1);frame.add(box,place(q[0],base+2.1,q[2],yaw,[cw,4.1,.08]),GLASSC);
    box.dispose();
    signMesh.userData.geo=geo;
  }
  arm.dispose();
  const root=new THREE.Group();root.name='toronto:sankofa-screens';
  const lg=lit.geometry(),fg=frame.geometry();
  const lm=new THREE.MeshBasicMaterial({map:lease.texture,toneMapped:false,side:THREE.DoubleSide}),fm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});
  const a=new THREE.Mesh(lg,lm),b=new THREE.Mesh(fg,fm);a.name='toronto:sankofa-screens-lit';b.name='toronto:sankofa-screens-frame';root.add(b);if(lit.triangles)root.add(a);if(signMesh)root.add(signMesh);
  return {root,count:picked.length,eaton:Boolean(eaton),triangles:lit.triangles+frame.triangles,dispose(){root.removeFromParent();lg.dispose();fg.dispose();lm.dispose();fm.dispose();lease.release();signMesh?.userData.geo.dispose();signMesh?.material.dispose();signLease?.release();}};
}
