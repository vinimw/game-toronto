// The Parker, 200 Redpath Ave, and the City's park at 100 Broadway Ave (docs/specs/0078).
// Frame: src/landmark-frame.js (outlines 1024709999 and 1555870758).
// SOURCES: OSM outline 1024709999 and parts 1024709997 (podium, 2 levels), 1024709998 (tower,
// 37 levels, 115 m), 1024709996 (crown 115–123 m); UrbanToronto (2021, 2022): 39 storeys, mechanical
// penthouse roof at 123.13 m, "high-contrast facade of precast and glass", black aluminium mullions,
// glazed spandrels, low podium with minimal setbacks, two-storey fitness loft and a rooftop pool; street-
// level reference (Street View 2024/2026, looked at, not copied): cream precast grid with pilasters and
// a band at every floor, two-storey frames, recessed balconies with glass rails, double-height black-framed
// shopfronts, the "200" lobby on Redpath Ave and the café terrace on the Broadway corner.
// Park: OSM 1555870758 (100 Broadway Ave) and the City's 2021 concept (paved plaza, planted mounds with
// sculptural seat walls, water play, seating pebbles, bike racks, trees, bollard and pole lighting).
// ESTIMATED: bay widths, band depths, the balcony pattern, podium height (9 m), the park's inner layout.
// No signage text, no interior, no people.
import * as THREE from 'three';
import {Batch,mat,faces,prism,loft} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {parkerFronts,parkLayout,moundRing} from '../../src/the-parker.js';

const M={
  precast:mat('precast',0xe4dccb,{roughness:.8}),
  precastShade:mat('precast-shade',0xcfc6b4,{roughness:.85}),
  glass:mat('glass',0x3e4c55,{roughness:.12,metalness:.15,side:THREE.DoubleSide}),
  glassDeep:mat('glass-recessed',0x2b353c,{roughness:.2,metalness:.15,side:THREE.DoubleSide}),
  mullion:mat('black-mullion',0x1d1f21,{roughness:.5,metalness:.15}),
  rail:mat('glass-rail',0x50626a,{roughness:.1,metalness:.1,transparent:true,opacity:.72,side:THREE.DoubleSide}),
  core:mat('core',0x1f2528,{roughness:.9}),
  shop:mat('shopfront',0x5d6c72,{roughness:.1,metalness:.1,side:THREE.DoubleSide}),
  lit:mat('lobby-glow',0xd9c7a0,{roughness:.6,emissive:0x5a4a2c}),
  canopy:mat('canopy',0x2a2c2e,{roughness:.6,metalness:.15}),
  roof:mat('roof',0x9a978f,{roughness:.95}),
  loft:mat('fitness-loft',0x6f8790,{roughness:.1,metalness:.1,side:THREE.DoubleSide}),
  paver:mat('pavers',0xbdb8ab,{roughness:.9}),
  border:mat('paver-border',0x8f8b82,{roughness:.9}),
  planting:mat('planting',0x7aa04f,{roughness:1}),
  soil:mat('mulch',0x5a4636,{roughness:1}),
  seat:mat('seat-wall',0xd4cdbf,{roughness:.85}),
  timber:mat('timber',0x9b6b43,{roughness:.8}),
  water:mat('water-pad',0x7f969e,{roughness:.2}),
  jet:mat('water-jet',0xd8eef3,{roughness:.1,transparent:true,opacity:.55}),
  pebble:mat('pebble',0xa9a59b,{roughness:.9}),
  metal:mat('dark-metal',0x34373a,{roughness:.5,metalness:.15}),
  bark:mat('redwood-bark',0x7a4a33,{roughness:1}),
  needles:mat('redwood-needles',0x5f7f3e,{roughness:1}),
  leaves:mat('leaves',0x6d8f48,{roughness:1}),
  gravel:mat('gravel',0x9c988f,{roughness:1}),
};
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const local=(l,pts)=>open(pts).map(p=>toLandmark(l,p));
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const BOX=new THREE.BoxGeometry(1,1,1);
// A box along the wall a→b: `t` metres along, `w` wide (along), `h` from y0, `out` proud of the wall, `depth` deep.
function wallBox(B,material,e,t,w,y0,h,out,depth){
  const x=e.a[0]+e.d[0]*t+e.n[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.n[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}
// Edges of a ring with outward normals (local frame, same rule as src/the-parker.js).
function ringEdges(r){
  const sign=area(r)>0?1:-1;
  return r.map((a,i)=>{const b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/L,(b[1]-a[1])/L];return {a,b,L,d,n:[d[1]*sign,-d[0]*sign]};}).filter(e=>e.L>.3);
}
// Vertices where the outline only bends a few degrees are dropped (a collinear OSM node split the
// Broadway face in two, with a corner pilaster in the middle of the wall).
function simplify(r){
  return r.filter((p,i)=>{const a=r[(i+r.length-1)%r.length],b=r[(i+1)%r.length],u=[p[0]-a[0],p[1]-a[1]],v=[b[0]-p[0],b[1]-p[1]];
    return Math.abs(u[0]*v[1]-u[1]*v[0])/((Math.hypot(...u)*Math.hypot(...v))||1)>.05;});
}
// Ring moved inward by d (each vertex along its corner's bisector).
function inset(r,d){
  const E=ringEdges(r);
  return r.map((p,i)=>{const n1=E[(i+E.length-1)%E.length].n,n2=E[i].n,k=1+n1[0]*n2[0]+n1[1]*n2[1];
    return [p[0]-d*(n1[0]+n2[0])/Math.max(.2,k),p[1]-d*(n1[1]+n2[1])/Math.max(.2,k)];});
}
// A square precast post on every corner of a ring, from y0 to y1 (closes the bands' ends; no open frames).
function cornerPosts(B,r,y0,y1,keep=()=>true){
  const E=ringEdges(r);
  r.forEach((p,i)=>{if(!keep(p))return;const a=E[(i+E.length-1)%E.length],b=E[i],o=[(a.n[0]+b.n[0])*.16,(a.n[1]+b.n[1])*.16];
    B.add(M.precast,BOX,new THREE.Matrix4().makeTranslation(p[0]+o[0],(y0+y1)/2,p[1]+o[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b.d[1],b.d[0]))).multiply(new THREE.Matrix4().makeScale(.95,y1-y0,.95)));});
}
const glassQuad=(B,material,e,y0,y1,inset=0)=>{const o=[-e.n[0]*inset,-e.n[1]*inset];
  B.add(material,faces([[[e.a[0]+o[0],y0,e.a[1]+o[1]],[e.b[0]+o[0],y0,e.b[1]+o[1]],[e.b[0]+o[0],y1,e.b[1]+o[1]],[e.a[0]+o[0],y1,e.a[1]+o[1]]].reverse()]));};

const PODIUM=9,STOREY=2.95,GROUND=6.2;
// Tower facade: cream precast pilasters at every bay and a band at every floor (deeper every second
// floor: the two-storey frames), black mullions in each bay, glass behind, recessed balconies.
function towerFacade(B,e,y0,y1,seed){
  glassQuad(B,M.glass,e,y0,y1);
  const bays=Math.max(1,Math.round(e.L/3.2)),bw=e.L/bays;
  for(let i=0;i<=bays;i++){const corner=i===0||i===bays;wallBox(B,corner?M.precast:M.precastShade,e,i*bw,corner?.7:.42,y0,y1-y0,.32,.42);}
  for(let i=0;i<bays;i++)wallBox(B,M.mullion,e,(i+.5)*bw,.07,y0,y1-y0,.06,.06);
  let floor=0;
  for(let y=Math.max(y0,PODIUM);y<y1-.5;y+=STOREY,floor++){
    wallBox(B,M.precast,e,e.L/2,e.L,y,floor%2?.18:.42,.3,.36);
    // Recessed balconies: a deterministic pattern of bays, glass rail at the front, darker glass behind.
    for(let i=1;i<bays-1;i++){
      if(hash(seed*31+i*7+(floor>>1)*3)>.32)continue;
      const t=(i+.5)*bw;
      wallBox(B,M.glassDeep,e,t,bw-.5,y+.2,STOREY-.4,.02,.02);
      wallBox(B,M.rail,e,t,bw-.5,y+.15,1.05,.24,.03);
    }
  }
  wallBox(B,M.precast,e,e.L/2,e.L,y1-.6,1.2,.34,.5); // the top band (the corner posts close the ends)
}
// Podium facade: double-height black-framed glazing under a precast band, a second storey above.
function podiumFacade(B,e,y0=0){
  glassQuad(B,M.shop,e,y0,GROUND);
  const bays=Math.max(1,Math.round(e.L/6)),bw=e.L/bays;
  for(let i=0;i<=bays;i++)wallBox(B,M.precast,e,i*bw,.8,y0,PODIUM-y0,.3,.45);
  for(let i=0;i<bays;i++){
    for(const k of [.25,.5,.75])wallBox(B,M.mullion,e,(i+k)*bw,.09,y0,GROUND-y0,.08,.08);
    wallBox(B,M.mullion,e,(i+.5)*bw,bw,y0+3.2,.12,.08,.1); // transom
  }
  wallBox(B,M.precast,e,e.L/2,e.L,GROUND,.7,.3,.45);
  glassQuad(B,M.glass,e,GROUND+.7,PODIUM-.5);
  for(let i=0;i<bays;i++)wallBox(B,M.mullion,e,(i+.5)*bw,.07,GROUND+.7,PODIUM-GROUND-1.2,.06,.06);
  wallBox(B,M.precast,e,e.L/2,e.L,PODIUM-.5,.7,.32,.5);
}

export function buildTheParker(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near';
  const part=id=>l.parts.find(p=>p.osmId===id),byHeight=[...l.parts].sort((a,b)=>(a.height??a.levels*3)-(b.height??b.levels*3));
  const podium=simplify(local(l,(part(1024709997)??{points:l.points}).points)),tower=simplify(local(l,(part(1024709998)??byHeight.at(-1)).points)),crown=local(l,(part(1024709996)??{points:tower}).points);
  const top=part(1024709998)?.height??115,crownTop=part(1024709996)?.height??123;
  // A plinth under the low side's ground, so the walls meet every street.
  B.add(M.precastShade,prism(local(l,l.points),-3,0,{top:false}));
  if(!near){
    B.add(M.precast,prism(podium,0,PODIUM));B.add(M.precast,prism(tower,0,top));B.add(M.loft,prism(crown,top,crownTop));
  }else{
    // Podium: its own walls, except where the tower's wall runs on the same line (the tower meets the street there).
    const towerEdges=ringEdges(tower),onTower=e=>towerEdges.some(t=>{const m=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],s=(m[0]-t.a[0])*t.d[0]+(m[1]-t.a[1])*t.d[1];
      // On the tower wall's line AND within its length (the west wing's Broadway face continues that line past the corner).
      return Math.abs(m[0]*t.n[0]+m[1]*t.n[1]-(t.a[0]*t.n[0]+t.a[1]*t.n[1]))<.6&&(e.d[0]*t.d[0]+e.d[1]*t.d[1])**2>.95&&s>-.2&&s<t.L+.2;});
    const podiumRing=podium;
    for(const e of ringEdges(podiumRing))if(!onTower(e))podiumFacade(B,e);
    B.add(M.roof,prism(podiumRing,PODIUM-.02,PODIUM,{top:true}));
    // Tower: where its wall is outside the podium it meets the street (podium facade below, tower above).
    towerEdges.forEach((e,k)=>{
      const probe=[(e.a[0]+e.b[0])/2+e.n[0]*1.2,(e.a[1]+e.b[1])/2+e.n[1]*1.2],street=!inPoly(probe,podiumRing);
      if(street){podiumFacade(B,e);towerFacade(B,e,PODIUM,top,k+1);}else towerFacade(B,e,PODIUM,top,k+1);
    });
    B.add(M.roof,prism(tower,top-.05,top,{top:true}));
    // Opaque cores just behind the glass: the facades are open frames, and at a grazing angle the far
    // side's back faces showed through (the "hollow" tower).
    B.add(M.core,prism(inset(tower,.2),0,top-.06,{top:false}));B.add(M.core,prism(inset(podiumRing,.2),0,PODIUM-.03,{top:false}));
    // Corner posts: the tower's from the podium roof up (from the ground where the tower meets the street),
    // the podium's on its outer corners only.
    cornerPosts(B,tower,PODIUM,top);
    const streetCorner=p=>towerEdges.some((e,k)=>(Math.hypot(e.a[0]-p[0],e.a[1]-p[1])<.1||Math.hypot(e.b[0]-p[0],e.b[1]-p[1])<.1)&&!inPoly([(e.a[0]+e.b[0])/2+e.n[0]*1.2,(e.a[1]+e.b[1])/2+e.n[1]*1.2],podiumRing));
    cornerPosts(B,tower,0,PODIUM,streetCorner);
    const towerVertex=p=>tower.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.3);
    cornerPosts(B,podiumRing,0,PODIUM,p=>!towerVertex(p));
    // Crown: the two-storey fitness loft (glass) and the pool deck's glass parapet.
    for(const e of ringEdges(crown)){
      glassQuad(B,M.loft,e,top,top+6.2);
      const n=Math.max(1,Math.round(e.L/2.4));for(let i=0;i<=n;i++)wallBox(B,M.mullion,e,i*e.L/n,.1,top,6.2,.05,.1);
      wallBox(B,M.precast,e,e.L/2,e.L+.4,top+6.2,.6,.2,.5);
      wallBox(B,M.rail,e,e.L/2,e.L,crownTop-1.3,1.2,.1,.04);
    }
    B.add(M.roof,prism(crown,top+6.8,top+6.85,{top:true}));B.add(M.precast,prism(crown,crownTop-1.4,crownTop-1.3,{top:true}));
    // Paved forecourt: 1 m cells draped on the ground within 7 m of the outline (the real frontage is
    // hardscape to the curb; the sidewalks of the streets draw over it).
    {const o=local(l,l.points),xs=o.map(p=>p[0]),zs=o.map(p=>p[1]),cells=[],R=7;
      const dist=p=>Math.min(...o.map((a,i)=>{const b=o[(i+1)%o.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);}));
      for(let x=Math.floor(Math.min(...xs)-R);x<Math.max(...xs)+R;x++)for(let z=Math.floor(Math.min(...zs)-R);z<Math.max(...zs)+R;z++){
        const c=[x+.5,z+.5];if(inPoly(c,o)||dist(c)>R)continue;
        cells.push([[x,z],[x+1,z],[x+1,z+1],[x,z+1]].map(([px,pz])=>[px,ground(px,pz)+.03,pz]).reverse());}
      B.add(M.paver,faces(cells));}
    // Street level: the "200" lobby canopy on Redpath Ave and the café terrace on the Broadway corner.
    const fr=parkerFronts(l),door=toLandmark(l,fr.door),cafe=toLandmark(l,fr.cafe),rn=fr.redpath.normal,bn=fr.broadway.normal;
    const yawR=-Math.atan2(fr.redpath.d[1],fr.redpath.d[0]),yawB=-Math.atan2(fr.broadway.d[1],fr.broadway.d[0]);
    const put=(material,x,y,z,yaw,s)=>B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s)));
    put(M.canopy,door[0]+rn[0]*1.0,4.3,door[1]+rn[1]*1.0,yawR,[5,.25,2.2]);
    put(M.lit,door[0]+rn[0]*.36,1.6,door[1]+rn[1]*.36,yawR,[3.2,3.2,.05]);
    for(const s of [-1,1])put(M.mullion,door[0]+rn[0]*.4+fr.redpath.d[0]*s*1.6,1.6,door[1]+rn[1]*.4+fr.redpath.d[1]*s*1.6,yawR,[.12,3.2,.12]);
    // Gravel planting beds with young trees along Redpath, either side of the lobby.
    for(const s of [-1,1]){const c=[door[0]+rn[0]*1.6+fr.redpath.d[0]*s*6.5,door[1]+rn[1]*1.6+fr.redpath.d[1]*s*6.5];
      put(M.seat,c[0],ground(c[0],c[1])+.15,c[1],yawR,[7,.3,1.6]);put(M.gravel,c[0],ground(c[0],c[1])+.31,c[1],yawR,[6.7,.04,1.3]);
      tree(B,[c[0]+fr.redpath.d[0]*1.5,c[1]+fr.redpath.d[1]*1.5],ground,'shade',4.5);}
    // Café terrace: a low black fence and tables on the Broadway sidewalk by the corner.
    const t0=[cafe[0]+bn[0]*2.2,cafe[1]+bn[1]*2.2];
    // A slim rail (posts and a top bar), not a solid panel.
    {const f=[t0[0]+bn[0]*1.6,t0[1]+bn[1]*1.6];put(M.mullion,f[0],ground(...f)+.9,f[1],yawB,[8,.05,.05]);
      for(let i=-4;i<=4;i++){const q=[f[0]+fr.broadway.d[0]*i,f[1]+fr.broadway.d[1]*i];put(M.mullion,q[0],ground(...q)+.45,q[1],yawB,[.05,.9,.05]);}}
    for(let i=-1;i<=1;i++){const p=[t0[0]+fr.broadway.d[0]*i*2.6,t0[1]+fr.broadway.d[1]*i*2.6],g=ground(p[0],p[1]);
      B.add(M.metal,new THREE.CylinderGeometry(.04,.04,.75,6),new THREE.Matrix4().makeTranslation(p[0],g+.37,p[1]));
      B.add(M.precast,new THREE.CylinderGeometry(.4,.4,.04,12),new THREE.Matrix4().makeTranslation(p[0],g+.76,p[1]));}
  }
  const root=new THREE.Group();root.name=`landmark:the-parker:${detail}`;
  for(const mesh of B.meshes('the-parker'))root.add(mesh);
  root.userData={landmark:'the-parker',osmId:l.osmId,detail,spec:'0078'};
  return root;
}

// A stylized tree at local [x, z]: a dawn redwood (stacked cones, a red trunk) or a broad shade tree.
function tree(B,[x,z],ground,kind,height){
  const g=ground(x,z);
  if(kind==='redwood'){
    B.add(M.bark,new THREE.CylinderGeometry(.14,.26,height*.35,7),new THREE.Matrix4().makeTranslation(x,g+height*.175,z));
    for(let k=0;k<3;k++){const r=height*(.24-k*.06),h=height*(.42-k*.07),y=g+height*(.26+k*.2);
      B.add(M.needles,new THREE.ConeGeometry(r,h,8),new THREE.Matrix4().makeTranslation(x,y+h/2,z));}
  }else{
    B.add(M.bark,new THREE.CylinderGeometry(.1,.17,height*.45,6),new THREE.Matrix4().makeTranslation(x,g+height*.225,z));
    B.add(M.leaves,new THREE.IcosahedronGeometry(height*.3,1),new THREE.Matrix4().makeTranslation(x,g+height*.62,z).multiply(new THREE.Matrix4().makeScale(1,.8,1)));
  }
}

export function buildBroadwayPark(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),outline=local(l,l.points),L=parkLayout(l),lift=.07; // over the construction land the sectors still draw under it (.008, draped coarser)
  const P=p=>toLandmark(l,p);
  // No paving under the mounds and the water pad (their own surfaces; coplanar layers fought).
  const holes=[...L.mounds.map(m=>moundRing(m,20,-.3).map(P)),Array.from({length:16},(_,i)=>{const a=i/16*Math.PI*2,c=P(L.water.centre);return [c[0]+Math.cos(a)*(L.water.radius-.3),c[1]+Math.sin(a)*(L.water.radius-.3)];})];
  // Paving: 1 m cells draped on the ground, clipped to the outline (centres inside), a darker border band.
  const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]),cells=[],border=[];
  const near=(p,r)=>outline.some((a,i)=>{const b=outline[(i+1)%outline.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)<r;});
  for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x++)for(let z=Math.floor(Math.min(...zs));z<Math.max(...zs);z++){
    const c=[x+.5,z+.5];if(!inPoly(c,outline)||holes.some(h=>inPoly(c,h)))continue;
    const q=[[x,z],[x+1,z],[x+1,z+1],[x,z+1]].map(([px,pz])=>[px,ground(px,pz)+lift,pz]);
    (near(c,1.1)?border:cells).push(q.slice().reverse());
  }
  B.add(M.paver,faces(cells));if(border.length)B.add(M.border,faces(border));
  // Planted mounds with a curved seat wall on their plaza (south) rim.
  for(const m of L.mounds){
    const c=P(m.centre),g0=ground(...c),rings=[0,.45,.75,.92].map((f,k)=>({y:0,ring:moundRing(m,20,-f*Math.min(m.a,m.b)*.9).map(P),k}));
    const slices=rings.map(({ring,k})=>({y:0,ring:ring.map(([x,z])=>[x,z]),h:[0,.55,.85,1][k]}));
    // Loft with per-vertex heights over the ground.
    const pos=[];for(let s=0;s<slices.length-1;s++)for(let i=0;i<20;i++){
      const A=slices[s].ring[i],Bq=slices[s].ring[(i+1)%20],C=slices[s+1].ring[(i+1)%20],D=slices[s+1].ring[i];
      const y=(p,h)=>Math.max(ground(p[0],p[1]),g0)+lift+h;
      pos.push([[A[0],y(A,slices[s].h),A[1]],[Bq[0],y(Bq,slices[s].h),Bq[1]],[C[0],y(C,slices[s+1].h),C[1]],[D[0],y(D,slices[s+1].h),D[1]]]);
    }
    const top=slices.at(-1).ring,apex=[c[0],g0+lift+1.05,c[1]];
    for(let i=0;i<20;i++){const A=top[i],Bq=top[(i+1)%20];pos.push([[Bq[0],g0+lift+1,Bq[1]],apex,[A[0],g0+lift+1,A[1]]]);}
    B.add(M.planting,faces(pos));
    // Seat wall: the southern half of the rim (angles π…2π in the mound's frame), 0.45 m high, timber cap.
    const wall=Array.from({length:13},(_,i)=>{const t=Math.PI*(1.08+i/12*.84),cx=Math.cos(t)*(m.a+.25),cy=Math.sin(t)*(m.b+.25);
      return P([m.centre[0]+m.u[0]*cx+m.v[0]*cy,m.centre[1]+m.u[1]*cx+m.v[1]*cy]);});
    for(let i=1;i<wall.length;i++){const a=wall[i-1],b=wall[i],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,len=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),g=ground(mx,mz);
      B.add(M.seat,BOX,new THREE.Matrix4().makeTranslation(mx,g+.21,mz).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(len+.05,.42,.5)));
      B.add(M.timber,BOX,new THREE.Matrix4().makeTranslation(mx,g+.45,mz).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(len+.05,.06,.55)));}
  }
  // Water play: a darker pad with a ring of jets.
  {const c=P(L.water.centre),r=L.water.radius,g=ground(...c);
    const disc=Array.from({length:24},(_,i)=>{const a=i/24*Math.PI*2;return [c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r];});
    B.add(M.water,faces([disc.map(([x,z])=>[x,ground(x,z)+lift+.01,z]).reverse()]));
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2,x=c[0]+Math.cos(a)*r*.6,z=c[1]+Math.sin(a)*r*.6;
      B.add(M.metal,new THREE.CylinderGeometry(.06,.06,.04,6),new THREE.Matrix4().makeTranslation(x,ground(x,z)+lift+.03,z));
      B.add(M.jet,new THREE.ConeGeometry(.12,.9,6,1,true),new THREE.Matrix4().makeTranslation(x,ground(x,z)+lift+.5,z).multiply(new THREE.Matrix4().makeRotationX(Math.PI)));}
    B.add(M.jet,new THREE.ConeGeometry(.18,1.5,6,1,true),new THREE.Matrix4().makeTranslation(c[0],g+lift+.8,c[1]).multiply(new THREE.Matrix4().makeRotationX(Math.PI)));}
  // Seating pebbles, bike racks, bollards and pole lights.
  for(const [i,p] of L.pebbles.entries()){const c=P(p.at);B.add(M.pebble,new THREE.IcosahedronGeometry(p.size,1),
    new THREE.Matrix4().makeTranslation(c[0],ground(...c)+p.size*.35,c[1]).multiply(new THREE.Matrix4().makeRotationY(i)).multiply(new THREE.Matrix4().makeScale(1.4,.62,1)));}
  for(const p of L.racks){const c=P(p),g=ground(...c),yaw=-Math.atan2(L.frame.v[1],L.frame.v[0]);
    for(const s of [-.3,.3])B.add(M.metal,BOX,new THREE.Matrix4().makeTranslation(c[0]+L.frame.v[0]*s,g+.42,c[1]+L.frame.v[1]*s).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(.06,.84,.06)));
    B.add(M.metal,BOX,new THREE.Matrix4().makeTranslation(c[0],g+.84,c[1]).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(.66,.06,.06)));}
  for(const p of L.bollards){const c=P(p),g=ground(...c);B.add(M.metal,new THREE.CylinderGeometry(.1,.1,.9,8),new THREE.Matrix4().makeTranslation(c[0],g+.45,c[1]));
    B.add(M.lit,new THREE.CylinderGeometry(.105,.105,.12,8),new THREE.Matrix4().makeTranslation(c[0],g+.78,c[1]));}
  for(const p of L.poles){const c=P(p),g=ground(...c);B.add(M.metal,new THREE.CylinderGeometry(.07,.09,5.2,8),new THREE.Matrix4().makeTranslation(c[0],g+2.6,c[1]));
    B.add(M.metal,BOX,new THREE.Matrix4().makeTranslation(c[0],g+5.25,c[1]).multiply(new THREE.Matrix4().makeScale(.5,.14,.28)));}
  for(const t of L.trees)tree(B,P(t.at),ground,t.kind,t.height);
  const root=new THREE.Group();root.name=`landmark:broadway-park:${detail}`;
  for(const mesh of B.meshes('broadway-park'))root.add(mesh);
  root.userData={landmark:'broadway-park',osmId:l.osmId,detail,spec:'0078'};
  return root;
}
