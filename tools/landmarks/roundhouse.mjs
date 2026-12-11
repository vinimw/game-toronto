// John Street Roundhouse and Roundhouse Park (docs/specs/0043, fase D). Frame: src/landmark-frame.js
// (outline 24008403).
// SOURCES: OSM outline 24008403 (roundhouse, brick, 1 level); turntable 179490240 (and the small
// miniature turntable 888530159); the 38 preserved rails within 110 m of the turntable (radial
// stall tracks included); Sand & Coaling Tower 1086987729; Steam Whistle Water Tower 1326085345
// (17 m, green, black roof); Don Station 183625683 (7 m, hipped) and its annex 1364420914 (8 m,
// pyramidal); 183625682 (brick, gabled, grey roof); CP railcar 1364420922 (3 m); historic
// locomotive / railway car nodes. Wikipedia (Roundhouse Park): 32 bay doors on the inner rounded
// facade, brick and glazing, wooden bay doors, 120 ft (37 m) turntable, built 1929–1931.
// ESTIMATED: wall (7.2 m) and roof heights and the clerestory monitor (12 m in, 3 m wide), door proportions, window rhythm,
// the coaling tower's height (none in OSM), the exhibits' shapes (OSM gives positions only, not
// which engine or car: drawn as plain, unbranded volumes along their track).
import * as THREE from 'three';
import {Batch,mat,faces,prism,lathe} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';

const M={
  brick:mat('brick-red',0x8e4a36,{roughness:.92}),
  trim:mat('stone-trim',0xc8bfae,{roughness:.88}),
  roof:mat('roof-tar',0x7f7b74,{roughness:.95,side:THREE.DoubleSide}),
  clerestory:mat('clerestory-glass',0x3f5562,{roughness:.15,metalness:.3,side:THREE.DoubleSide}),
  door:mat('bay-door-wood',0x6d3b26,{roughness:.8}),
  doorGlass:mat('door-glass',0x2f3c44,{roughness:.2,metalness:.3}),
  pit:mat('turntable-pit',0x8f8a80,{roughness:.95}),
  steel:mat('girder-steel',0x2e3236,{roughness:.6,metalness:.5}),
  rail:mat('rail-steel',0x6e6a66,{roughness:.45,metalness:.7}),
  tie:mat('rail-ties',0x4a3b2e,{roughness:.95}),
  concrete:mat('coaling-concrete',0xa8a397,{roughness:.9}),
  green:mat('water-tower-green',0x3d6b46,{roughness:.7}),
  black:mat('water-tower-roof',0x1e2022,{roughness:.8}),
  station:mat('station-wood',0xc9b48a,{roughness:.85}),
  stationRoof:mat('station-roof',0x5a3f33,{roughness:.9}),
  engine:mat('engine-black',0x1c1d1f,{roughness:.6,metalness:.4}),
  car:mat('car-maroon',0x5a2420,{roughness:.7,metalness:.2}),
};
const ring=(l,pts)=>pts.slice(0,-1).map(p=>toLandmark(l,p));
const line=(l,pts)=>pts.map(p=>toLandmark(l,p));
const centroid=r=>r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0]);
const rotY=a=>new THREE.Matrix4().makeRotationY(a);
const at=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);

export function buildRoundhouse(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near';
  const turntable=l.extras.find(e=>e.osmId===179490240);
  const tt=ring(l,turntable.points),C=centroid(tt),R=tt.reduce((s,p)=>s+Math.hypot(p[0]-C[0],p[1]-C[1]),0)/tt.length;
  // Polar extent of the OSM outline around the turntable: inner/outer radius and angular span.
  const out=ring(l,l.points).map(([x,z])=>({r:Math.hypot(x-C[0],z-C[1]),a:Math.atan2(z-C[1],x-C[0])}));
  const mean=Math.atan2(out.reduce((s,p)=>s+Math.sin(p.a),0),out.reduce((s,p)=>s+Math.cos(p.a),0));
  const rel=out.map(p=>({...p,d:Math.atan2(Math.sin(p.a-mean),Math.cos(p.a-mean))}));
  const a0=mean+Math.min(...rel.map(p=>p.d)),a1=mean+Math.max(...rel.map(p=>p.d));
  const sorted=rel.map(p=>p.r).sort((a,b)=>a-b),rIn=sorted[Math.floor(sorted.length*.08)],rOut=sorted[Math.floor(sorted.length*.92)];
  // The building on its OSM outline (revisão 2026-12-10): the earlier idealised annulus used one
  // outer radius for the whole arc, but the outline is 72–103 m from the turntable, so the walls
  // stood off the real footprint, the roof overhung the park and the windows floated on the grass.
  const BAYS=32,wallH=7.2,roofY=7.6,P=(r,a,y)=>[C[0]+Math.cos(a)*r,y,C[1]+Math.sin(a)*r];
  const area=r=>r.reduce((acc,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return acc+(x*v-u*z);},0)/2;
  const inPoly=([x,z],r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
  let outline=ring(l,l.points).filter((p,i,r)=>i===0||Math.hypot(p[0]-r[i-1][0],p[1]-r[i-1][1])>.05);
  if(area(outline)<0)outline=outline.slice().reverse();
  B.add(M.brick,prism(outline,0,wallH,{top:false}));
  B.add(M.trim,prism(outline,wallH,wallH+.3,{top:false}));
  B.add(M.roof,prism(outline,wallH+.3,roofY,{top:true}));
  // Clerestory monitor along the arc (ESTIMATED: 12 m in from the inner facade, 3 m wide, 1.8 m
  // high), only where it lies over the roof.
  const rM=rIn+12,steps=near?128:48,mon={glass:[],roof:[]};
  for(let i=0;i<steps;i++){
    const t0=a0+(a1-a0)*i/steps,t1=a0+(a1-a0)*(i+1)/steps;
    const inside=[rM-2.5,rM+2.5].every(r=>[t0,t1].every(t=>inPoly([C[0]+Math.cos(t)*r,C[1]+Math.sin(t)*r],outline)));if(!inside)continue;
    const y0=roofY,y1=roofY+1.8,ri=rM-1.5,ro=rM+1.5;
    mon.glass.push([P(ri,t1,y0),P(ri,t0,y0),P(ri,t0,y1),P(ri,t1,y1)],[P(ro,t0,y0),P(ro,t1,y0),P(ro,t1,y1),P(ro,t0,y1)]);
    mon.roof.push([P(ri-.3,t0,y1),P(ri-.3,t1,y1),P(ro+.3,t1,y1+.25),P(ro+.3,t0,y1+.25)].reverse());
  }
  if(mon.glass.length){B.add(M.clerestory,faces(mon.glass));B.add(M.roof,faces(mon.roof));}
  // Facades: the edges facing the turntable carry the 32 bay doors; the others a row of windows.
  const edges=outline.map((p,i)=>{const q=outline[(i+1)%outline.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);
    const mid=[(p[0]+q[0])/2,(p[1]+q[1])/2],out=[(q[1]-p[1])/L,-(q[0]-p[0])/L]; // ccw ring: right-hand normal points out
    return {p,q,L,a:Math.atan2(q[1]-p[1],q[0]-p[0]),out,inner:Math.hypot(mid[0]-C[0],mid[1]-C[1])<rIn+6};});
  const place=(e,d,off)=>[e.p[0]+(e.q[0]-e.p[0])*d/e.L+e.out[0]*off,e.p[1]+(e.q[1]-e.p[1])*d/e.L+e.out[1]*off];
  const inner=edges.filter(e=>e.inner&&e.L>.3),innerL=inner.reduce((acc,e)=>acc+e.L,0),bay=innerL/BAYS;
  if(near){
    const door=new THREE.BoxGeometry(bay*.7,5,.3);door.translate(0,2.5+.6,0);
    const pane=new THREE.BoxGeometry(bay*.6,1.2,.3);pane.translate(0,6.2,0);
    let k=0,acc=0;
    for(let b=0;b<BAYS;b++){
      const d=(b+.5)*bay;while(k<inner.length-1&&acc+inner[k].L<d){acc+=inner[k].L;k++;}
      const e=inner[k],[x,z]=place(e,Math.min(e.L,d-acc),.1),m=at(x,0,z).multiply(rotY(-e.a));
      B.add(M.door,door,m);B.add(M.doorGlass,pane,m);
    }
    const win=new THREE.BoxGeometry(1.6,2.4,.3);win.translate(0,3.6,0);
    for(const e of edges)if(!e.inner&&e.L>=3)for(let d=2.25;d<=e.L-1;d+=4.5){const [x,z]=place(e,d,.1);B.add(M.clerestory,win,at(x,0,z).multiply(rotY(-e.a)));}
  }
  // Turntable: concrete pit ring, the girder bridge with rails, centre pivot.
  B.add(M.pit,lathe([[R+.4,0],[R+.4,.25],[R,.25],[R,-1.1],[0,-1.1]],near?72:24));
  const bridgeA=a0+(a1-a0)*.5;const bridge=new THREE.BoxGeometry(R*2-.6,.9,3.2);bridge.translate(0,-.2,0);
  B.add(M.steel,bridge,at(C[0],0,C[1]).multiply(rotY(-bridgeA)));
  const rails=[];
  // Preserved rails (OSM): two rails at standard gauge and ties every 1.2 m.
  const railBox=new THREE.BoxGeometry(1,.16,.08),tieBox=new THREE.BoxGeometry(.24,.14,2.5);
  const tracks=l.extras.filter(e=>e.tags?.railway==='rail').map(e=>line(l,e.points));
  tracks.push([[C[0]-Math.cos(bridgeA)*(R-.4),C[1]-Math.sin(bridgeA)*(R-.4)],[C[0]+Math.cos(bridgeA)*(R-.4),C[1]+Math.sin(bridgeA)*(R-.4)]]);
  for(const pts of tracks)for(let i=1;i<pts.length;i++){
    const p=pts[i-1],q=pts[i],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.05)continue;
    const a=Math.atan2(q[1]-p[1],q[0]-p[0]),mid=[(p[0]+q[0])/2,(p[1]+q[1])/2],n=[-Math.sin(a),Math.cos(a)];
    {const k=Math.max(1,Math.ceil(L/3));for(let j=0;j<k;j++){const t=(j+.5)/k,mx=p[0]+(q[0]-p[0])*t,mz=p[1]+(q[1]-p[1])*t;
      for(const s of [-.7175,.7175])B.add(M.rail,railBox,at(mx+n[0]*s,ground(mx,mz)+.2,mz+n[1]*s).multiply(rotY(-a)).multiply(new THREE.Matrix4().makeScale(L/k+.02,1,1)));}}
    if(near)for(let d=.6;d<L;d+=1.2){const tx=p[0]+(q[0]-p[0])*d/L,tz=p[1]+(q[1]-p[1])*d/L;B.add(M.tie,tieBox,at(tx,ground(tx,tz)+.07,tz).multiply(rotY(-a)));}
    rails.push({p,q,a});
  }
  // Other park structures from their OSM outlines.
  // Each structure stands on the lowest HRDEM ground under its own outline (the park is not level:
  // Don Station and Cabin D are 120 m from the roundhouse's base).
  for(const e of l.extras){
    if(e.tags?.railway)continue;
    const r=ring(l,e.points),h=Number(e.tags.height)||null,g=Math.min(...r.map(p=>ground(...p)));
    const lift=new THREE.Matrix4().makeTranslation(0,g,0),add=(m,geo,mat4=null)=>B.add(m,geo,mat4?lift.clone().multiply(mat4):lift);
    if(e.tags.man_made==='water_tower'){
      const c=centroid(r),rad=Math.max(1.5,Math.sqrt(r.reduce((s,p)=>s+Math.hypot(p[0]-c[0],p[1]-c[1]),0)/r.length)**2/1.2);
      const H=h??17,leg=new THREE.CylinderGeometry(.18,.22,H*.55,6);leg.deleteAttribute('uv');
      for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;B.add(M.steel,leg,at(c[0]+Math.cos(a)*rad*.8,g+H*.275,c[1]+Math.sin(a)*rad*.8));}
      B.add(M.green,lathe([[0,H*.55],[rad,H*.55],[rad,H*.86],[0,H*.86]],near?24:10),at(c[0],g,c[1]));
      B.add(M.black,lathe([[rad*1.05,H*.86],[0,H]],near?24:10),at(c[0],g,c[1]));
      continue;
    }
    if(/Coaling/.test(e.tags.name??'')){add(M.concrete,prism(r,0,24));add(M.roof,prism(r,24,24.6));continue;}
    if(e.tags.building==='transportation'){
      // A preserved railcar (OSM building=transportation, 3 m): a car body along the outline's long
      // axis on two trucks, flat roof; not a house with a pitched roof.
      const c=centroid(r);let best=0,axis=[1,0];
      for(let i=0;i<r.length;i++){const q=r[(i+1)%r.length],L=Math.hypot(q[0]-r[i][0],q[1]-r[i][1]);if(L>best){best=L;axis=[(q[0]-r[i][0])/L,(q[1]-r[i][1])/L];}}
      const proj=(p,v)=>p[0]*v[0]+p[1]*v[1],nrm=[-axis[1],axis[0]];
      const len=Math.max(...r.map(p=>proj(p,axis)))-Math.min(...r.map(p=>proj(p,axis))),wid=Math.min(3.2,Math.max(...r.map(p=>proj(p,nrm)))-Math.min(...r.map(p=>proj(p,nrm))));
      const m=at(c[0],g,c[1]).multiply(rotY(-Math.atan2(axis[1],axis[0]))),H3=h??3.9;
      const body=new THREE.BoxGeometry(len,H3-1.1,wid);body.translate(0,1.1+(H3-1.1)/2,0);B.add(M.car,body,m);
      const roof=new THREE.BoxGeometry(len+.2,.18,wid+.15);roof.translate(0,H3+.09,0);B.add(M.black,roof,m);
      for(const s of [-.36,.36]){const truck=new THREE.BoxGeometry(2.6,.8,wid*.8);truck.translate(s*len,.5,0);B.add(M.engine,truck,m);}
      continue;
    }
    const H=h??(e.tags['building:levels']?Number(e.tags['building:levels'])*4.2:4.5);
    const material=e.tags.building==='train_station'||e.tags['building:part']?M.station:M.brick;
    add(material,prism(r,0,H*.72,{top:false}));
    // Pitched roof as a low pyramid over the outline (hipped/gabled/pyramidal all read alike here).
    const c=centroid(r);add(M.stationRoof,faces(r.map((p,i)=>{const q=r[(i+1)%r.length];return [[p[0],H*.72,p[1]],[q[0],H*.72,q[1]],[c[0],H,c[1]]];})));
  }
  // Historic exhibits at their OSM nodes, aligned with the nearest preserved rail.
  if(near)for(const f of l.features){
    const [x,z]=toLandmark(l,f.point);let best=null;
    for(const r of rails){const dx=r.q[0]-r.p[0],dz=r.q[1]-r.p[1],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-r.p[0])*dx+(z-r.p[1])*dz)/L2));
      const d=Math.hypot(r.p[0]+dx*t-x,r.p[1]+dz*t-z);if(!best||d<best.d)best={d,a:r.a,x:r.p[0]+dx*t,z:r.p[1]+dz*t};}
    const a=best&&best.d<6?best.a:0,px=best&&best.d<6?best.x:x,pz=best&&best.d<6?best.z:z,m=at(px,ground(px,pz)+.36,pz).multiply(rotY(-a));
    if(f.tags.historic==='locomotive'){
      const frame=new THREE.BoxGeometry(18,1.2,3);frame.translate(0,1,0);B.add(M.engine,frame,m);
      const boiler=new THREE.CylinderGeometry(1.1,1.1,11,14);boiler.deleteAttribute('uv');boiler.rotateZ(Math.PI/2);boiler.translate(2.2,2.7,0);B.add(M.engine,boiler,m);
      const cab=new THREE.BoxGeometry(3.4,3.2,3.1);cab.translate(-5.2,3.1,0);B.add(M.engine,cab,m);
    }else{const body=new THREE.BoxGeometry(17,3,3);body.translate(0,2.4,0);B.add(M.car,body,m);}
  }
  const root=new THREE.Group();root.name=`landmark:roundhouse:${detail}`;
  for(const mesh of B.meshes('roundhouse'))root.add(mesh);
  root.userData={landmark:'roundhouse',osmId:l.osmId,detail,spec:'0043',bays:BAYS,turntableRadius:R};
  return root;
}
