// Park and garden dressing from OSM (docs/specs/0085, revisão 1). Frame: src/landmark-frame.js. The layout (what goes
// where) is src/park-dressing.js, shared with the runtime obstacles; this file only draws it.
// SOURCES: OSM ways and nodes listed in tools/toronto_corridor.py (courts, fences, walls, hedges, beds, scrub,
// playground, off-leash area, fountains, floodlight masts, swing, play structures). ESTIMATED: every height not
// tagged (fence 3.2 m round the courts, 1.2 m elsewhere; hedge 1.3 m; mast 12 m), the court markings' colours, the
// play structures' design, the planting in the beds and the trees on the lawns (none are mapped).
// Sir Winston Churchill Park (301 St Clair Ave W) is built here too: its lawns, paths, woods and buildings are the sectors'.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {Batch,mat,faces} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {dressingLayout,inPoly,RAISED_BEDS} from '../../src/park-dressing.js';
import {textBoxes} from './letters.mjs';

export const DM={
  court:mat('court-surface',0x4f7a5a,{roughness:.9}),
  courtOut:mat('court-apron',0x8a5a48,{roughness:.9}),
  line:mat('court-line',0xf2f1ea,{roughness:.8}),
  net:mat('court-net',0x24282a,{roughness:.8,transparent:true,opacity:.75,side:THREE.DoubleSide}),
  post:mat('dark-metal',0x34373a,{roughness:.5,metalness:.15}),
  mesh:mat('chain-link',0x6d7377,{roughness:.6,metalness:.1,transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false}),
  stone:mat('garden-stone',0x9c9586,{roughness:.95}),
  concrete:mat('concrete-parapet',0xb3b0a8,{roughness:.95}),
  planter:mat('planter-stone',0x5e5f5c,{roughness:.95}),
  carved:mat('carved-letters',0xc9c6bd,{roughness:.9}),
  cap:mat('wall-cap',0xc9c0ab,{roughness:.9}),
  hedge:mat('hedge',0x3f5f2e,{roughness:1}),
  soil:mat('mulch',0x5a4636,{roughness:1}),
  shrub:mat('shrub',0x4f6f36,{roughness:1}),
  shrubLight:mat('shrub-light',0x6f8f45,{roughness:1}),
  flowerRed:mat('flower-red',0xb5534a,{roughness:.9}),
  flowerYellow:mat('flower-yellow',0xd9bd5a,{roughness:.9}),
  flowerViolet:mat('flower-violet',0x8a6fae,{roughness:.9}),
  flowerWhite:mat('flower-white',0xeeeae0,{roughness:.9}),
  water:mat('fountain-water',0x6f8d99,{roughness:.15}),
  jet:mat('water-jet',0xd8eef3,{roughness:.1,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}),
  rubber:mat('play-surface',0x8a6a55,{roughness:1}),
  gravel:mat('gravel',0x9c988f,{roughness:1}),
  playPost:mat('play-post',0x2f6f8f,{roughness:.6}),
  playDeck:mat('play-deck',0x9b6b43,{roughness:.8}),
  playRoof:mat('play-roof',0xd9a23a,{roughness:.7}),
  playSlide:mat('play-slide',0xc9c9c4,{roughness:.3,metalness:.15}),
  bark:mat('bark',0x5e4a3a,{roughness:1}),
  leaves:mat('leaves',0x5d7f3e,{roughness:1}),
  leavesDark:mat('leaves-dark',0x3f6234,{roughness:1}),
  lamp:mat('lighting:floodlight',0xf3e6c0,{roughness:.6,emissive:0x8a7a50}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const mtx=(x,y,z,yaw=0,s=[1,1,1])=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s));
const tilt=(x,y,z,pitch,s)=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationX(pitch)).multiply(new THREE.Matrix4().makeScale(...s));
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const yawOf=(a,b)=>-Math.atan2(b[1]-a[1],b[0]-a[0]);
// Revisão 2 (owner: "too blocky"): foliage is smooth-shaded, lumpy spheres (shared normals) instead of faceted
// icosahedra. Four variants per level of detail, each with its own lumps; unit radius, scaled at placement.
const BLOBS=new Map();
export function blob(detail=1,variant=0){
  const key=detail*8+(variant&3);if(BLOBS.has(key))return BLOBS.get(key);
  let g=new THREE.IcosahedronGeometry(1,detail);g.deleteAttribute('normal');g.deleteAttribute('uv');g=mergeVertices(g,1e-4);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),k=1+.13*Math.sin(v.x*3.1+variant*1.7)*Math.cos(v.z*2.7-variant)+.07*Math.sin(v.y*5.3+variant*2.3);
    v.multiplyScalar(k);if(v.y<-.35)v.y=-.35-(v.y+.35)*.25;p.setXYZ(i,v.x,v.y,v.z);} // a flattened underside
  g.computeVertexNormals();BLOBS.set(key,g);return g;
}
// A shrub: three overlapping smooth lumps. A flowering plant: a low leafy mound speckled with small blossoms.
export function shrub(B,material,[x,z],y,r,k){
  for(let i=0;i<3;i++){const a=hash(k+i*3)*6.283,d=i?r*.45:0,s=r*(i?.72:1);
    B.add(material,blob(i?0:1,k+i),mtx(x+Math.cos(a)*d,y+s*.55,z+Math.sin(a)*d,a,[s,s*.8,s]));}
}
export function flowering(B,leaf,flower,[x,z],y,r,k){
  B.add(leaf,blob(1,k),mtx(x,y+r*.25,z,hash(k)*6.283,[r,r*.5,r]));
  for(let i=0;i<5;i++){const a=i/5*6.283+hash(k+i)*.8,d=r*(.25+.5*hash(k+i+9));
    B.add(flower,blob(0,k+i),mtx(x+Math.cos(a)*d,y+r*.48+hash(k+i+4)*r*.15,z+Math.sin(a)*d,0,[r*.26,r*.16,r*.26]));}
}
// Ground-hugging cover over a ring, `lift` above the ground (revisão 2: the ring itself, triangulated, with its true
// curved edge instead of 1 m square cells; a lattice of points inside keeps it on sloping ground).
export function drape(ring,ground,lift,step=1){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),inner=[],grid=Math.max(2,step*2.5);
  for(let x=Math.min(...xs)+grid/2;x<Math.max(...xs);x+=grid)for(let z=Math.min(...zs)+grid/2;z<Math.max(...zs);z+=grid)
    if(inPoly([x,z],ring)&&ring.every((a,i)=>{const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/(l*l)));
      return Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)>grid*.4;}))inner.push([x,z]);
  const tris=inner.length?delaunayIn(ring,inner):THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]).map(t=>t.map(i=>ring[i]));
  return faces(tris.map(t=>{const f=t.map(([x,z])=>[x,ground(x,z)+lift,z]);
    const n=(f[1][0]-f[0][0])*(f[2][2]-f[0][2])-(f[1][2]-f[0][2])*(f[2][0]-f[0][0]);return n>0?f.reverse():f;}));
}
// Triangles over the ring's outline and the inner points (Bowyer-Watson), kept where their centre is inside the ring.
function delaunayIn(ring,inner){
  const pts=[...ring,...inner],xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2,D=(Math.max(...xs)-Math.min(...xs)+Math.max(...zs)-Math.min(...zs))*4+10;
  const all=[...pts,[cx-D,cz-D],[cx+D,cz-D],[cx,cz+D]],S=pts.length;let tris=[[S,S+1,S+2]];
  const circ=([a,b,c])=>{const [ax,az]=all[a],[bx,bz]=all[b],[qx,qz]=all[c],d=2*(ax*(bz-qz)+bx*(qz-az)+qx*(az-bz));
    const ux=((ax*ax+az*az)*(bz-qz)+(bx*bx+bz*bz)*(qz-az)+(qx*qx+qz*qz)*(az-bz))/d,uz=((ax*ax+az*az)*(qx-bx)+(bx*bx+bz*bz)*(ax-qx)+(qx*qx+qz*qz)*(bx-ax))/d;return [ux,uz,(ax-ux)**2+(az-uz)**2];};
  for(let i=0;i<S;i++){const [x,z]=all[i],bad=tris.filter(t=>{const [ux,uz,r]=circ(t);return (x-ux)**2+(z-uz)**2<r;});
    const edges=new Map();for(const t of bad)for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){const k=a<b?a+','+b:b+','+a;edges.set(k,edges.has(k)?null:[a,b]);}
    tris=tris.filter(t=>!bad.includes(t));for(const e of edges.values())if(e)tris.push([e[0],e[1],i]);}
  return tris.filter(t=>t.every(i=>i<S)).map(t=>t.map(i=>all[i])).filter(t=>inPoly([(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3],ring));
}
// A wall-like run from a to b: `h` high, `t` thick, its foot following the ground in 2 m panels.
export function run(B,material,a,b,ground,h,t,y0=-.3,panel=2){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(len/panel)),yaw=yawOf(a,b);
  for(let i=0;i<n;i++){const s=(i+.5)/n,p=[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s],g=ground(...p);
    B.add(material,BOX,mtx(p[0],g+(y0+h)/2,p[1],yaw,[len/n+.02,h-y0,t]));}
}
export function tree(B,[x,z],ground,height,kind){
  const g=ground(x,z);
  B.add(DM.bark,new THREE.CylinderGeometry(.16,.28,height*.42,7),mtx(x,g+height*.21,z));
  if(kind==='conifer'){for(let k=0;k<3;k++){const r=height*(.22-k*.05),h=height*(.4-k*.06);B.add(DM.leavesDark,new THREE.ConeGeometry(r,h,8),mtx(x,g+height*(.3+k*.2)+h/2,z));}return;}
  // A crown of four smooth lumps round a main one (revisão 2).
  const k=Math.round(x*7+z*13);
  B.add(DM.leaves,blob(1,k),mtx(x,g+height*.68,z,hash(k)*6.283,[height*.27,height*.22,height*.27]));
  for(let i=0;i<4;i++){const a=i*1.571+hash(k+i)*.9;
    B.add(i%2?DM.leavesDark:DM.leaves,blob(0,k+i+1),mtx(x+Math.cos(a)*height*.16,g+height*(.56+hash(k+i+5)*.12),z+Math.sin(a)*height*.16,a,[height*.17,height*.14,height*.17]));}
}
// Draws a landmark's dressing into B (landmark frame). `ground(x, z)` is in the landmark frame too.
// Revisão 3: the park's unpaved walks. The streets draw only sidewalks and walks with a hard surface (asphalt, concrete,
// paving stones), so the mapped gravel and untagged footways through a park were not drawn at all. Each is draped on
// the ground as a ribbon (miter joints, a round pad at every node so bends and junctions close), with a darker, wider
// verge under it where the grass is worn. Width: the `width` tag, else 2.2 m for a footway and 1.6 m for a path (ESTIMATED).
const HARD=new Set(['asphalt','concrete','paved','paving_stones','concrete:plates']);
const TRAIL={gravel:mat('trail-gravel',0xb4a68b,{roughness:1}),fine_gravel:mat('trail-fine-gravel',0xc4b79c,{roughness:1}),
  pebblestone:mat('trail-pebbles',0xa99d88,{roughness:1}),dirt:mat('trail-dirt',0x8f7658,{roughness:1}),verge:mat('trail-verge',0x6f7449,{roughness:1})};
export const unpavedTrail=p=>{const t=p.tags??{};return ['footway','path','pedestrian','track'].includes(t.highway)&&!['sidewalk','crossing'].includes(t.footway)&&!HARD.has(t.surface);};
export function ribbon(points,ground,half,lift,pads=true){
  const pos=[],at=(x,z)=>[x,ground(x,z)+lift,z],tri=(a,b,c)=>pos.push(...a,...b,...c);
  const pts=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.5));
    for(let j=i===1?0:1;j<=n;j++)pts.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);}
  const side=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l*half,(b[0]-a[0])/l*half];});
  for(let i=1;i<pts.length;i++){const [a,b]=[pts[i-1],pts[i]],[sa,sb]=[side[i-1],side[i]];
    const a0=at(a[0]-sa[0],a[1]-sa[1]),a1=at(a[0]+sa[0],a[1]+sa[1]),b0=at(b[0]-sb[0],b[1]-sb[1]),b1=at(b[0]+sb[0],b[1]+sb[1]),am=at(...a),bm=at(...b);
    tri(a0,am,b0);tri(am,bm,b0);tri(am,a1,bm);tri(a1,b1,bm);}
  if(pads)for(const q of points){const c=at(...q);for(let k=0;k<8;k++){const u=k/8*Math.PI*2,v=(k+1)/8*Math.PI*2;
    tri(c,at(q[0]+Math.cos(v)*half,q[1]+Math.sin(v)*half),at(q[0]+Math.cos(u)*half,q[1]+Math.sin(u)*half));}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));return g;
}
export function addTrails(B,l,ground,near=true){
  for(const p of (l.paths??[]).filter(unpavedTrail)){
    const t=p.tags??{},w=Number.parseFloat(t.width)||(t.highway==='path'?1.6:2.2),pts=p.points.map(q=>toLandmark(l,q));
    B.add(TRAIL[t.surface]??TRAIL.fine_gravel,ribbon(pts,ground,w/2,.07));
    if(near)B.add(TRAIL.verge,ribbon(pts,ground,w/2+.35,.05,false));
  }
}

export function addDressing(B,l,ground,{near=true,courtFence=3.2,fence=1.2,rail=null,trails=true}={}){
  const L=dressingLayout(l),P=p=>toLandmark(l,p),R=r=>r.map(P);
  if(trails)addTrails(B,l,ground,near);
  // Tennis courts: an apron, the playing surface, white lines (baselines, singles and doubles sidelines, service
  // lines, centre line) and a net on two posts across the middle.
  for(const c of L.courts){
    const o=P(c.centre),ax=c.axis,ac=c.across,yaw=-Math.atan2(ax[1],ax[0]),g=ground(...o);
    B.add(DM.courtOut,BOX,mtx(o[0],g-.2,o[1],yaw,[c.length,.5,c.width]));
    if(!near)continue;
    const half=Math.min(11.885,c.length/2-1),w=Math.min(5.485,c.width/2-.8);
    B.add(DM.court,BOX,mtx(o[0],g+.07,o[1],yaw,[half*2+1,.04,w*2+1]));
    const line=(u,v,lu,lv)=>B.add(DM.line,BOX,mtx(o[0]+ax[0]*u+ac[0]*v,g+.095,o[1]+ax[1]*u+ac[1]*v,yaw,[lu,.01,lv]));
    for(const s of [-1,1]){line(s*half,0,.1,w*2);line(0,s*w,half*2,.08);line(0,s*w*.75,half*2,.06);line(s*half*.55,0,.06,w*1.5);}
    line(0,0,half*1.1,.06);
    for(const s of [-1,1])B.add(DM.post,new THREE.CylinderGeometry(.05,.05,1.07,6),mtx(o[0]+ac[0]*s*(w+.4),g+.6,o[1]+ac[1]*s*(w+.4)));
    B.add(DM.net,BOX,mtx(o[0],g+.55,o[1],yaw+Math.PI/2,[w*2+.8,.9,.02]));
    B.add(DM.line,BOX,mtx(o[0],g+1.01,o[1],yaw+Math.PI/2,[w*2+.8,.06,.03]));
  }
  // Fences: posts every 3 m, a top rail, see-through chain-link. The courts' fences stand 3.2 m (ESTIMATED).
  for(const f of L.fences){
    const nearCourt=L.courts.some(c=>f.points.some(p=>Math.hypot(p[0]-c.centre[0],p[1]-c.centre[1])<40)),h=f.height??(nearCourt?courtFence:fence);
    for(const r of f.runs){const a=P(r.a),b=P(r.b),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(near)run(B,DM.mesh,a,b,ground,h,.02,0,6);
      const n=Math.max(1,Math.round(len/3));
      for(let i=0;i<=n;i++){const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];B.add(DM.post,BOX,mtx(p[0],ground(...p)+h/2,p[1],0,[.06,h,.06]));}
      if(near)run(B,DM.post,a,b,ground,h,.05,h-.05,6);}
  }
  // Stone walls (tagged height or 1 m), retaining walls 1.2 m, with a dressed cap; hedges 1.3 m.
  for(const w of L.walls){const h=w.height??(w.retaining?1.2:1);
    for(const r of w.runs){const a=P(r.a),b=P(r.b);run(B,rail?DM.concrete:DM.stone,a,b,ground,h,.45);if(near)run(B,rail?DM.concrete:DM.cap,a,b,ground,h+.08,.55,h);
      // Revisão 2: a steel guard rail on posts along the top (the St Clair West streetcar ramp).
      if(rail){run(B,rail,a,b,ground,h+.75,.08,h+.65,4);const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/2.5));
        for(let i=0;i<=n;i++){const q=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];B.add(rail,BOX,mtx(q[0],ground(...q)+h+.38,q[1],0,[.08,.7,.08]));}}}}
  // Hedges: a clipped body with a rounded, lumpy top (revisão 2).
  for(const hd of L.hedges)for(const r of hd.runs){const a=P(r.a),b=P(r.b);run(B,DM.hedge,a,b,ground,1.05,.95,0);
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/1.1));
    for(let i=0;i<n;i++){const t=(i+.5)/n,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];B.add(DM.hedge,blob(0,i),mtx(q[0],ground(...q)+1.05,q[1],yawOf(a,b),[len/n*.75,.32,.5]));}}
  // Planted beds: mulch, low shrubs round the edge and flowers in drifts (ESTIMATED planting). Scrub: shrubs.
  const flowers=[DM.flowerRed,DM.flowerYellow,DM.flowerViolet,DM.flowerWhite];
  const raise=RAISED_BEDS[l.id]??0;
  for(const b of L.beds){const ring=R(b.ring),bg=raise?Math.max(...ring.map(p=>ground(...p))):0,lift=raise?(x,z)=>bg+raise-.05:ground;
    // A raised planter: a dark stone wall round the bed with a dressed cap (Montclair Avenue Parkette).
    if(raise)for(let i=0;i<ring.length;i++){const a=ring[i],c=ring[(i+1)%ring.length];run(B,DM.planter,a,c,()=>bg,raise,.35);run(B,DM.cap,a,c,()=>bg,raise+.06,.42,raise);}
    B.add(DM.soil,drape(ring,lift,.06));if(!near)continue;
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    for(let x=Math.min(...xs)+.8;x<Math.max(...xs);x+=1.7)for(let z=Math.min(...zs)+.8;z<Math.max(...zs);z+=1.7){
      const k=b.osmId%997+Math.round(x*7)+Math.round(z*13),p=[x+(hash(k)-.5)*.5,z+(hash(k+1)-.5)*.5];if(!inPoly(p,ring))continue;
      const g=lift(...p);
      if(hash(k+2)<.3)shrub(B,hash(k+3)<.5?DM.shrub:DM.shrubLight,p,g,.6+hash(k+4)*.25,k);
      else flowering(B,DM.shrubLight,flowers[Math.floor((x+z+b.osmId)/4.3)%4&3],p,g,.78,k);}}
  for(const s of L.scrub){const ring=R(s.ring),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    for(let x=Math.min(...xs)+1;x<Math.max(...xs);x+=2.4)for(let z=Math.min(...zs)+1;z<Math.max(...zs);z+=2.4){
      const k=s.osmId%991+Math.round(x*5)+Math.round(z*11),p=[x+(hash(k)-.5),z+(hash(k+1)-.5)];if(!inPoly(p,ring)||hash(k+2)<.25)continue;
      shrub(B,hash(k+3)<.5?DM.shrub:DM.shrubLight,p,ground(...p)-.1,.8+hash(k+4)*.5,k);}}
  // Playground: a rubber surface, two play structures (deck, roof, slide) and the swing frame. Off-leash area: gravel.
  for(const p of L.playgrounds)B.add(DM.rubber,drape(R(p.ring),ground,.05));
  for(const d of L.dogParks)B.add(DM.gravel,drape(R(d.ring),ground,.03,2));
  if(near){
    for(const s of L.structures){const c=P(s),g=ground(...c),put=(m,x,y,z,sc)=>B.add(m,BOX,mtx(c[0]+x,g+y,c[1]+z,0,sc));
      for(const [x,z] of [[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]])put(DM.playPost,x,1.5,z,[.14,3,.14]);
      put(DM.playDeck,0,1.25,0,[2.4,.12,2.4]);
      B.add(DM.playRoof,new THREE.ConeGeometry(1.9,1,4),mtx(c[0],g+3.5,c[1],Math.PI/4));
      B.add(DM.playSlide,BOX,tilt(c[0],g+.65,c[1]+2.2,.5,[.7,.06,2.5]));}
    for(const s of L.swings){const c=P(s),g=ground(...c);
      for(const x of [-1.8,1.8])for(const z of [-.7,.7])B.add(DM.playPost,BOX,tilt(c[0]+x,g+1.2,c[1]+z,z>0?-.28:.28,[.1,2.45,.1]));
      B.add(DM.playPost,BOX,mtx(c[0],g+2.35,c[1],0,[3.8,.12,.12]));
      for(const x of [-.8,.8]){B.add(DM.post,BOX,mtx(c[0]+x,g+1.45,c[1],0,[.03,1.8,.03]));B.add(DM.rubber,BOX,mtx(c[0]+x,g+.55,c[1],0,[.5,.06,.2]));}}
  }
  // Fountains: a stone basin rim, still water and a jet.
  for(const f of L.fountains){const ring=R(f.ring),c=P(f.centre),g=ground(...c);
    // A round basin (revisão 2): a turned stone rim with a moulded lip, fitted to the mapped basin's extent.
    const rs=ring.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])),round_=Math.min(...rs)>Math.max(...rs)*.7;
    if(round_){const xs=ring.map(p=>p[0]-c[0]),zs=ring.map(p=>p[1]-c[1]),ax=(Math.max(...xs)-Math.min(...xs))/2,az=(Math.max(...zs)-Math.min(...zs))/2,r0=(ax+az)/2;
      B.add(DM.stone,new THREE.LatheGeometry([[r0-.25,.65],[r0-.3,.7],[r0-.2,.78],[r0+.12,.78],[r0+.22,.7],[r0+.18,.6],[r0+.2,0],[r0+.25,-.35]].map(([r,y])=>new THREE.Vector2(r,y)),40),
        mtx(c[0],g,c[1],0,[ax/r0,1,az/r0]));
      B.add(DM.stone,new THREE.CylinderGeometry(r0-.24,r0-.24,.66,40,1,true),mtx(c[0],g+.33,c[1],0,[ax/r0,1,az/r0]));}
    else for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];B.add(DM.stone,BOX,mtx((a[0]+b[0])/2,g+.3,(a[1]+b[1])/2,yawOf(a,b),[Math.hypot(b[0]-a[0],b[1]-a[1])+.3,.6,.35]));}
    B.add(DM.water,drape(ring,()=>g,.4,.5));
    // Revisão 2: a turned stone pedestal and bowl in the middle, its jet rising and falling back as a smooth veil.
    if(near){const R=Math.min(...ring.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1]))),bowl=Math.min(1.3,R*.4);
      B.add(DM.stone,new THREE.LatheGeometry([[0,0],[.35,0],[.28,.2],[.22,.9],[.3,1.05],[bowl,1.2],[bowl+.08,1.35],[bowl-.06,1.38],[.3,1.28],[0,1.3]].map(([r,y])=>new THREE.Vector2(r,y)),20),mtx(c[0],g+.3,c[1]));
      B.add(DM.water,new THREE.CylinderGeometry(bowl-.05,bowl-.05,.04,20),mtx(c[0],g+1.66,c[1]));
      B.add(DM.jet,new THREE.CylinderGeometry(.04,.1,1.6,10,1,true),mtx(c[0],g+2.45,c[1]));
      B.add(DM.jet,new THREE.LatheGeometry([[.05,1.6],[.35,1.75],[.7,1.6],[bowl*.95,1]].map(([r,y])=>new THREE.Vector2(r,y)),20),mtx(c[0],g+1.64,c[1]));
      B.add(DM.jet,new THREE.LatheGeometry([[bowl+.05,1.3],[bowl+.25,.9],[bowl+.4,.45]].map(([r,y])=>new THREE.Vector2(r,y)),20),mtx(c[0],g+.3,c[1]));}}
  // Floodlight masts: a 12 m pole with a head of lamps (lit in the evening).
  for(const m of L.masts){const c=P(m),g=ground(...c);B.add(DM.post,new THREE.CylinderGeometry(.09,.14,12,6),mtx(c[0],g+6,c[1]));
    if(near){B.add(DM.post,BOX,mtx(c[0],g+12,c[1],0,[1.2,.25,.25]));B.add(DM.lamp,BOX,mtx(c[0],g+11.8,c[1],0,[1.1,.18,.3]));}}
  // Spec 0099: the lawn's trees are species models of the sectors (src/park-dressing.js `dressingTrees`), no longer lumps in this file.
  return L;
}
// Montclair Avenue Parkette, 48 Montclair Ave (Forest Hill Village, Spadina Rd): its two OSM beds (901401403, 901401404) as
// raised dark-stone planters, the paved path between them, and FOREST HILL VILLAGE in raised letters on the planter face
// turned to the Spadina Rd and Montclair Ave corner (the owner's reference; lettering in our block font). Benches, trees and
// lawn are the sectors'.
export function buildMontclairParkette(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),L=addDressing(B,l,ground),P=p=>toLandmark(l,p);
  const corner=P([4236,-3938]),best=L.beds.flatMap(b=>{const r=b.ring.map(P);return r.map((a,i)=>({a,b:r[(i+1)%r.length],ring:r}));})
    .filter(e=>Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])>6)
    .reduce((m,e)=>{const mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],d=Math.hypot(mid[0]-corner[0],mid[1]-corner[1]);return !m||d<m.d?{...e,mid,d}:m;},null);
  if(best){
    const len=Math.hypot(best.b[0]-best.a[0],best.b[1]-best.a[1]),d=[(best.b[0]-best.a[0])/len,(best.b[1]-best.a[1])/len];
    let n=[d[1],-d[0]];const c=best.ring.reduce((s,q)=>[s[0]+q[0]/best.ring.length,s[1]+q[1]/best.ring.length],[0,0]);
    if((best.mid[0]-c[0])*n[0]+(best.mid[1]-c[1])*n[1]<0)n=[-n[0],-n[1]];
    const bg=Math.max(...best.ring.map(p=>ground(...p))),text='FOREST HILL VILLAGE',h=Math.min(.24,len*.9/(text.length*1.05));
    const m=new THREE.Matrix4().makeTranslation(best.mid[0]+n[0]*.18,bg+.14,best.mid[1]+n[1]*.18).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1])));
    for(const {geometry,matrix} of textBoxes(text,{height:h,stroke:.14,depth:.03}))B.add(DM.carved,geometry,m.clone().multiply(matrix));
  }
  const root=new THREE.Group();root.name=`landmark:montclair-parkette:${detail}`;
  for(const mesh of B.meshes('montclair-parkette'))root.add(mesh);
  root.userData={landmark:'montclair-parkette',osmId:l.osmId,detail,spec:'0085'};
  return root;
}
export function buildChurchillPark(l,detail='near',{ground=()=>0}={}){
  const B=new Batch();addDressing(B,l,ground);
  const root=new THREE.Group();root.name=`landmark:churchill-park:${detail}`;
  for(const mesh of B.meshes('churchill-park'))root.add(mesh);
  root.userData={landmark:'churchill-park',osmId:l.osmId,detail,spec:'0085'};
  return root;
}
