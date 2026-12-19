// Line 5 Condos, 117 Broadway Ave (north tower, the landmark) and 127 Broadway Ave (south tower) (docs/specs/0079).
// Frame: src/landmark-frame.js (outline 1475933552). Layout shared with the runtime: src/broadway-117.js.
// SOURCES: OSM outlines 1475933552 (117) and 1475933553 (127), townhouses 1475933554–7 (119–125 Broadway Ave),
// landuse 1475933551 ("Line 5 Condos"); UrbanToronto (project database: 2 buildings, maximum 113.99 m / 39 storeys;
// 2024 construction updates: the north tower's podium streetwall on Broadway, glass balcony rails up to the podium
// top, painted concrete soffits); National Post (2018) and Design Lines: a dark facade, charcoal perforated metal,
// zigzagging "basket weave" balconies and warm wood-look accents; developer listings: grade townhomes.
// ESTIMATED: tower plates inside the podiums, the podium height (8 storeys, 25.6 m), the south tower at 110 m,
// bay widths, the balcony rhythm, the lobby and the furniture. Original geometry, no textures, no signage text,
// no interior, no people.
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {broadwayLayout,HEIGHTS,inPoly,lineDist} from '../../src/broadway-117.js';

const M={
  glass:mat('glass',0x34434c,{roughness:.12,metalness:.15,side:THREE.DoubleSide}),
  glassLit:mat('lobby-glow',0xd8c39a,{roughness:.6,emissive:0x5a4a2c,side:THREE.DoubleSide}),
  core:mat('core',0x1d2226,{roughness:.9}),
  charcoal:mat('charcoal-metal',0x2c2f32,{roughness:.6,metalness:.15,side:THREE.DoubleSide}),
  perforated:mat('perforated-metal',0x3b3f43,{roughness:.75,metalness:.12,side:THREE.DoubleSide}),
  soffit:mat('painted-soffit',0xe8e6e0,{roughness:.8}),
  rail:mat('glass-rail',0x5a6b72,{roughness:.1,metalness:.1,transparent:true,opacity:.62,side:THREE.DoubleSide}),
  timber:mat('wood-look',0xa8703f,{roughness:.7}),
  brick:mat('townhouse-brick',0x3a3534,{roughness:.9}),
  door:mat('townhouse-door',0x7a4a2a,{roughness:.6}),
  roof:mat('roof',0x8f8c86,{roughness:.95}),
  stone:mat('stoop-stone',0xb8b2a6,{roughness:.9}),
  paver:mat('pavers',0xb7b2a6,{roughness:.9}),
  apron:mat('paver-border',0xa7a39a,{roughness:.9}),
  lawn:mat('lawn',0x6f9846,{roughness:1}),
  soil:mat('mulch',0x5a4636,{roughness:1}),
  planting:mat('planting',0x5f8a3e,{roughness:1}),
  metal:mat('dark-metal',0x34373a,{roughness:.5,metalness:.15}),
};
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const BOX=new THREE.BoxGeometry(1,1,1);
function ringEdges(r){
  const sign=area(r)>0?1:-1;
  return r.map((a,i)=>{const b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/L,(b[1]-a[1])/L];return {a,b,L,d,n:[d[1]*sign,-d[0]*sign]};}).filter(e=>e.L>.3);
}
// A box along the wall a→b: `t` m along, `w` wide, `h` tall from y0, its front `out` m proud of the wall, `depth` deep.
function wallBox(B,material,e,t,w,y0,h,out,depth){
  const x=e.a[0]+e.d[0]*t+e.n[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.n[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}
// A flat quad on the wall's plane (or `out` m in front of it), from t0 to t1 along and y0 to y1.
function wallQuad(B,material,e,t0,t1,y0,y1,out=0){
  const p=t=>[e.a[0]+e.d[0]*t+e.n[0]*out,e.a[1]+e.d[1]*t+e.n[1]*out],a=p(t0),b=p(t1);
  B.add(material,faces([[[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]].reverse()]));
}
function inset(r,d){
  const E=ringEdges(r);
  return r.map((p,i)=>{const n1=E[(i+E.length-1)%E.length].n,n2=E[i].n,k=1+n1[0]*n2[0]+n1[1]*n2[1];
    return [p[0]-d*(n1[0]+n2[0])/Math.max(.2,k),p[1]-d*(n1[1]+n2[1])/Math.max(.2,k)];});
}
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const ST=HEIGHTS.storey,GROUND=5;

// Podium wall from y0 (its base) to the podium top: a glazed ground floor (except the spans in `skip`, drawn by
// the lobby and the townhouses), then floors of glass behind white slab edges, with charcoal perforated-metal
// panels in a shifting pattern and glass balcony rails up to the top (the podium's amenity terrace).
function podiumWall(B,e,y0,top,seed,skip=[]){
  const free=t=>!skip.some(([s0,s1])=>t>s0-.2&&t<s1+.2);
  const spans=[];let s=0;for(const [s0,s1] of [...skip].sort((a,b)=>a[0]-b[0])){if(s0>s)spans.push([s,s0]);s=Math.max(s,s1);}if(s<e.L)spans.push([s,e.L]);
  for(const [t0,t1] of spans){if(t1-t0<.3)continue;
    wallQuad(B,M.glass,e,t0,t1,y0,y0+GROUND-.4);
    const n=Math.max(1,Math.round((t1-t0)/1.6));for(let i=1;i<n;i++)wallBox(B,M.charcoal,e,t0+i*(t1-t0)/n,.08,y0,GROUND-.4,.06,.08);
    // Wood-look slats on the piers at the span ends (the warm accents at street level).
    for(const t of [t0+.4,t1-.4])if(t>.3&&t<e.L-.3)wallBox(B,M.timber,e,t,.8,y0,GROUND-.4,.12,.14);}
  wallBox(B,M.charcoal,e,e.L/2,e.L,y0+GROUND-.4,.4,.2,.3);
  wallQuad(B,M.glass,e,0,e.L,y0+GROUND,top);
  const bays=Math.max(1,Math.round(e.L/3.6)),bw=e.L/bays;
  let f=0;
  for(let y=y0+GROUND;y<top-.5;y+=ST,f++){
    wallBox(B,M.soffit,e,e.L/2,e.L,y-.12,.26,.3,.36);                      // painted slab edge
    for(let i=0;i<bays;i++){const k=hash(seed*13+i*5+f*3);
      if(k<.38)wallQuad(B,M.perforated,e,i*bw+.1,(i+1)*bw-.1,y+.15,y+ST-.15,.12); // perforated metal panel
      else if(k>.8)wallBox(B,M.rail,e,(i+.5)*bw,bw-.3,y+.14,1.05,.32,.03);   // a glass Juliet rail
    }
  }
  for(let i=0;i<=bays;i++)wallBox(B,M.charcoal,e,i*bw,.35,y0+GROUND,top-y0-GROUND,.25,.3);   // charcoal mullion fins
  wallBox(B,M.soffit,e,e.L/2,e.L+.3,top-.3,.4,.32,.5);                     // podium top edge
  wallBox(B,M.rail,e,e.L/2,e.L,top+.1,1.1,.3,.03);                          // terrace rail
}

// Tower wall: glass, a charcoal spandrel at every slab, and the zigzag ("basket weave") balconies: slabs two bays
// long that step one bay along every floor, white edges and soffits, glass rails.
function towerWall(B,e,y0,top,seed){
  wallQuad(B,M.glass,e,0,e.L,y0,top);
  const bays=Math.max(2,Math.round(e.L/3.3)),bw=e.L/bays;
  let f=0;
  for(let y=y0;y<top-1;y+=ST,f++){
    wallQuad(B,M.charcoal,e,0,e.L,y-.3,y+.2,.04);                         // spandrel at the slab
    // The zigzag: a slab every three bays, shifted by one bay on each floor, back and forth.
    const phase=[0,1,2,1][f%4];
    for(let i=phase;i+2<=bays;i+=3){
      const t=(i+1)*bw,w=2*bw-.15;
      slab(B,e,t-w/2,t+w/2,y-.1,y+.14,1.55);                                // slab (painted edge and soffit)
      wallQuad(B,M.rail,e,t-w/2,t+w/2,y+.14,y+1.2,1.5);                     // front rail
    }
  }
  // Vertical charcoal fins at the bay lines (perforated metal on every third).
  for(let i=1;i<bays;i++)wallBox(B,i%3?M.charcoal:M.perforated,e,i*bw,i%3?.08:.45,y0,top-y0,i%3?.06:.2,i%3?.06:.2);
  wallBox(B,M.charcoal,e,e.L/2,e.L,top-.9,.9,.12,.2);
}
// A balcony slab: its top, its soffit and its front edge (the ends are too thin to matter at this scale).
function slab(B,e,t0,t1,y0,y1,out){
  const p=(t,o)=>[e.a[0]+e.d[0]*t+e.n[0]*o,e.a[1]+e.d[1]*t+e.n[1]*o],a=p(t0,0),b=p(t1,0),c=p(t1,out),d=p(t0,out);
  B.add(M.soffit,faces([[[a[0],y1,a[1]],[d[0],y1,d[1]],[c[0],y1,c[1]],[b[0],y1,b[1]]],[[a[0],y0,a[1]],[b[0],y0,b[1]],[c[0],y0,c[1]],[d[0],y0,d[1]]],
    [[d[0],y0,d[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[d[0],y1,d[1]]]]));
}
function cornerPosts(B,r,y0,y1){
  const E=ringEdges(r);
  r.forEach((p,i)=>{const a=E[(i+E.length-1)%E.length],b=E[i],o=[(a.n[0]+b.n[0])*.18,(a.n[1]+b.n[1])*.18];
    B.add(M.charcoal,BOX,new THREE.Matrix4().makeTranslation(p[0]+o[0],(y0+y1)/2,p[1]+o[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b.d[1],b.d[0]))).multiply(new THREE.Matrix4().makeScale(.9,y1-y0,.9)));});
}

function building(B,{podium,tower,base,h,seed,near,skip=()=>[]}){
  B.add(M.charcoal,prism(podium,base-4,base,{top:false}));                  // plinth under the low side's ground
  if(!near){B.add(M.charcoal,prism(podium,base,h.podium));B.add(M.glass,prism(tower,h.podium,h.top));B.add(M.perforated,prism(inset(tower,1),h.top,h.top+h.crown));return;}
  ringEdges(podium).forEach((e,k)=>podiumWall(B,e,base,h.podium,seed*7+k,skip(e)));
  B.add(M.core,prism(inset(podium,.25),base,h.podium-.05,{top:false}));
  B.add(M.roof,prism(podium,h.podium-.05,h.podium,{top:true}));
  cornerPosts(B,podium,base,h.podium);
  ringEdges(tower).forEach((e,k)=>towerWall(B,e,h.podium,h.top,seed*11+k));
  B.add(M.core,prism(inset(tower,.25),h.podium,h.top-.05,{top:false}));
  B.add(M.roof,prism(tower,h.top-.05,h.top,{top:true}));
  cornerPosts(B,tower,h.podium,h.top);
  // Mechanical penthouse behind a perforated-metal screen.
  const crown=inset(tower,1.2);B.add(M.perforated,prism(crown,h.top,h.top+h.crown,{top:false}));B.add(M.roof,prism(inset(crown,.1),h.top+h.crown-.1,h.top+h.crown,{top:true}));
  for(const e of ringEdges(crown)){const n=Math.max(1,Math.round(e.L/1.5));for(let i=0;i<=n;i++)wallBox(B,M.charcoal,e,i*e.L/n,.12,h.top,h.crown,.08,.12);}
}

const lowest=(ring,ground)=>Math.min(...ring.map(p=>ground(...p)));
function cellsIn(ground,ring,test,lift=.03){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),out=[];
  for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x++)for(let z=Math.floor(Math.min(...zs));z<Math.max(...zs);z++){
    const c=[x+.5,z+.5];if(!test(c))continue;out.push([[x,z],[x+1,z],[x+1,z+1],[x,z+1]].map(([px,pz])=>[px,ground(px,pz)+lift,pz]).reverse());}
  return faces(out);
}

export function buildBroadway117(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near',L=broadwayLayout(l),P=p=>toLandmark(l,p),loc=r=>r.map(P);
  const north=loc(L.north),south=loc(L.south),northTower=loc(L.northTower),southTower=loc(L.southTower);
  const bw=ringEdges(north).find(e=>{const m=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],q=P(L.broadway.mid);return Math.hypot(m[0]-q[0],m[1]-q[1])<.5;});
  // Along the Broadway edge: the generator's edge may run either way; convert the layout's s (from the west end).
  const sOf=s=>bw&&bw.d[0]>0?s:(bw?bw.L-s:s);
  const same=e=>bw&&Math.hypot(e.a[0]-bw.a[0],e.a[1]-bw.a[1])<.01&&Math.hypot(e.b[0]-bw.b[0],e.b[1]-bw.b[1])<.01;
  const skip=e=>same(e)?[[L.lobby.s-L.lobby.width/2,L.lobby.s+L.lobby.width/2],...L.townhouses.map(t=>[t.s-t.width/2,t.s+t.width/2])].map(([a,b])=>[sOf(a),sOf(b)].sort((x,y)=>x-y)):[];
  building(B,{podium:north,tower:northTower,base:0,h:HEIGHTS.north,seed:1,near,skip});
  if(south.length){const base=lowest(south,ground);building(B,{podium:south,tower:southTower,base,h:{...HEIGHTS.south,podium:HEIGHTS.south.podium+base,top:HEIGHTS.south.top+base},seed:2,near});}
  if(near&&bw){
    // The lobby: double-height warm-lit glazing under a deep wood-look canopy, framed in charcoal.
    const t=sOf(L.lobby.s),w=L.lobby.width;
    wallQuad(B,M.glassLit,bw,t-w/2,t+w/2,0,7,-.12);
    for(let i=0;i<=6;i++)wallBox(B,M.charcoal,bw,t-w/2+i*w/6,.1,0,7,-.02,.1);
    wallBox(B,M.charcoal,bw,t,w+.8,7,.6,.1,.6);
    wallBox(B,M.charcoal,bw,t,w+2,4.4,.35,3,3.2);                           // canopy
    wallBox(B,M.timber,bw,t,w+1.8,4.32,.06,2.95,3.1);                        // its wood-look soffit
    // Townhouses: two storeys of dark brick with a wood door, a tall window and a stone stoop each.
    for(const th of L.townhouses){const c=sOf(th.s),hw=th.width/2;
      wallBox(B,M.brick,bw,c,th.width-.2,0,GROUND*1.25,.05,.3);
      wallBox(B,M.door,bw,c-hw*.45,1.1,.6,2.3,.1,.1);
      wallQuad(B,M.glass,bw,c-hw*.1,c+hw*.8,1.1,2.9,.11);wallQuad(B,M.glass,bw,c-hw*.8,c+hw*.8,3.6,5.6,.11);
      wallBox(B,M.charcoal,bw,c,th.width,GROUND*1.25,.25,.15,.35);
      const g=ground(...P(th.door));
      for(let k=0;k<3;k++)wallBox(B,M.stone,bw,c-hw*.45,1.6,0,.2+k*.2,1.4-k*.4,.4);
      wallBox(B,M.metal,bw,c-hw*.45+.85,.05,.2,1,1.2,1.2);
      wallBox(B,M.soil,bw,c+hw*.45,th.width*.45,0,.45,1.2,1.1);wallBox(B,M.planting,bw,c+hw*.45,th.width*.42,.45,.12,1.15,1);
      void g;}
    // Forecourt paving between the streetwall and the sidewalk, clear of the east driveway.
    const drive=loc(L.drive),lane=loc(L.lane),d=bw.d[0]>0?bw.d:[-bw.d[0],-bw.d[1]],o=bw.d[0]>0?bw.a:bw.b;
    const band=c=>{const s=(c[0]-o[0])*d[0]+(c[1]-o[1])*d[1],out=(c[0]-o[0])*bw.n[0]+(c[1]-o[1])*bw.n[1];return s>-3&&s<bw.L+1&&out>0&&out<5.6&&lineDist(c,drive)>3.2&&lineDist(c,lane)>2.8;};
    const far=[o[0]+d[0]*(bw.L+2),o[1]+d[1]*(bw.L+2)],near0=[o[0]-d[0]*4,o[1]-d[1]*4];
    B.add(M.paver,cellsIn(ground,[near0,far,[far[0]+bw.n[0]*7,far[1]+bw.n[1]*7],[near0[0]+bw.n[0]*7,near0[1]+bw.n[1]*7]],band,.06));
    // The driveway apron where it crosses the Broadway sidewalk (the curb cut), a lighter band of concrete.
    if(drive.length>1){const a=drive[0],b=drive[1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/len,(b[1]-a[1])/len],c=[a[0]+u[0]*6,a[1]+u[1]*6];
      B.add(M.apron,BOX,new THREE.Matrix4().makeTranslation(c[0],ground(...c)+.04,c[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(u[1],u[0]))).multiply(new THREE.Matrix4().makeScale(6,.04,5.4)));}
    // Planters and benches flanking the lobby, a bike rack by the side yard.
    const yawB=-Math.atan2(d[1],d[0]),put=(m,p,y,s,yaw=yawB)=>B.add(m,BOX,new THREE.Matrix4().makeTranslation(p[0],y,p[1]).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s)));
    for(const p of L.planters){const c=P(p.at),g=ground(...c);put(M.charcoal,c,g+.35,[p.size[0],.7,p.size[1]]);put(M.planting,c,g+.72,[p.size[0]-.2,.08,p.size[1]-.2]);
      for(const k of [-1,0,1])B.add(M.planting,new THREE.IcosahedronGeometry(.42,0),new THREE.Matrix4().makeTranslation(c[0]+d[0]*k*1.1,g+.95,c[1]+d[1]*k*1.1));}
    for(const b of L.benches){const c=P(b.at),g=ground(...c);put(M.timber,c,g+.45,[2,.08,.5]);for(const k of [-.8,.8])put(M.metal,[c[0]+d[0]*k,c[1]+d[1]*k],g+.22,[.06,.44,.45]);}
    {const c=P(L.bikeRack.at),g=ground(...c);for(let k=-2;k<=2;k++){const q=[c[0]+d[0]*k*.8,c[1]+d[1]*k*.8];
      B.add(M.metal,new THREE.TorusGeometry(.4,.03,4,10,Math.PI),new THREE.Matrix4().makeTranslation(q[0],g,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawB+Math.PI/2)));}}
    // The side yard (the finished building site): lawn, a paved walk along the towers' west faces.
    const yard=loc(L.yard);
    if(yard.length){
      const inside=c=>inPoly(c,yard)&&!inPoly(c,north)&&!inPoly(c,south)&&lineDist(c,lane)>2.8;
      const edgeD=(c,r)=>Math.min(...r.map((a,i)=>{const b=r[(i+1)%r.length];return lineDist(c,[a,b]);}));
      B.add(M.paver,cellsIn(ground,yard,c=>inside(c)&&(edgeD(c,north)<2.4||(south.length&&edgeD(c,south)<2.4)),.06));
      B.add(M.lawn,cellsIn(ground,yard,c=>inside(c)&&!(edgeD(c,north)<2.4||(south.length&&edgeD(c,south)<2.4)),.05));
    }
  }
  const root=new THREE.Group();root.name=`landmark:117-broadway:${detail}`;
  for(const mesh of B.meshes('117-broadway'))root.add(mesh);
  root.userData={landmark:'117-broadway',osmId:l.osmId,detail,spec:'0079'};
  return root;
}
