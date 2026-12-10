// Ripley's Aquarium of Canada (docs/specs/0043, fase C). Frame: src/landmark-frame.js (outline 197447638).
// SOURCES: OSM outline 197447638 (2 levels) and its parts (volumes 12, 14 and 16 m; the entrance
// canopy part 14–16 m; front steps 1.5–3 m, `building:part=steps`). Wikipedia: "multi-faceted
// shell clad in large aluminum panels"; the main entrance roof gives "the illusion of the earth's
// crust peeling away to reveal a window into the aquatic world"; reflective aluminium soffits;
// opened 2013, 288 Bremner Blvd.
// ESTIMATED: the facet pattern (deterministic per outline vertex), panel row height, the canopy's
// lift, the extent of the glazed front (walls facing the steps), the stairs' rise direction (toward
// the building). No signage text, no interior, no animals.
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';

const M={
  panelA:mat('aluminium-a',0xb9bec2,{roughness:.42,metalness:.55,side:THREE.DoubleSide}),
  panelB:mat('aluminium-b',0x9da3a8,{roughness:.48,metalness:.55,side:THREE.DoubleSide}),
  soffit:mat('soffit',0xd6dadc,{roughness:.25,metalness:.75,side:THREE.DoubleSide}),
  glass:mat('front-glass',0x284759,{roughness:.08,metalness:.35,side:THREE.DoubleSide}),
  mullion:mat('mullion',0x3b4248,{roughness:.4,metalness:.6}),
  stone:mat('steps-stone',0xb9b4aa,{roughness:.9}),
  roof:mat('roof-membrane',0x8d908c,{roughness:.95,side:THREE.DoubleSide}),
};
const ring=(l,pts)=>pts.slice(0,-1).map(p=>toLandmark(l,p));
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const ccw=r=>area(r)>0?r:r.slice().reverse();
const centroid=r=>r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0]);
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};

// Polygon clipped to the half-plane d·p ≥ k (Sutherland–Hodgman).
function clip(poly,d,k){
  const out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],fp=p[0]*d[0]+p[1]*d[1]-k,fq=q[0]*d[0]+q[1]*d[1]-k;
    if(fp>=0)out.push(p);if(fp*fq<0){const t=fp/(fp-fq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}
  return out;
}

// Faceted, panelled shell: each outline vertex gets its own top height, walls in panel rows of
// alternating shades, roof facets fanned to a raised centre.
function shell(B,r,h0,h1,seed,{glassFacing=null}={}){
  r=ccw(r);const tops=r.map((_,i)=>h1+(hash(seed+i)-.5)*2.6);const c=centroid(r),apex=h1+1.8;
  for(let i=0;i<r.length;i++){
    const p=r[i],q=r[(i+1)%r.length],tp=tops[i],tq=tops[(i+1)%r.length];
    const nx=(q[1]-p[1]),nz=-(q[0]-p[0]),L=Math.hypot(nx,nz)||1;
    const glazed=glassFacing&&((nx/L)*glassFacing.d[0]+(nz/L)*glassFacing.d[1])>.45&&Math.hypot((p[0]+q[0])/2-glassFacing.at[0],(p[1]+q[1])/2-glassFacing.at[1])<glassFacing.reach;
    const rows=Math.max(2,Math.round((Math.max(tp,tq)-h0)/1.6));
    for(let k=0;k<rows;k++){
      const f0=k/rows,f1=(k+1)/rows,y=(t,f)=>h0+(t-h0)*f;
      const quad=[[p[0],y(tp,f0),p[1]],[q[0],y(tq,f0),q[1]],[q[0],y(tq,f1),q[1]],[p[0],y(tp,f1),p[1]]];
      const material=glazed&&f1<=.72?M.glass:(k+i)%2?M.panelA:M.panelB;
      B.add(material,faces([quad]));
    }
    if(glazed){const n=Math.max(1,Math.round(L/2.2));const box=new THREE.BoxGeometry(.12,1,.18);
      for(let j=0;j<=n;j++){const t=j/n,x=p[0]+(q[0]-p[0])*t,z=p[1]+(q[1]-p[1])*t,top=h0+((tp+(tq-tp)*t)-h0)*.72;
        B.add(M.mullion,box,new THREE.Matrix4().makeTranslation(x,(h0+top)/2,z).multiply(new THREE.Matrix4().makeScale(1,top-h0,1)));}}
    B.add(M.roof,faces([[[p[0],tp,p[1]],[c[0],apex,c[1]],[q[0],tq,q[1]]]]));
  }
}

export function buildRipleysAquarium(l,detail='near'){
  const B=new Batch(),near=detail==='near';
  const outline=ring(l,l.points);
  const steps=l.parts.filter(p=>p.part==='steps'||p.height!=null&&p.height<=3);
  const stepsAt=steps.length?centroid(steps.flatMap(p=>ring(l,p.points))):null;
  const glassFacing=stepsAt?{d:(()=>{const c=centroid(outline),v=[stepsAt[0]-c[0],stepsAt[1]-c[1]],n=Math.hypot(...v)||1;return [v[0]/n,v[1]/n];})(),at:stepsAt,reach:55}:null;
  // Main shell on the outline; the parts' own volumes rise from it.
  if(near)shell(B,outline,0,11,1,{glassFacing});else B.add(M.panelA,prism(outline,0,11));
  for(const [k,part] of l.parts.entries()){
    if(steps.includes(part)||part.height==null||part.height<4)continue;
    const r=ring(l,part.points);
    if(part.minHeight){
      // The entrance canopy (14–16 m): a slab lifted at its outer edge, "the crust peeling away".
      const c=centroid(outline),pc=centroid(r),d=[pc[0]-c[0],pc[1]-c[1]],n=Math.hypot(...d)||1,u=[d[0]/n,d[1]/n];
      const proj=p=>p[0]*u[0]+p[1]*u[1],lo=Math.min(...r.map(proj)),hi=Math.max(...r.map(proj));
      const lift=p=>(proj(p)-lo)/Math.max(1,hi-lo)*4.5;
      const cr=ccw(r),bottom=cr.map(p=>[p[0],part.minHeight+lift(p),p[1]]),top=cr.map(p=>[p[0],part.height+lift(p),p[1]]);
      B.add(M.soffit,faces([bottom.slice().reverse()]));B.add(M.panelA,faces([top]));
      B.add(M.panelB,faces(cr.map((_,i)=>{const j=(i+1)%cr.length;return [bottom[i],bottom[j],top[j],top[i]];})));
      continue;
    }
    if(near)shell(B,r,0,part.height,10+k*7,{glassFacing});else B.add(M.panelB,prism(r,0,part.height));
  }
  if(near&&stepsAt){
    // Front steps: treads of 17 cm rising toward the building.
    const c=centroid(outline);
    for(const part of steps){
      const r=ccw(ring(l,part.points)),pc=centroid(r),d=[c[0]-pc[0],c[1]-pc[1]],n=Math.hypot(...d)||1,u=[d[0]/n,d[1]/n];
      const proj=p=>p[0]*u[0]+p[1]*u[1],lo=Math.min(...r.map(proj)),hi=Math.max(...r.map(proj)),h=part.height??1.5;
      const count=Math.max(1,Math.round(h/.17));
      for(let s=0;s<count;s++){const piece=clip(r,u,lo+(hi-lo)*s/count);if(piece.length>=3)B.add(M.stone,prism(piece,s*h/count,(s+1)*h/count,{top:true}));}
    }
  }
  const root=new THREE.Group();root.name=`landmark:ripleys-aquarium:${detail}`;
  for(const mesh of B.meshes('ripleys-aquarium'))root.add(mesh);
  root.userData={landmark:'ripleys-aquarium',osmId:l.osmId,detail,spec:'0043'};
  return root;
}
