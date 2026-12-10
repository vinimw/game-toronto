// John Street Roundhouse and Roundhouse Park (docs/specs/0043, fase D). Frame: src/landmark-frame.js
// (outline 24008403).
// SOURCES: OSM outline 24008403 (roundhouse, brick, 1 level); turntable 179490240 (and the small
// miniature turntable 888530159); the 38 preserved rails within 110 m of the turntable (radial
// stall tracks included); Sand & Coaling Tower 1086987729; Steam Whistle Water Tower 1326085345
// (17 m, green, black roof); Don Station 183625683 (7 m, hipped) and its annex 1364420914 (8 m,
// pyramidal); 183625682 (brick, gabled, grey roof); CP railcar 1364420922 (3 m); historic
// locomotive / railway car nodes. Wikipedia (Roundhouse Park): 32 bay doors on the inner rounded
// facade, brick and glazing, wooden bay doors, 120 ft (37 m) turntable, built 1929–1931.
// ESTIMATED: wall and roof heights and the clerestory profile, door proportions, window rhythm,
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

export function buildRoundhouse(l,detail='near'){
  const B=new Batch(),near=detail==='near';
  const turntable=l.extras.find(e=>e.osmId===179490240);
  const tt=ring(l,turntable.points),C=centroid(tt),R=tt.reduce((s,p)=>s+Math.hypot(p[0]-C[0],p[1]-C[1]),0)/tt.length;
  // Polar extent of the OSM outline around the turntable: inner/outer radius and angular span.
  const out=ring(l,l.points).map(([x,z])=>({r:Math.hypot(x-C[0],z-C[1]),a:Math.atan2(z-C[1],x-C[0])}));
  const mean=Math.atan2(out.reduce((s,p)=>s+Math.sin(p.a),0),out.reduce((s,p)=>s+Math.cos(p.a),0));
  const rel=out.map(p=>({...p,d:Math.atan2(Math.sin(p.a-mean),Math.cos(p.a-mean))}));
  const a0=mean+Math.min(...rel.map(p=>p.d)),a1=mean+Math.max(...rel.map(p=>p.d));
  const sorted=rel.map(p=>p.r).sort((a,b)=>a-b),rIn=sorted[Math.floor(sorted.length*.08)],rOut=sorted[Math.floor(sorted.length*.92)];
  const BAYS=32,seg=near?BAYS*4:BAYS;
  const P=(r,a,y)=>[C[0]+Math.cos(a)*r,y,C[1]+Math.sin(a)*r];
  const wallIn=7.2,ridge=10.2,wallOut=7.8,rRidge=rIn+(rOut-rIn)*.42;
  const quads={brick:[],roof:[],clere:[],trim:[]};
  for(let i=0;i<seg;i++){
    const t0=a0+(a1-a0)*i/seg,t1=a0+(a1-a0)*(i+1)/seg;
    quads.brick.push([P(rOut,t0,0),P(rOut,t1,0),P(rOut,t1,wallOut),P(rOut,t0,wallOut)]);      // outer wall
    quads.trim.push([P(rIn,t1,0),P(rIn,t0,0),P(rIn,t0,.6),P(rIn,t1,.6)]);                   // inner plinth
    quads.brick.push([P(rIn,t1,5.6),P(rIn,t0,5.6),P(rIn,t0,wallIn),P(rIn,t1,wallIn)]);        // inner wall above the doors
    quads.roof.push([P(rIn,t0,wallIn),P(rIn,t1,wallIn),P(rRidge,t1,ridge-1.2),P(rRidge,t0,ridge-1.2)]);
    quads.clere.push([P(rRidge,t0,ridge-1.2),P(rRidge,t1,ridge-1.2),P(rRidge,t1,ridge),P(rRidge,t0,ridge)]); // clerestory
    quads.roof.push([P(rRidge,t0,ridge),P(rRidge,t1,ridge),P(rOut,t1,wallOut),P(rOut,t0,wallOut)]);
  }
  for(const end of [a0,a1]){const s=end===a0?1:-1;
    quads.brick.push(s>0?[P(rIn,end,0),P(rOut,end,0),P(rOut,end,wallOut),P(rRidge,end,ridge),P(rIn,end,wallIn)]:[P(rOut,end,0),P(rIn,end,0),P(rIn,end,wallIn),P(rRidge,end,ridge),P(rOut,end,wallOut)]);}
  B.add(M.brick,faces(quads.brick));B.add(M.roof,faces(quads.roof));B.add(M.clerestory,faces(quads.clere));B.add(M.trim,faces(quads.trim));
  // 32 bay doors on the inner facade, brick piers between them, and a window row outside.
  for(let b=0;b<BAYS;b++){
    const a=a0+(a1-a0)*(b+.5)/BAYS,w=(a1-a0)/BAYS*rIn;
    const m=at(...P(rIn-.05,a,0)).multiply(rotY(-a+Math.PI/2));
    if(near){
      const door=new THREE.BoxGeometry(w*.72,5,.25);door.translate(0,2.5+.6,0);B.add(M.door,door,m);
      const pane=new THREE.BoxGeometry(w*.6,1.4,.3);pane.translate(0,4.3+.6,0);B.add(M.doorGlass,pane,m);
      const pier=new THREE.BoxGeometry(w*.24,5.6,.6);pier.translate(w*.5,2.8,0);B.add(M.brick,pier,m);
      const win=new THREE.BoxGeometry(w*.5,2.4,.25);const wa=a,mo=at(...P(rOut+.06,wa,0)).multiply(rotY(-wa+Math.PI/2));win.translate(0,3.6,0);B.add(M.clerestory,win,mo);
    }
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
    for(const s of [-.7175,.7175])B.add(M.rail,railBox,at(mid[0]+n[0]*s,.2,mid[1]+n[1]*s).multiply(rotY(-a)).multiply(new THREE.Matrix4().makeScale(L,1,1)));
    if(near)for(let d=.6;d<L;d+=1.2)B.add(M.tie,tieBox,at(p[0]+(q[0]-p[0])*d/L,.07,p[1]+(q[1]-p[1])*d/L).multiply(rotY(-a)));
    rails.push({p,q,a});
  }
  // Other park structures from their OSM outlines.
  for(const e of l.extras){
    if(e.tags?.railway)continue;
    const r=ring(l,e.points),h=Number(e.tags.height)||null;
    if(e.tags.man_made==='water_tower'){
      const c=centroid(r),rad=Math.max(1.5,Math.sqrt(r.reduce((s,p)=>s+Math.hypot(p[0]-c[0],p[1]-c[1]),0)/r.length)**2/1.2);
      const H=h??17,leg=new THREE.CylinderGeometry(.18,.22,H*.55,6);leg.deleteAttribute('uv');
      for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;B.add(M.steel,leg,at(c[0]+Math.cos(a)*rad*.8,H*.275,c[1]+Math.sin(a)*rad*.8));}
      B.add(M.green,lathe([[0,H*.55],[rad,H*.55],[rad,H*.86],[0,H*.86]],near?24:10),at(c[0],0,c[1]));
      B.add(M.black,lathe([[rad*1.05,H*.86],[0,H]],near?24:10),at(c[0],0,c[1]));
      continue;
    }
    if(/Coaling/.test(e.tags.name??'')){B.add(M.concrete,prism(r,0,24));B.add(M.roof,prism(r,24,24.6));continue;}
    const H=h??(e.tags['building:levels']?Number(e.tags['building:levels'])*4.2:4.5);
    const material=e.tags.building==='train_station'||e.tags['building:part']?M.station:e.tags.building==='transportation'?M.car:M.brick;
    B.add(material,prism(r,0,H*.72,{top:false}));
    // Pitched roof as a low pyramid over the outline (hipped/gabled/pyramidal all read alike here).
    const c=centroid(r);B.add(M.stationRoof,faces(r.map((p,i)=>{const q=r[(i+1)%r.length];return [[p[0],H*.72,p[1]],[q[0],H*.72,q[1]],[c[0],H,c[1]]];})));
  }
  // Historic exhibits at their OSM nodes, aligned with the nearest preserved rail.
  if(near)for(const f of l.features){
    const [x,z]=toLandmark(l,f.point);let best=null;
    for(const r of rails){const dx=r.q[0]-r.p[0],dz=r.q[1]-r.p[1],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-r.p[0])*dx+(z-r.p[1])*dz)/L2));
      const d=Math.hypot(r.p[0]+dx*t-x,r.p[1]+dz*t-z);if(!best||d<best.d)best={d,a:r.a,x:r.p[0]+dx*t,z:r.p[1]+dz*t};}
    const a=best&&best.d<6?best.a:0,px=best&&best.d<6?best.x:x,pz=best&&best.d<6?best.z:z,m=at(px,.36,pz).multiply(rotY(-a));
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
