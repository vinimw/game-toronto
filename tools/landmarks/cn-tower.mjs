// CN Tower (docs/specs/0043, fase B). Frame: src/landmark-frame.js (origin at the mean of the OSM
// outline 32742038, +x east, +z south, y up from the ground).
//
// SOURCES (heights in metres above the base):
// - OSM relation 14629176 "CN Tower": outline 32742038 (52 × 52 m) and 13 building:part ways:
//   three legs to 330 (skillion), core to 440, pod 330–338 (Ø42), 338–360 (Ø46), 360–370 (Ø38),
//   SkyPod 440–457 (Ø23), upper shaft/mast 370–495 (14 m), mast tiers 490–510 (11), 505–530 (7),
//   510–540 (4), 510–553 (3). These widths are the primary proportions.
// - Wikipedia (CN Tower) / cntower.ca/history: total 553.33 m (553.3 / 553), hexagonal core with
//   three curved support legs forming a Y; 335 m shaft; glass floor & outdoor terrace 342, main
//   observation 346, 360 Restaurant 351 (one floor above), EdgeWalk 356 on the pod roof, seven
//   storeys in the main pod; SkyPod (The Top) 446.5; roof 457.2; antenna ≈96–102 m, steel.
// ESTIMATED from reference photographs (not stated by any source; see the reference manifest):
//   the legs' flare curve and blade thickness, the core taper, the pod's lathe profile inside the
//   OSM diameters (the radome band, the sloped window bands), mullion rhythm, the elevator glazing
//   strip, the mast's tier radii inside the OSM widths, base building heights.
import * as THREE from 'three';
import {Batch,mat,loft,lathe,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';

export const TOTAL_HEIGHT=553.33;

const M={
  concrete:mat('concrete',0xbdb8ad,{roughness:.88}),
  concreteShade:mat('concrete-shade',0xa9a499,{roughness:.9}),
  radome:mat('radome-fabric',0xe9e7e1,{roughness:.7}),
  glass:mat('glass-dark',0x34424c,{roughness:.12,metalness:.35}),
  mullion:mat('mullion',0x6d7378,{roughness:.45,metalness:.6}),
  steel:mat('steel-mast',0xa7acb0,{roughness:.5,metalness:.55}),
  rail:mat('edgewalk-rail',0x8d9196,{roughness:.4,metalness:.7}),
  baseGlass:mat('base-glass',0x6f8796,{roughness:.1,metalness:.3}),
  roof:mat('roof-membrane',0x7a7b77,{roughness:.95}),
  // The main entrance's red glazed front and white fascia (Commons "Base of the CN Tower", 2023).
  redGlass:mat('entrance-red-glass',0xb42a22,{roughness:.2,metalness:.1}),
  fascia:mat('fascia-white',0xe8e8e4,{roughness:.6}),
  // Night components: separate meshes named lighting:*; the runtime hides them in daylight.
  led:mat('led',0xffffff,{emissive:0xffffff,emissiveIntensity:2,roughness:1}),
  aviation:mat('aviation-red',0xff2a1a,{emissive:0xff2a1a,emissiveIntensity:3,roughness:1}),
};

// Legs at 120° around the mean of the three OSM leg parts' directions (the tower is symmetric).
function legAngles(landmark){
  const legs=landmark.parts.filter(p=>p.height===330&&p.roof==='skillion').map(p=>{
    const ring=p.points.slice(0,-1),c=ring.reduce((s,q)=>[s[0]+q[0]/ring.length,s[1]+q[1]/ring.length],[0,0]);
    const [x,z]=toLandmark(landmark,c);return Math.atan2(z,x);
  }).sort((a,b)=>a-b);
  if(legs.length!==3)throw new Error('CN Tower: expected three OSM leg parts');
  const base=Math.atan2(legs.reduce((s,a,k)=>s+Math.sin(a-k*2*Math.PI/3),0),legs.reduce((s,a,k)=>s+Math.cos(a-k*2*Math.PI/3),0));
  return [0,1,2].map(k=>base+k*2*Math.PI/3);
}

// Hex core circumradius (estimate inside the OSM 20 m base part and 14 m upper part).
const coreR=y=>y<=330?10-2.8*(y/330):y<=440?7.2-.8*((y-330)/110):6.4;
// Leg reach beyond the core face and blade thickness: flared at the foot, narrow under the pod.
const reach=y=>2.6+14.2*Math.pow(1-Math.min(y,330)/330,1.7);
const thick=y=>10.5-4.5*Math.pow(Math.min(y,330)/330,.8);

export function buildCnTower(landmark,detail='near'){
  const near=detail==='near';
  const B=new Batch(),L=new Batch();
  const angles=legAngles(landmark);
  const hexPhase=angles[0]; // faces of the hexagon point at the legs
  const hex=(r,y)=>({y,ring:Array.from({length:6},(_,k)=>{const a=hexPhase+Math.PI/6+k*Math.PI/3;return [Math.cos(a)*r,Math.sin(a)*r];})});
  const ys=near?[0,1.5,4,8,14,22,32,45,60,80,105,135,170,210,250,290,315,330]:[0,10,40,120,220,330];

  // Core, base to the SkyPod.
  B.add(M.concrete,loft([...ys,345,370,400,440].map(y=>hex(coreR(y),y))));

  // Three legs: lofted blades from inside the core to the tip, with the vertical groove of the tip.
  for(const a of angles){
    const u=[Math.cos(a),Math.sin(a)],v=[-Math.sin(a),Math.cos(a)];
    const slice=y=>{
      const ap=coreR(y)*Math.cos(Math.PI/6),L0=ap-.6,Lt=ap+reach(y),h=thick(y)/2,c=Math.min(1.4,h*.3),gw=h*.32,gd=Math.min(1.2,reach(y)*.25);
      const sec=near?[[L0,-h],[Lt-c,-h],[Lt,-h+c],[Lt,-gw],[Lt-gd,-gw*.55],[Lt-gd,gw*.55],[Lt,gw],[Lt,h-c],[Lt-c,h],[L0,h]]
        :[[L0,-h],[Lt,-h*.7],[Lt,h*.7],[L0,h]];
      return {y,ring:sec.map(([p,q])=>[u[0]*p+v[0]*q,u[1]*p+v[1]*q])};
    };
    B.add(M.concrete,loft(ys.map(slice),{capBottom:false}));
    if(near){
      // LED strip in the tip groove (night component).
      const strip=ys.filter(y=>y>=3).map(y=>{const s=slice(y).ring;return {y,ring:[s[4],s[5],[(s[4][0]+s[5][0])/2+u[0]*.05,(s[4][1]+s[5][1])/2+u[1]*.05]]};});
      L.add(M.led,loft(strip));
    }
  }

  if(near){
    // Elevator glazing on the core face between two legs that looks most to the north (−z), from the
    // base building to the pod (estimate: the glass-fronted elevators ride outside the core).
    const faceAngles=angles.map(a=>a+Math.PI/3);
    const f=faceAngles.reduce((best,a)=>Math.sin(a)<Math.sin(best)?a:best);
    const n=[Math.cos(f),Math.sin(f)],t=[-Math.sin(f),Math.cos(f)];
    const quads=[];
    for(let i=0;i<ys.length-1;i++){
      const y0=Math.max(ys[i],10),y1=ys[i+1];if(y1<=10)continue;
      const r0=coreR(y0)*Math.cos(Math.PI/6)+.06,r1=coreR(y1)*Math.cos(Math.PI/6)+.06,w=1.8;
      const p=(r,s,y)=>[n[0]*r+t[0]*s,y,n[1]*r+t[1]*s];
      quads.push([p(r0,-w,y0),p(r0,w,y0),p(r1,w,y1),p(r1,-w,y1)]);
    }
    B.add(M.glass,faces(quads));
  }

  // Main pod, inside the OSM diameters (Ø42 at 330–338, Ø46 at 338–360, Ø38 at 360–370).
  const seg=near?96:28;
  B.add(M.concrete,lathe([[6.9,327],[12,329.5],[19.5,333],[21,336.6]],seg));
  B.add(M.radome,lathe([[21,336.6],[22.6,338.8],[23,341.2],[22.7,343.6],[21.7,345.8]],seg));
  B.add(M.glass,lathe([[21.7,345.8],[22.4,350.8]],seg));
  B.add(M.radome,lathe([[22.4,350.8],[22.5,351.4],[22.4,352]],seg));
  B.add(M.glass,lathe([[22.4,352],[21.7,356]],seg));
  B.add(M.concrete,lathe([[21.7,356],[21.9,356.3],[19.6,356.4],[19.6,359.6],[19,360.2],[17.2,364],[12.5,367.8],[7.1,370.2]],seg));
  if(near){
    // Mullions every 4° on both window bands, following their slope.
    const box=new THREE.BoxGeometry(.22,1,.3);
    for(let k=0;k<90;k++){
      const a=k/90*Math.PI*2;
      for(const [r0,y0,r1,y1] of [[21.7,345.8,22.4,350.8],[22.4,352,21.7,356]]){
        const r=(r0+r1)/2+.08,y=(y0+y1)/2,len=Math.hypot(r1-r0,y1-y0),tilt=Math.atan2(r1-r0,y1-y0);
        const m=new THREE.Matrix4().makeTranslation(Math.cos(a)*r,y,Math.sin(a)*r)
          .multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().makeRotationZ(-tilt)).multiply(new THREE.Matrix4().makeScale(1,len,1));
        B.add(M.mullion,box,m);
      }
    }
    // EdgeWalk ledge railing on the pod roof (356 m): posts every 6° and a top rail.
    const post=new THREE.BoxGeometry(.12,1.5,.12);
    for(let k=0;k<60;k++){const a=k/60*Math.PI*2;B.add(M.rail,post,new THREE.Matrix4().makeTranslation(Math.cos(a)*21.6,357.1,Math.sin(a)*21.6));}
    const top=new THREE.TorusGeometry(21.6,.07,4,seg);top.rotateX(Math.PI/2);top.translate(0,357.85,0);top.deleteAttribute('uv');B.add(M.rail,top);
    // Night ring light under the radome band.
    const ring=new THREE.TorusGeometry(22.75,.18,4,seg);ring.rotateX(Math.PI/2);ring.translate(0,343.4,0);ring.deleteAttribute('uv');L.add(M.led,ring);
  }

  // SkyPod (The Top, 446.5 m) inside the OSM Ø23 (440–457).
  B.add(M.concrete,lathe([[6.4,439],[9.6,441],[11.5,443.6]],seg));
  B.add(M.glass,lathe([[11.5,443.6],[11.8,447.4],[11.4,451.2]],seg));
  B.add(M.concrete,lathe([[11.4,451.2],[10.6,453.4],[7.2,455.8],[5.4,457.2]],seg));

  // Steel antenna mast, 457.2 → 553.33 m, tiers inside the OSM widths (11, 7, 4, 3 m).
  const mseg=near?16:8;
  B.add(M.steel,lathe([[5.4,457.2],[5.0,470],[4.7,490],[3.6,491],[3.4,509],[2.3,510.2],[2.1,529],[1.3,530.2],[1.15,544],[.6,545.2],[.25,TOTAL_HEIGHT-.4],[0,TOTAL_HEIGHT]],mseg));
  if(near){
    const bulb=new THREE.SphereGeometry(.45,6,4);bulb.deleteAttribute('uv');
    for(const [y,r] of [[TOTAL_HEIGHT-.2,0],[529.4,2.15],[509.6,3.45],[490.4,4.75],[456.8,5.5]])
      for(let k=0;k<(r?3:1);k++){const a=angles[k]+Math.PI/3;L.add(M.aviation,bulb,new THREE.Matrix4().makeTranslation(Math.cos(a)*r,y,Math.sin(a)*r));}
  }

  // Base buildings around the foot (OSM extras; heights estimated, entrance pavilion glazed).
  // The walls within 40 m of the mapped entrance (node 768961090) are the red glazed front under a
  // white fascia; the ticket pavilion (237587646) is glazed with a white roof edge.
  const door=landmark.entrances?.[0]?toLandmark(landmark,landmark.entrances[0].point):null;
  if(near)for(const extra of landmark.extras){
    const ring=extra.points.slice(0,-1).map(p=>toLandmark(landmark,p));
    const h=extra.osmId===237587647?9:extra.osmId===237587646?5:8,tickets=extra.osmId===237587646;
    // Only the building the entrance is on, and only its walls facing the entrance's side: the
    // 40 m north wall over the rail corridor and the neighbouring building were red too (revisão 7).
    const sign=ring.reduce((acc,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return acc+(x*v-u*z);},0)>0?1:-1;
    const c=ring.reduce((acc,p)=>[acc[0]+p[0]/ring.length,acc[1]+p[1]/ring.length],[0,0]);
    const onDoor=door&&ring.some((p,i)=>{const q=ring[(i+1)%ring.length];return Math.hypot((p[0]+q[0])/2-door[0],(p[1]+q[1])/2-door[1])<4;});
    const front=(p,q)=>{if(!onDoor)return false;const m=[(p[0]+q[0])/2,(p[1]+q[1])/2];if(Math.hypot(m[0]-door[0],m[1]-door[1])>=40)return false;
      // The wall's own outward normal must face the entrance side (a long building: its centroid is
      // far from the door, so the direction from it says nothing about one wall).
      const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,n=[(q[1]-p[1])/L*sign,-(q[0]-p[0])/L*sign];
      return n[0]*(door[0]-c[0])+n[1]*(door[1]-c[1])>0;};
    for(let i=0;i<ring.length;i++){
      const seg=[ring[i],ring[(i+1)%ring.length]];
      if(tickets){B.add(M.baseGlass,prism(seg,0,h-.8,{top:false}));B.add(M.fascia,prism(seg,h-.8,h,{top:false}));}
      else if(front(...seg)){B.add(M.redGlass,prism(seg,0,h-.9,{top:false}));B.add(M.fascia,prism(seg,h-.9,h,{top:false}));}
      else{B.add(M.baseGlass,prism(seg,0,4.2,{top:false}));B.add(M.concrete,prism(seg,4.2,h-.6,{top:false}));B.add(M.concreteShade,prism(seg,h-.6,h,{top:false}));}
    }
    B.add(tickets?M.fascia:M.roof,prism(ring,h-.02,h-.01,{top:true}));
  }

  const root=new THREE.Group();root.name=`landmark:cn-tower:${detail}`;
  for(const mesh of B.meshes('cn-tower'))root.add(mesh);
  if(near){const lights=new THREE.Group();lights.name='lighting:cn-tower';for(const mesh of L.meshes('lighting'))lights.add(mesh);root.add(lights);}
  root.userData={landmark:'cn-tower',osmId:landmark.osmId,height:TOTAL_HEIGHT,detail,spec:'0043'};
  return root;
}
