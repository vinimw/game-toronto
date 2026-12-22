// The Bishop Strachan School, 298 Lonsdale Rd (docs/specs/0104). Frame: src/landmark-frame.js (outline 43886053); inside it the
// geometry is laid out on the school's own axes (u east along the front, v towards Lonsdale Rd: src/bishop-strachan.js).
// SOURCES: OSM outline, courtyards, wings, drive, lawn, beds, fences, field and courts. Published photographs were LOOKED AT only
// (docs/art/bishop-strachan.md): dark grey rubble walls, buff dressed-stone surrounds round mullioned windows, battlemented
// parapets, green copper roofs, the square entrance tower with its taller stair turret and Tudor-arched door, the brick-paved
// drive between gabled stone piers, stone steps down to the lawn, and the glass athletic wing over the turf field.
// ESTIMATED: heights, window rhythm, which wings carry pitched roofs, and the furniture. Original geometry, no textures.
import * as THREE from 'three';
import {Batch,mat,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {addDressing,drape,ribbon,shrub,flowering,DM} from './park-dressing.mjs';
import {schoolFrame,schoolDressing,AXIS_U,AXIS_V,COURTYARDS,NORTH_WING,GREEN_ROOF_WING,DRIVE,FIELD,COURTS,IRON_FENCES,
  TOWER,STEPS,PIERS,WING_WALLS,SIGN,FLAGPOLE,BENCHES,URNS,LAMPS} from '../../src/bishop-strachan.js';
import {dressingLayout} from '../../src/park-dressing.js';

const M={
  stone:mat('school-rubble',0x918e86,{roughness:.95}),stoneDark:mat('school-rubble-dark',0x7a7771,{roughness:.95}),
  stoneLight:mat('school-rubble-light',0xa9a59a,{roughness:.95}),trim:mat('school-dressed-stone',0xd8cfba,{roughness:.85}),
  glass:mat('school-glass',0x3a4a54,{roughness:.2,metalness:.15}),copper:mat('school-copper',0x7fa796,{roughness:.75}),
  slate:mat('school-slate',0x555b60,{roughness:.85}),flat:mat('school-flat-roof',0x8b8a85,{roughness:.95}),
  door:mat('school-door',0x3a251b,{roughness:.7}),iron:mat('school-iron',0x1f2224,{roughness:.6}),
  pale:mat('school-pale-stone',0xb9b3a6,{roughness:.9}),curtain:mat('school-curtain-glass',0x5f8ea6,{roughness:.12,metalness:.15}),
  metal:mat('school-dark-metal',0x3b4145,{roughness:.5}),sedum:mat('school-green-roof',0x71824e,{roughness:1}),
  maroon:mat('school-maroon',0x7a1732,{roughness:.8}),white:mat('school-white',0xeeebe2,{roughness:.8}),red:mat('school-flag-red',0xc22532,{roughness:.8}),
  wood:mat('school-bench',0x7a5637,{roughness:.85}),
  pavers:mat('pavers',0x96867c,{roughness:.95}),border:mat('paver-border',0xbdb4a4,{roughness:.95}),
  turf:mat('school-turf',0x3d7a48,{roughness:1}),turfAlt:mat('school-turf-alternate',0x47864f,{roughness:1}),
  court:mat('school-court-blue',0x2f6ea8,{roughness:.9}),apron:mat('school-court-apron',0x4f8f79,{roughness:.9}),navy:mat('school-field-crest',0x20273a,{roughness:.9}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
// Boxes without the faces nobody sees: OPEN lacks the back (it sits on a wall), PLATE is the front face alone, PICKET has no ends.
const without=(...sides)=>{const g=new THREE.BoxGeometry(1,1,1),i=[...g.index.array];g.setIndex([0,1,2,3,4,5].filter(k=>!sides.includes(k)).flatMap(k=>i.slice(k*6,k*6+6)));g.clearGroups();return g.toNonIndexed();};
const OPEN=without(5),PLATE=without(0,1,2,3,5),PICKET=without(2,3);
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const open=r=>r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const area=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
// The part of a ring with lo <= v <= hi. Pieces that touch a cut are joined along it; those joints get no wall.
function strip(ring,lo,hi){
  const cut=(r,k,keep)=>r.flatMap((a,i)=>{const b=r[(i+1)%r.length],ia=keep(a[1]),ib=keep(b[1]),t=(k-a[1])/(b[1]-a[1]),x=[a[0]+(b[0]-a[0])*t,k];
    return ia?(ib?[a]:[a,x]):(ib?[x]:[]);});
  return cut(cut(ring,lo,v=>v>=lo),hi,v=>v<=hi);
}

const MOUTH_WALKS=new Set([1119099428,1119099468,1119099469,1119099421,1119099422,1119099423]); // drive mouths and the closed courtyard
export async function buildBishopStrachan(l,detail='near',{ground=()=>0}={}){
  const near=detail==='near',B=new Batch(),F=schoolFrame(l);
  const P=(u,v)=>toLandmark(l,F.at(u,v)),uv=p=>F.to(p),g=(u,v)=>ground(...P(u,v));
  const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(AXIS_U[0],0,AXIS_U[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(AXIS_V[0],0,AXIS_V[1]));
  const place=(u,y,v)=>{const [x,z]=P(u,v);return new THREE.Matrix4().makeTranslation(x,y,z).multiply(basis);};
  const box=(m,u,y,v,su,sy,sv,turn=0)=>B.add(m,BOX,place(u,y,v).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeScale(su,sy,sv)));
  const solid=(m,u0,u1,y0,y1,v0,v1)=>box(m,(u0+u1)/2,(y0+y1)/2,(v0+v1)/2,u1-u0,y1-y0,v1-v0);
  const mesh=(m,list)=>B.add(m,faces(list),place(0,0,0));
  // A wall face from a to b (school axes), its outward normal n: t runs left to right seen from outside, h up from y0.
  const wall=(a,b,n,y0)=>{const d=[b[0]-a[0],b[1]-a[1]],len=Math.hypot(...d);
    if(-d[1]*n[0]+d[0]*n[1]<0)[a,b]=[b,a];
    const e=[(b[0]-a[0])/len,(b[1]-a[1])/len];
    const at=(t,h,out)=>place(a[0]+e[0]*t+n[0]*out,y0+h,a[1]+e[1]*t+n[1]*out).multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(e[0],0,e[1]),new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1])));
    return {len,at,a,e,n,y0,panel:(m,t,h,out,w,hh,dd,shape=OPEN)=>B.add(m,shape,at(t,h,out).multiply(new THREE.Matrix4().makeScale(w,hh,dd)))};};
  const edgesOf=ring=>{const s=area(ring)>0?1:-1;return ring.map((a,i)=>{const b=ring[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,d=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    return {a,b,len:L,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],n:[d[1]*s,-d[0]*s]};});};
  const upright=(m,e,y0,y1)=>{const q=[[e.a[0],y0,e.a[1]],[e.b[0],y0,e.b[1]],[e.b[0],y1,e.b[1]],[e.a[0],y1,e.a[1]]],d=[e.b[0]-e.a[0],e.b[1]-e.a[1]];mesh(m,[-d[1]*e.n[0]+d[0]*e.n[1]>0?q:q.reverse()]);};
  const cap=(m,ring,holes,y)=>{const V=r=>r.map(([u,v])=>new THREE.Vector2(u,v)),all=[...ring,...holes.flat()];
    mesh(m,THREE.ShapeUtils.triangulateShape(V(ring),holes.map(V)).map(t=>{const f=t.map(i=>[all[i][0],y,all[i][1]]);
      return (f[1][0]-f[0][0])*(f[2][2]-f[0][2])-(f[1][2]-f[0][2])*(f[2][0]-f[0][0])>0?f.reverse():f;}));};
  const arch=(w,h,point=.35)=>{const s=new THREE.Shape(),k=h-w*point;s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,k);s.quadraticCurveTo(w/2,h-w*.06,0,h);s.quadraticCurveTo(-w/2,h-w*.06,-w/2,k);s.closePath();return new THREE.ShapeGeometry(s,5);};
  // A mullioned window: dressed surround with quoins, dark glass, stone mullions and a transom.
  const windowAt=(W,t,h,w,hh,lights,out=0)=>{
    if(!near){W.panel(M.glass,t,h,out+.05,w,hh,.06,PLATE);return;}
    W.panel(M.trim,t,h,out+.05,w+.44,hh+.44,.14);W.panel(M.glass,t,h,out+.1,w,hh,.08,PLATE);
    for(let i=1;i<lights;i++)W.panel(M.trim,t-w/2+w*i/lights,h,out+.15,.12,hh,.08);
    W.panel(M.trim,t,h+hh*.16,out+.15,w,.1,.08);
    for(const s of [-1,1])for(const k of [-.36,.06,.42])W.panel(M.trim,t+s*(w/2+.36),h+hh*k,out+.04,.36,.34,.13,PLATE);
  };
  // Battlements: a dressed band with low merlons, set on the wall head.
  const battlement=(W,h)=>{W.panel(M.trim,W.len/2,h+.12,-.06,W.len+.1,.26,.42);const n=Math.max(1,Math.round(W.len/3.3)),s=W.len/n;
    for(let i=0;i<n;i++){W.panel(M.stone,(i+.5)*s,h+.56,-.1,s*.62,.64,.32);if(near)W.panel(M.trim,(i+.5)*s,h+.92,-.1,s*.62+.12,.12,.42);}};
  // Rubble: single quads of a lighter or darker stone scattered over a wall face.
  const rubble=(W,h0,h1,seed,density=.6)=>{if(!near)return;const n=Math.round(W.len*(h1-h0)*density);const light=[],dark=[];
    for(let i=0;i<n;i++){const k=seed*911+i*7,w=.4+hash(k)*.55,h=.16+hash(k+1)*.16,t=w/2+hash(k+2)*Math.max(0,W.len-w),y=h0+h/2+hash(k+3)*(h1-h0-h),m=W.at(t,y,.025).elements;
      const c=[m[12],m[13],m[14]],X=[m[0],m[1],m[2]],q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[c[0]+X[0]*a*w/2,c[1]+b*h/2,c[2]+X[2]*a*w/2]);(hash(k+4)<.5?light:dark).push(q);}
    if(light.length)B.add(M.stoneLight,faces(light));if(dark.length)B.add(M.stoneDark,faces(dark));};
  // A gabled roof along `axis` over a rectangle; stone gable ends with a dressed coping.
  const gable=(m,u0,u1,v0,v1,y,rise,axis,ends=[true,true])=>{
    const p=(a,c,h)=>axis==='u'?[a,h,c]:[c,h,a],[a0,a1,c0,c1]=axis==='u'?[u0,u1,v0,v1]:[v0,v1,u0,u1],cm=(c0+c1)/2,f=axis==='u'?q=>q:q=>[...q].reverse();
    mesh(m,[f([p(a0,c1,y),p(a1,c1,y),p(a1,cm,y+rise),p(a0,cm,y+rise)]),f([p(a1,c0,y),p(a0,c0,y),p(a0,cm,y+rise),p(a1,cm,y+rise)])]);
    [[a0,false],[a1,true]].forEach(([a,far],i)=>{if(!ends[i])return;const tri=[p(a,c0,y),p(a,c1,y),p(a,cm,y+rise)];
      mesh(M.stone,[tri]);mesh(M.stone,[[...tri].reverse()]);
      const half=(c1-c0)/2,L=Math.hypot(half,rise),ang=Math.atan2(rise,half),s=far?-.1:.1;
      for(const k of [-1,1]){const [u,yy,v]=p(a+s,cm+k*half/2,y+rise/2+.12);
        const rot=axis==='u'?new THREE.Matrix4().makeRotationX(k*ang):new THREE.Matrix4().makeRotationZ(-k*ang),size=axis==='u'?[.5,.24,L+.2]:[L+.2,.24,.5];
        B.add(M.trim,BOX,place(u,yy,v).multiply(rot).multiply(new THREE.Matrix4().makeScale(...size)));}
      const [u,yy,v]=p(a+s,cm,y+rise+.55);box(M.trim,u,yy,v,.34,1.1,.34);});
  };
  const hip=(m,u0,u1,v0,v1,y,rise)=>{const half=Math.min(u1-u0,v1-v0)/2,r=u1-u0>v1-v0?[[u0+half,(v0+v1)/2],[u1-half,(v0+v1)/2]]:[[(u0+u1)/2,v0+half],[(u0+u1)/2,v1-half]];
    const [A,C]=r.map(([u,v])=>[u,y+rise,v]),a=[u0,y,v0],b=[u1,y,v0],c=[u1,y,v1],d=[u0,y,v1];
    mesh(m,u1-u0>v1-v0?[[d,c,C,A],[b,a,A,C],[a,d,A],[c,b,C]]:[[d,c,C],[b,a,A],[a,d,C,A],[c,b,A,C]]);};

  const outline=open(l.points).map(uv),extra=id=>open(l.extras.find(e=>e.osmId===id).points).map(uv),holes=COURTYARDS.map(extra);
  const door=g(-3.9,6),yA=door,yB=g(24,-66),yC=g(24,-100),low=-1;
  const H=10.2,FLOORS=[2.65,7.15];
  // Which outside edges are not a plain heritage wall.
  const isTower=e=>e.mid[1]>-.5&&e.mid[0]>-8.2&&e.mid[0]<.4,isChapel=e=>e.n[0]<-.7&&e.mid[1]<-49&&e.mid[1]>-74;
  const isHouse=e=>e.mid[0]>22.5&&e.mid[1]<-29.5&&e.mid[1]>-46,isPorch=e=>isHouse(e)&&e.mid[0]>49.5;
  // Two-storey bays and the oriel of the front, in stone: [u, face v, storeys].
  const BAYS=[[-22.6,-1,2],[14.2,-1,1],[37.5,-4.6,2]];
  const ZONES=[{lo:-47.8,hi:99,y:yA,hole:holes[0]},{lo:-92.4,hi:-47.8,y:yB,hole:holes[1]}];
  ZONES.forEach((Z,zi)=>{
    const ring=strip(outline,Z.lo,Z.hi),top=Z.y+H,cutAt=v=>Math.abs(v-Z.lo)<1e-6||Math.abs(v-Z.hi)<1e-6;
    cap(M.flat,ring,[Z.hole],top-.05);
    for(const e of edgesOf(Z.hole))upright(M.stone,{...e,n:e.n.map(v=>-v)},Z.y-1.5,top);
    edgesOf(ring).forEach((e,i)=>{
      if(e.len<.05)return;
      if(cutAt(e.a[1])&&cutAt(e.b[1])&&Math.abs(e.a[1]-e.b[1])<1e-6){if(zi===1)upright(M.stone,e,Z.y,top);return;} // the higher back range shows over the front one
      upright(M.stone,e,low,top);if(isTower(e))return;
      const W=wall(e.a,e.b,e.n,Z.y);
      if(e.len>1.2)rubble(W,.6,H-.2,i+zi*200);
      if(near){W.panel(M.trim,e.len/2,.45,.05,e.len+.1,.16,.14);W.panel(M.trim,e.len/2,4.95,.05,e.len+.1,.18,.14);}
      if(!isHouse(e)||isPorch(e))battlement(W,H);
      if(e.len<2.4)return;
      if(isChapel(e)&&e.len>4){ // tall lancets between buttresses
        const n=Math.max(1,Math.round(e.len/3.9)),s=e.len/n;
        for(let k=0;k<n;k++){const t=(k+.5)*s;B.add(M.trim,arch(2.1,6.7,.8),W.at(t,1.9,.06));B.add(M.glass,arch(1.6,6.2,.8),W.at(t,2.1,.1));W.panel(M.trim,t,4.6,.14,.12,5,.08);W.panel(M.trim,t,4.6,.14,1.6,.12,.08);
          W.panel(M.stone,k*s+.1,3.8,.4,.7,7.6,.9);W.panel(M.trim,k*s+.1,7.75,.36,.84,.3,1);}
        return;}
      const bays=Math.max(1,Math.floor(e.len/4.15)),s=e.len/bays;
      for(let k=0;k<bays;k++){const t=(k+.5)*s,q=[W.a[0]+W.e[0]*t,W.a[1]+W.e[1]*t],bay=BAYS.find(([u,v])=>e.n[1]>.7&&Math.abs(q[1]-v)<1&&Math.abs(q[0]-u)<3);
        const w=Math.min(2.5,s*.6),lights=w>1.9?3:2;
        FLOORS.forEach((h,f)=>{if(f===0&&isHouse(e)&&e.n[0]>.7&&e.mid[0]>51)return;if(!bay||bay[2]===1&&f===0)windowAt(W,t,h,w,f?2.5:2.35,lights);});}
    });
  });
  for(const [u,v,storeys] of BAYS){ // canted fronts read as flat stone bays glazed on three sides
    const y0=storeys===2?yA-.6:yA+4.9,W=wall([u-1.9,v+1.15],[u+1.9,v+1.15],[0,1],yA);
    solid(M.trim,u-1.9,u+1.9,y0,yA+H+.1,v-.2,v+1.15);
    if(storeys===1)solid(M.trim,u-1.3,u+1.3,yA+4.4,yA+4.95,v-.2,v+.7);
    for(const [f,h] of FLOORS.entries()){if(storeys===1&&f===0)continue;
      W.panel(M.glass,1.9,h,.03,3.2,2.5,.08);
      for(let i=1;i<5;i++)W.panel(M.trim,.3+3.2*i/5,h,.08,.13,2.5,.1);W.panel(M.trim,1.9,h+.4,.08,3.2,.12,.1);
      for(const s of [-1,1])box(M.glass,u+s*1.9,yA+h,v+.55,.08,2.4,.8);}
    battlement(W,H+.1);
  }
  // Pitched roofs: copper behind the battlements of the front ranges, the chapel, and the gabled house on the drop-off side.
  hip(M.copper,-26.4,21.4,-16.2,-2,yA+H,2.1);hip(M.copper,24,51,-19.4,-5.6,yA+H,2);hip(M.copper,-34,-21,-44.5,-10.5,yA+H,2);
  hip(M.copper,13,45,-68.5,-60.9,yB+H,1.6);
  gable(M.copper,-33,-19.6,-73.6,-49.4,yB+H-.6,7.6,'v');
  const south=wall([-33,-49.4],[-19.6,-49.4],[0,1],yB+H-.6);B.add(M.trim,arch(2.6,4.2,.8),south.at(6.7,.9,.12));B.add(M.glass,arch(2.1,3.7,.8),south.at(6.7,1.1,.16));
  gable(M.slate,23,49.4,-45.8,-29.6,yA+H-.12,6.9,'u',[false,true]);
  if(near){const E=wall([51.4,-45.7],[51.4,-38.3],[1,0],yA),mid=3.7; // the arched side door by the parking bays
    E.panel(M.trim,mid,2,.2,3.2,4.1,.36);B.add(M.door,arch(2,3.3),E.at(mid,0,.4));B.add(M.trim,arch(1.2,2.6,.8),wall([49.4,-45.8],[49.4,-29.6],[1,0],yA+H).at(8.1,1.2,.08));}
  // The entrance tower: battlemented, a taller stair turret on its west corner, a stepped buttress on the east one.
  {
    const [u0,u1]=TOWER.u,[v0,v1]=TOWER.v,T=yA+TOWER.height;
    solid(M.stone,u0,u1,yA-1.2,T,v0,v1);
    solid(M.stone,u0-.25,u0+2.7,yA-1.2,T+1.9,v1-3,v1+.3);
    solid(M.stone,u1-1.1,u1+.45,yA-1.2,yA+13.4,v1-2.4,v1+.35);solid(M.trim,u1-1.2,u1+.5,yA+13.3,yA+13.65,v1-2.5,v1+.42);
    solid(M.trim,u0-.35,u0+2.8,T+1.6,T+1.85,v1-3.1,v1+.4);
    const S=wall([u0+2.7,v1],[u1,v1],[0,1],yA),full=wall([u0,v1],[u1,v1],[0,1],yA),sides=[wall([u0,v0],[u0,v1-3],[-1,0],yA),wall([u1,v0],[u1,v1],[1,0],yA),wall([u0,v0],[u1,v0],[0,-1],yA)];
    battlement(S,TOWER.height);for(const W of sides)battlement(W,TOWER.height);
    solid(M.stone,u0-.1,u0+.5,T+1.85,T+2.4,v1-.4,v1+.2);solid(M.stone,u0+2,u0+2.6,T+1.85,T+2.4,v1-.4,v1+.2);solid(M.stone,u0-.1,u0+.5,T+1.85,T+2.4,v1-3,v1-2.4);
    rubble(full,4.8,TOWER.height-.8,901,.8);rubble(sides[0],H,TOWER.height-.8,902);rubble(sides[1],1,TOWER.height-.8,903);
    rubble(wall([u0-.25,v1+.3],[u0+2.7,v1+.3],[0,1],yA),.6,TOWER.height+1.4,904,.8);rubble(wall([u1-1.1,v1+.35],[u1+.45,v1+.35],[0,1],yA),.6,13,905,.8);
    const c=4.45; // the door's axis along the tower front
    windowAt(full,c,14.6,1.7,1.7,3);
    full.panel(M.trim,c,9.9,.07,.8,3.6,.18);full.panel(M.trim,c,9.9,.08,1.7,1,.2);full.panel(M.stoneDark,c,10.1,.18,.36,1.3,.08); // the carved niche
    full.panel(M.trim,c,2.15,.12,3.5,4.4,.3);full.panel(M.trim,c,4.5,.22,3.9,.26,.46);
    B.add(M.iron,arch(2.5,3.65),full.at(c,.02,.29));B.add(M.door,arch(2.2,3.4),full.at(c,.02,.31));
    if(near){full.panel(M.iron,c,1.6,.33,.05,3.1,.03);for(const s of [-1,1]){full.panel(M.iron,c+s*2.15,2.9,.4,.24,.5,.24);full.panel(M.white,c+s*2.15,2.9,.42,.16,.34,.24);}
      windowAt(sides[1],4.5,14.6,1.2,1.6,2);windowAt(sides[0],2.5,14.6,1.2,1.6,2);
      solid(M.border,-7,-.9,yA-.3,yA+.05,v1+.3,v1+2);}
    // The Canadian flag that flies over the tower.
    flag(-3.4,T,.5,6.5);
  }
  function flag(u,y,v,h){
    B.add(M.white,new THREE.CylinderGeometry(.05,.08,h,6),place(u,y+h/2,v));
    if(!near)return;const top=y+h-.85;for(const [k,w,m] of [[.45,.7,M.red],[1.4,1.2,M.white],[2.35,.7,M.red]])box(m,u+k,top,v,w,1.4,.04);
    const leaf=new THREE.Shape([[0,.46],[.1,.25],[.23,.3],[.18,.05],[.36,.13],[.44,-.02],[.2,-.22],[.05,-.2],[.04,-.42]].flatMap((p,i,a)=>[p]).concat([[-.04,-.42],[-.05,-.2],[-.2,-.22],[-.44,-.02],[-.36,.13],[-.18,.05],[-.23,.3],[-.1,.25]]).map(([a,b])=>new THREE.Vector2(a,b)));
    const L=new THREE.ShapeGeometry(leaf);B.add(M.red,L,place(u+1.4,top,v+.03));B.add(M.red,L,place(u+1.4,top,v-.03).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  }
  // The later ranges to the north: pale stone, ribbon windows; the athletic wing is a storey lower down the slope.
  {
    const ring=strip(outline,-137,-92.4),top=yC+9.2;cap(M.flat,ring,[],top-.05);
    for(const e of edgesOf(ring)){if(e.len<.05)continue;const cutLine=Math.abs(e.a[1]-e.b[1])<1e-6&&(Math.abs(e.a[1]+92.4)<1e-6);if(cutLine)continue;
      upright(M.pale,e,low,top);const W=wall(e.a,e.b,e.n,yC);W.panel(M.metal,e.len/2,9.25,0,e.len+.1,.3,.4);
      if(e.len>4&&e.mid[1]>-136)for(const h of [2.4,6.4]){W.panel(M.glass,e.len/2,h,.05,e.len-1.6,1.7,.08);if(near)for(let t=2.4;t<e.len-1;t+=2.4)W.panel(M.metal,t,h,.1,.1,1.7,.08);}}
    solid(M.white,-12,-2,top,top+1.8,-112,-104);solid(M.white,4,15,top,top+1.4,-124,-117);
    const wing=(id,base,h,m)=>{const r=extra(id);cap(m,r,[],base+h);for(const e of edgesOf(r))upright(M.pale,e,Math.min(low,base-1),base+h);return edgesOf(r);};
    const yN=g(-10,-166),E=wing(NORTH_WING,yN,13,M.flat);wing(GREEN_ROOF_WING,yN,8.6,M.sedum);
    solid(M.metal,-32.4,9.6,yN+13,yN+13.35,-165.6,-141);
    for(const e of E){if(e.len<5||e.mid[1]>-141&&e.n[1]>-.7)continue;const W=wall(e.a,e.b,e.n,yN);
      W.panel(M.curtain,e.len/2,8.6,.08,e.len-1.2,8,.12);if(near){for(let t=.6;t<=e.len-.5;t+=1.7)W.panel(M.metal,t,8.6,.17,.08,8,.1);for(const h of [4.6,7.2,8.7,12.6])W.panel(M.metal,e.len/2,h,.17,e.len-1.2,.12,.12);}
      if(e.len>8)W.panel(M.glass,e.len/2,1.9,.06,e.len*.7,2.6,.08);}
  }
  // Ground laid on the runtime relief, in u/v cells.
  const lay=(m,u0,u1,v0,v1,lift,step=3)=>{const q=[],nu=Math.max(1,Math.ceil((u1-u0)/step)),nv=Math.max(1,Math.ceil((v1-v0)/step)),p=(u,v)=>{const [x,z]=P(u,v);return [x,ground(x,z)+lift,z];};
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=u0+(u1-u0)*i/nu,b=u0+(u1-u0)*(i+1)/nu,c=v0+(v1-v0)*j/nv,d=v0+(v1-v0)*(j+1)/nv;q.push([p(a,d),p(b,d),p(b,c),p(a,c)]);}B.add(m,faces(q));};
  const extent=id=>{const r=extra(id);return [Math.min(...r.map(p=>p[0])),Math.max(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),Math.max(...r.map(p=>p[1]))];};
  {
    const [u0,u1,v0,v1]=extent(FIELD),n=10,s=(u1-u0)/n,L=.13,um=(u0+u1)/2,vm=(v0+v1)/2;
    for(let i=0;i<n;i++)lay(i%2?M.turfAlt:M.turf,u0+i*s,u0+(i+1)*s,v0,v1,.1);
    const line=(a,b,c,d)=>lay(M.white,a,b,c,d,L);
    if(near){for(const v of [v0+1.5,v1-1.5])line(u0+2,u1-2,v-.06,v+.06);for(const u of [u0+2,um,u1-2])line(u-.06,u+.06,v0+1.5,v1-1.5);
      for(const k of [-1,1]){const e=k<0?u0+2:u1-2,i=e-k*11;line(i-.06,i+.06,vm-10,vm+10);for(const v of [vm-10,vm+10])line(Math.min(e,i),Math.max(e,i),v-.06,v+.06);
        const y=g(e,vm);for(const v of [-2.75,2.75])box(M.white,e,y+1.1,vm+v,.1,2.2,.1);box(M.white,e,y+2.2,vm,.1,.1,5.6);box(DM.net,e+k*.9,y+1.05,vm,.02,2.1,5.5);}
      const disc=(r,m,lift,inner=0)=>{const q=[],p=(a,rr)=>{const [x,z]=P(um+Math.cos(a)*rr,vm+Math.sin(a)*rr);return [x,ground(x,z)+lift,z];};for(let i=0;i<40;i++){const a=i/40*Math.PI*2,b=(i+1)/40*Math.PI*2;q.push(inner?[p(b,inner),p(b,r),p(a,r),p(a,inner)]:[p(0,0),p(b,r),p(a,r)]);}B.add(m,faces(q.map(f=>[...f].reverse()).map(f=>f.reverse())));};
      disc(6.6,M.navy,.14);disc(6.6,M.white,.17,6);disc(4.4,M.white,.17,4.1);
      for(const it of textBoxes('BSS',{height:2.4,stroke:.17,depth:.02}))B.add(M.white,BOX,place(um,g(um,vm)+.19,vm-1.2).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI/2)).multiply(it.matrix));}
  }
  for(const id of COURTS){const [u0,u1,v0,v1]=extent(id);lay(M.apron,u0,u1,v0,v1,.1,2);if(!near){lay(M.court,u0+2,u1-2,v0+2,v1-2,.13);continue;}
    const c=(u0+u1)/2,m=(v0+v1)/2,hw=Math.min(5.485,(u1-u0)/2-.8),hl=Math.min(11.885,(v1-v0)/2-.8),y=g(c,m);lay(M.court,c-hw,c+hw,m-hl,m+hl,.13,2);
    for(const v of [m-hl,m+hl])lay(M.white,c-hw,c+hw,v-.05,v+.05,.16);for(const k of [-1,-.75,.75,1])lay(M.white,c+hw*k-.04,c+hw*k+.04,m-hl,m+hl,.16);
    for(const k of [-.54,.54])lay(M.white,c-hw*.75,c+hw*.75,m+hl*k-.04,m+hl*k+.04,.16);lay(M.white,c-.04,c+.04,m-hl*.54,m+hl*.54,.16);
    box(DM.net,c,y+.52,m,hw*2+.8,.95,.02);for(const k of [-1,1])box(M.iron,c+k*(hw+.4),y+.55,m,.1,1.1,.1);}
  // The forecourt: the brick-paved drive on its mapped area, a dressed kerb, the walks, and the steps down to the lawn.
  const drive=open(l.refs.find(r=>r.osmId===DRIVE).points).map(p=>toLandmark(l,p));B.add(M.pavers,drape(drive,ground,.07));
  lay(M.pavers,-34,-27.7,37.3,43.6,.07,2);lay(M.pavers,19.1,25.8,36.4,43.6,.07,2); // the two mouths, to the sidewalk
  if(near){
    const dv=drive.map((p,i)=>open(l.refs.find(r=>r.osmId===DRIVE).points)[i]).map(uv),kerbs=[dv.slice(1,10),dv.slice(11,32),dv.slice(33,42)];
    for(const k of kerbs)B.add(M.border,ribbon(k.map(q=>P(...q)),ground,.22,.12));
    // The school's own walks (untagged private footways); the short ones across the drive mouths are the street's.
    for(const p of l.paths)if(p.tags?.highway==='footway'&&!p.tags.footway&&!MOUTH_WALKS.has(p.osmId)&&uv(p.points[0])[1]>-60)B.add(M.border,ribbon(p.points.map(q=>toLandmark(l,q)),ground,.85,.06));
    lay(M.border,STEPS.u-6.6,STEPS.u+6.6,12.2,STEPS.from+.05,.065,1.5); // the top landing, from the drive to the first step
    for(let i=0;i<STEPS.count;i++){const v0=STEPS.from+i*STEPS.tread,half=STEPS.half+i*.12,y=g(STEPS.u,v0+STEPS.tread/2)+.03;solid(i%2?M.trim:M.border,STEPS.u-half,STEPS.u+half,y-.5,y+.02,v0,v0+STEPS.tread+.04);}
    lay(M.border,STEPS.u-7,STEPS.u+7,STEPS.from+STEPS.count*STEPS.tread,STEPS.from+STEPS.count*STEPS.tread+2.6,.06,1.5); // the paved landing on the lawn
    URNS.forEach(([u,v],i)=>{const y=g(u,v),[x,z]=P(u,v);B.add(M.trim,new THREE.LatheGeometry([[0,0],[.34,0],[.34,.14],[.16,.24],[.2,.42],[.46,.72],[.5,.86],[0,.8]].map(q=>new THREE.Vector2(...q)),14),place(u,y,v));flowering(B,DM.shrub,DM.flowerRed,[x,z],y+.8,.62,i*17);flowering(B,DM.shrubLight,DM.flowerViolet,[x,z],y+1.05,.4,i*31);});
    for(const [u,v,turn] of BENCHES){const y=g(u,v);box(M.wood,u,y+.45,v,1.8,.07,.5,turn);box(M.wood,u,y+.78,v+.24,1.8,.36,.06,turn);for(const k of [-.75,.75])box(M.iron,u+k*Math.cos(turn),y+.22,v-k*Math.sin(turn),.08,.45,.45,turn);}
    LAMPS.forEach(([u,v],i)=>{const y=g(u,v);B.add(M.iron,new THREE.CylinderGeometry(.05,.08,3.6,6),place(u,y+1.8,v));box(M.white,u,y+3.8,v,.3,.42,.3);box(M.iron,u,y+4.06,v,.42,.1,.42);
      if(i<4){box(M.maroon,u+.45,y+2.6,v,.7,1.5,.03);box(M.white,u+.45,y+2.05,v,.7,.12,.04);}});
    // Clipped shrubs along the foot of the front, clear of the door.
    for(const [a,b,v] of [[1.6,20.6,.3],[24,50.5,-3.4],[-26,-20,.4],[-15,-9.4,.4]])for(let u=a;u<b;u+=1.9)shrub(B,hash(u*3)<.5?DM.shrub:DM.shrubLight,P(u,v),g(u,v),.75+hash(u)*.25,Math.round(u*7+99));
  }
  // Gate piers with gabled caps, wing walls, and the name wall behind the fence, facing Lonsdale Rd.
  for(const [u,v] of PIERS){const y=g(u,v);solid(M.trim,u-.6,u+.6,y-.4,y+.45,v-.6,v+.6);solid(M.stoneLight,u-.5,u+.5,y+.4,y+2.5,v-.5,v+.5);solid(M.trim,u-.62,u+.62,y+2.5,y+2.72,v-.62,v+.62);
    gable(M.trim,u-.55,u+.55,v-.55,v+.55,y+2.7,.95,'v',[false,false]);mesh(M.trim,[[[u-.55,y+2.7,v+.55],[u+.55,y+2.7,v+.55],[u,y+3.65,v+.55]],[[u+.55,y+2.7,v-.55],[u-.55,y+2.7,v-.55],[u,y+3.65,v-.55]]]);
    if(near)for(const k of [.9,1.45,2])for(const s of [-1,1])box(M.trim,u+s*.36,y+k,v+.5,.3,.3,.06);}
  for(const [[a,v],[b]] of WING_WALLS){const y=Math.max(g(a,v),g(b,v));solid(M.stoneLight,a,b,y-.8,y+1.15,v-.24,v+.24);solid(M.trim,a-.05,b+.05,y+1.15,y+1.32,v-.32,v+.32);}
  {const {u,v,width,height}=SIGN,y=g(u,v);solid(M.trim,u-width/2,u+width/2,y-.4,y+height,v-.25,v+.25);solid(M.stone,u-width/2-.15,u+width/2+.15,y-.4,y+.2,v-.3,v+.3);
    if(near){solid(M.maroon,u-width/2+.2,u+width/2-.2,y+.38,y+height-.15,v+.24,v+.28);for(const [t,h,s] of [['THE BISHOP STRACHAN SCHOOL',.78,.2],['298 LONSDALE ROAD',.5,.12]])for(const it of textBoxes(t,{height:s,stroke:.15,depth:.03}))B.add(M.white,BOX,place(u,y+h,v+.28).multiply(it.matrix));}}
  flag(FLAGPOLE[0],g(...FLAGPOLE),FLAGPOLE[1],9);
  if(near){
    // Chain-link round the field; hedges, beds and playground from the mapped ways; iron railings along the streets.
    addDressing(B,schoolDressing(l,e=>!IRON_FENCES.has(e.osmId)),ground,{fence:2.4,courtFence:2.4,trails:false});
    for(const f of dressingLayout(schoolDressing(l,e=>IRON_FENCES.has(e.osmId))).fences)for(const r of f.runs){
      const a=uv(r.a),b=uv(r.b),len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(len/2.4)),turn=-Math.atan2(b[1]-a[1],b[0]-a[0]);
      for(let i=0;i<n;i++){const q=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],m=q((i+.5)/n),y=g(...m),s=len/n;
        for(const h of [.2,1.12])box(M.iron,m[0],y+h,m[1],s,.05,.04,turn);const p=q(i/n);box(M.iron,p[0],g(...p)+.68,p[1],.09,1.36,.09,turn);
        for(let k=1;k<11;k++){const c=q((i+k/11)/n);B.add(M.iron,PICKET,place(c[0],y+.68,c[1]).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeScale(.03,1.1,.03)));}}}
  }
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;for(const m of B.meshes(l.id))root.add(m);
  root.userData={landmark:l.id,osmId:l.osmId,detail,spec:'0104'};return root;
}
