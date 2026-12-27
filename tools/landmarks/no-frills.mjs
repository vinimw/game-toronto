// No Frills, 755 Mount Pleasant Rd (docs/specs/0096, redone in 0192). Frame: src/landmark-frame.js (outline OSM 110480787, `building=retail`).
// SOURCES: the OSM outline, the shop node (754637562), the `entrance=main` node (11961682097), and (spec 0192) a public street-level photo of the
// store (May 2026) that was looked at for the proportions only; no image is used, traced or shipped. The front is the 16.8 m the outline draws as two
// collinear edges, the door dead centre: light-grey precast panels, a produce-poster bay on the north side, the entrance set under a shallow canopy,
// frosted windows on the south side and the big yellow sign standing above the roofline. The Forest Hill Village storefront treatment (spec 0088,
// PR 81) holds: deep windows set back from the wall, a recessed entrance with sliding doors, a sign, a canopy and the sales floor seen through the glass.
// ESTIMATED: the interior and everything the photo does not show (the sides). The sign is the game's block letters in the chain's colours (red NO,
// black FRILLS) with no shield or speech bubble artwork copied. Nobody can walk in yet.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {noFrillsLayout,NF,NO_FRILLS_ID} from '../../src/no-frills.js';

const M={
  wall:mat('grey-precast',0xb0b1b2,{roughness:.9}),
  joint:mat('panel-joint',0x8d8c87,{roughness:.95}),
  base:mat('wall-base',0x7b7c7e,{roughness:.92}),
  coping:mat('coping',0xd6d7d8,{roughness:.8}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
  yellow:mat('sign-yellow',0xffd21a,{roughness:.5,emissive:0x5a4600}),
  black:mat('sign-letters',0x1c1c1a,{roughness:.5}),
  red:mat('sign-red',0xd5222a,{roughness:.5}),
  blue:mat('sign-blue',0x1f3f94,{roughness:.5}),
  white:mat('sign-white',0xf4f2ec,{roughness:.5}),
  frame:mat('storefront-frame',0x3b3e40,{roughness:.45,metalness:.15}),
  glass:mat('shop-glass',0x9fb3ba,{roughness:.05,metalness:.15,transparent:true,opacity:.28,depthWrite:false}),
  frosted:mat('frosted-glass',0xdfe7ea,{roughness:.3,transparent:true,opacity:.55,depthWrite:false}),
  darkGlass:mat('far-glass',0x34444c,{roughness:.15,metalness:.15}),
  dark:mat('dark-door',0x2b2c2d,{roughness:.8}),
  posterGreen:mat('window-poster-green',0x6fae3a,{roughness:.7}),
  posterRed:mat('window-poster-red',0xd8352a,{roughness:.7}),
  posterOrange:mat('window-poster-orange',0xf08a24,{roughness:.7}),
  lit:mat('lighting:store-glow',0xf4eedc,{roughness:.6,emissive:0x6a6658}),
  floor:mat('interior-floor',0xd6d1c4,{roughness:.6}),
  ceiling:mat('interior-ceiling',0xf1f0ec,{roughness:.9,side:THREE.DoubleSide}),
  interior:mat('interior-wall',0xeae6dc,{roughness:.9,side:THREE.DoubleSide}),
  shelf:mat('shelf',0xe4e2dc,{roughness:.7}),
  counter:mat('checkout',0x6d7276,{roughness:.6}),
  belt:mat('checkout-belt',0x1f2022,{roughness:.8}),
  steel:mat('steel',0xb9bdc0,{roughness:.35,metalness:.15}),
  goods:[0xc8332b,0x2f6fb3,0xf0a12a,0x3f8f45,0xe8e0c8,0x7a3f8f,0xd9c23a].map((c,i)=>mat(`goods-${i}`,c,{roughness:.8})),
  produce:[0x6fae3a,0xd8452b,0xf08a24,0xe9cf3a].map((c,i)=>mat(`produce-${i}`,c,{roughness:.85})),
};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,12);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

export function buildNoFrills(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near',L=noFrillsLayout(l),P=p=>toLandmark(l,p);
  const ring=solid(l.points.slice(0,-1).map(P)),front=L.front.map(e=>({...e,a:P(e.a),b:P(e.b),mid:P(e.mid)}));
  const main=front[0],door=L.entrance.t,LEN=main.length;
  const datum=Math.max(...front.flatMap(e=>[e.a,e.b]).map(p=>ground(...p))),Y=y=>datum+y,low=Math.min(...ring.map(p=>ground(...p)))-1;
  const G=NF.ground,PAR=NF.parapet,GLASS=NF.glass,SET=.45;
  // `p` is the distance from the north end of the front (the left, seen from the street), the way the photo reads; `t` runs the other way along the edge.
  const T=p=>LEN-p*LEN/17.2;
  const at=(e,t,out=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*out,e.a[1]+e.d[1]*t+e.normal[1]*out];
  const yawOf=e=>-Math.atan2(e.d[1],e.d[0]);
  const box=(m,e,t,out,y,s)=>{const q=at(e,t,out);B.add(m,BOX,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e))).multiply(new THREE.Matrix4().makeScale(...s)));};
  const cyl=(m,e,t,out,y,s)=>{const q=at(e,t,out);B.add(m,CYL,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e))).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)).multiply(new THREE.Matrix4().makeScale(...s)));};
  // Block letters on the wall of `e`, centred on `t`, from baseline `y`; `at` (m along the line, from the centre) shifts a word within a line.
  const text=(str,e,t,y,h,m,out,{stroke=.2,advance=.86}={})=>{const q=at(e,t,out),mm=new THREE.Matrix4().makeTranslation(q[0],Y(y),q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1])));
    for(const {geometry,matrix} of textBoxes(str,{height:h,stroke,depth:.08,advance}))B.add(m,geometry,mm.clone().multiply(matrix));};
  // Letters: the line runs south (the reader's right); `shift` moves its centre along it (positive = south = smaller t).
  const word=(str,t,shift,y,h,m,out,o={})=>text(str,main,t-shift,y,h,m,out,o);
  const root=new THREE.Group();root.name=`landmark:${NO_FRILLS_ID}:${detail}`;
  const finish=()=>{for(const mesh of B.meshes(NO_FRILLS_ID))root.add(mesh);root.userData={landmark:NO_FRILLS_ID,osmId:l.osmId,detail,spec:'0192'};return root;};

  // The sign: a yellow panel 11.6 m wide and 2.4 m high that stands above the grey wall, a pale cornice over it, the name in the chain's colours.
  const sign=()=>{const w=NF.signWidth*LEN/17.2,c=T(8.25),y=(NF.signBottom+NF.signTop)/2,h=NF.band;
    box(M.yellow,main,c,.2,Y(y),[w,h,.36]);
    box(M.coping,main,c,.25,Y(NF.signTop+.17),[w+.5,.3,.5]);box(M.coping,main,c,.25,Y(NF.signBottom-.07),[w+.1,.14,.42]);
    // NOFRILLS: NO in red, FRILLS in black, as wide as the real lettering (about 4.9 m), with the small slogan under it.
    const lh=.68,A=.98,pitch=A*lh,whole=(8*A-(A-.8))*lh,base=y-.4;
    word('NO',c,.15-whole/2+(2*A-(A-.8))*lh/2,base,lh,M.red,.42,{stroke:.21,advance:A});
    word('FRILLS',c,.15-whole/2+2*pitch+(6*A-(A-.8))*lh/2,base,lh,M.black,.42,{stroke:.21,advance:A});
    // The shield mark to the north (left) of the name.
    box(M.blue,main,c+3.2,.42,Y(y-.05),[.78,.86,.06]);box(M.white,main,c+3.2,.46,Y(y-.05),[.3,.3,.04]);box(M.red,main,c+3.2,.49,Y(y-.05),[.18,.18,.04]);
    return {c,w,y,h,base};};
  const finishSign=({c,w,y,base})=>{
    word("WON'T BE BEAT",c,.6,base-.62,.3,M.red,.42,{stroke:.2,advance:.98});
    // The speech bubble over the south end of the sign.
    cyl(M.red,main,c-3.0,.46,Y(y+.85),[.6,.12,.4]);word("JESSE'S",c,3.0,y+.79,.15,M.white,.53,{stroke:.2,advance:.98});};
  // Shell: the grey block under a flat roof and a light coping. Far: the massing, the dark glass and the sign.
  B.add(M.base,prism(ring,low,datum-.02,{top:false}));
  B.add(M.wall,prism(ring,Y(near?G:0),Y(PAR),{top:false,bottom:near}));
  B.add(M.roof,prism(ring,Y(PAR)-.6,Y(PAR)-.55));
  B.add(M.coping,prism(ring,Y(PAR),Y(PAR+.14),{top:true}));
  if(!near){box(M.darkGlass,main,T(8.4),.03,Y(GLASS/2+.2),[LEN-.6,GLASS-.4,.05]);const s=sign();finishSign(s);return finish();}

  // The sides of the block: panel walls with joints, on every ring edge that is not the wall of the door.
  const onMain=(p)=>{const dt=(p[0]-main.a[0])*main.d[0]+(p[1]-main.a[1])*main.d[1],off=Math.abs((p[0]-main.a[0])*main.normal[0]+(p[1]-main.a[1])*main.normal[1]);return off<.05&&dt>-.05&&dt<LEN+.05;};
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];
    if(onMain(a)&&onMain(b))continue;
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
    const rot=new THREE.Matrix4().makeRotationY(-Math.atan2(b[1]-a[1],b[0]-a[0])),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const put=(m,s,y,dx=0)=>B.add(m,BOX,new THREE.Matrix4().makeTranslation(mid[0],Y(y),mid[1]).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(dx,0,0)).multiply(new THREE.Matrix4().makeScale(...s)));
    put(M.wall,[len,G,.3],G/2);put(M.base,[len+.05,.6,.36],.3);
    for(let k=1;k<Math.floor(len/1.6);k++)put(M.joint,[.04,G-.6,.34],G/2+.3,-len/2+k*len/Math.floor(len/1.6));}

  // The wall of the door: pale precast panels in a 1.6 m grid on the header over the glass, piers at both ends.
  box(M.wall,main,LEN/2,-.05,Y((GLASS+G)/2),[LEN,G-GLASS,.4]);
  box(M.joint,main,LEN/2,.16,Y(3.45),[LEN,.04,.02]);
  for(let k=1;k<Math.floor(LEN/1.6);k++)box(M.joint,main,k*LEN/Math.floor(LEN/1.6),.16,Y((GLASS+G)/2),[.04,G-GLASS,.02]);
  box(M.coping,main,LEN/2,.05,Y(G+.02),[LEN+.1,.18,.5]);
  box(M.frame,main,LEN/2,.08,Y(GLASS+.06),[LEN,.12,.25]);
  const bay=(p0,p1,{glass=M.glass,lower=.5,mull=2.2})=>{const t0=T(p1),t1=T(p0),w=t1-t0,c=(t0+t1)/2;
    // A window bay set back SET m: returns at both ends, a base riser, a sill board, the glass and its mullions.
    box(M.wall,main,c,-SET/2,Y(lower/2),[w,lower,SET]);box(M.frame,main,c,-SET,Y(lower),[w,.06,.3]);
    box(M.wall,main,t0,-SET/2,Y(GLASS/2),[.2,GLASS,SET]);box(M.wall,main,t1,-SET/2,Y(GLASS/2),[.2,GLASS,SET]);
    box(glass,main,c,-SET,Y((GLASS+lower)/2),[w,GLASS-lower,.04]);
    const n=Math.max(1,Math.round(w/mull));
    for(let k=0;k<=n;k++)box(M.frame,main,t0+w*k/n,-SET+.04,Y((GLASS+lower)/2),[.07,GLASS-lower,.08]);
    return {t0,t1,w,c};};
  // Beyond the bays the wall is solid: the north end (with the narrow dark service door of the photo) and the south end.
  box(M.wall,main,T(.85),-.05,Y(GLASS/2),[1.7*LEN/17.2,GLASS,.4]);box(M.dark,main,T(.7),.0,Y(1.05),[.55,2.1,.42]);
  box(M.wall,main,T(16.35),-.05,Y(GLASS/2),[1.7*LEN/17.2,GLASS,.4]);
  // North of the door: the produce window, covered in yellow posters (green leaves, red and orange fruit) and the slogan.
  const north=bay(1.7,6.1,{lower:.35,mull:4.5});
  {const c=north.c,w=north.w;
    box(M.yellow,main,c,-SET+.07,Y((GLASS+.35)/2),[w-.2,GLASS-.5,.03]);
    box(M.posterGreen,main,c,-SET+.1,Y(GLASS-.5),[w-.2,.7,.02]);
    for(let k=0;k<5;k++)box([M.posterRed,M.posterOrange,M.posterGreen][k%3],main,c+(k-2)*(w-1)/5,-SET+.1,Y(GLASS-.9),[.55,.5,.02]);
    text('HIGH QUALITY',main,c,1.3,.24,M.black,-SET+.1,{stroke:.2,advance:.98});
    text('PRICES',main,c,.88,.24,M.black,-SET+.1,{stroke:.2,advance:.98});}
  // South of the door: three frosted windows in thin frames.
  const south=bay(10.3,15.3,{glass:M.frosted,lower:.7,mull:1.3});
  // The entrance: a vestibule NF.vestibule m deep with a lit soffit, side walls, a swing door beside two sliding doors, and a shallow grey canopy.
  {const e=main,c=door,w=NF.door,D=NF.vestibule;
    box(M.floor,e,c,-D/2,Y(.02),[w,.04,D]);box(M.lit,e,c,-D/2,Y(GLASS-.02),[w,.04,D]);
    box(M.frame,e,c-w/2,-D/2,Y(GLASS/2),[.12,GLASS,D]);box(M.frame,e,c+w/2,-D/2,Y(GLASS/2),[.12,GLASS,D]);
    box(M.glass,e,c,-D-.0,Y(1.15),[w,2.3,.04]);
    for(const s of [-1,1]){box(M.frame,e,c+s*w*.2,-D,Y(2.35),[w*.32,.1,.08]);box(M.frame,e,c+s*(w*.36),-D,Y(1.15),[.07,2.3,.08]);}
    box(M.frame,e,c,-D,Y(1.15),[.09,2.3,.08]);box(M.glass,e,c,-D,Y((2.4+GLASS)/2),[w,GLASS-2.4,.04]);
    box(M.frame,e,c,-D,Y(2.4),[w,.08,.08]);
    // The canopy: a pale band under the sign, 7.3 m wide, that runs 1.2 m out over the doors.
    box(M.coping,e,c,NF.canopyDepth/2,Y(2.92),[7.3*LEN/17.2,.72,NF.canopyDepth]);
    box(M.lit,e,c,NF.canopyDepth/2,Y(GLASS+.02),[6.4*LEN/17.2,.03,NF.canopyDepth-.3]);
    // Carts lined up inside the vestibule.
    for(let k=0;k<3;k++){const t=c-w/2+.5+k*.28;box(M.steel,e,t,-D*.55,Y(.6),[.5,.5,.8]);box(M.red,e,t,-D*.55+.42,Y(1),[.5,.05,.05]);}}
  const s=sign();finishSign(s);

  // The sales floor seen through the glass: floor and ceiling over the first 16 m, light rows, checkouts behind the south windows,
  // produce near the doors and aisles of shelving running back from the front.
  const ib=(m,t,d,y,sz)=>{if(inRing(at(main,t,-d),ring))box(m,main,t,-d,y,sz);};
  for(let d=SET+.05;d<16;d+=4)ib(M.floor,LEN/2,d+2,Y(.02),[LEN-.2,.04,4]),ib(M.ceiling,LEN/2,d+2,Y(GLASS+.6),[LEN-.2,.04,4]);
  for(let d=2;d<15;d+=3.2)for(let t=1.4;t<LEN-1;t+=3.4)ib(M.lit,t,d,Y(GLASS+.55),[.5,.05,1.8]);
  for(let t=south.t0+.6,k=0;t<south.t1-.2&&k<4;t+=1.2,k++){
    ib(M.counter,t,SET+1.8,Y(.45),[.8,.9,2.2]);ib(M.belt,t,SET+1.8,Y(.92),[.5,.04,2.1]);
    const q=at(main,t+.35,-(SET+.9));if(inRing(q,ring)){box(M.frame,main,t+.35,-(SET+.9),Y(1.1),[.05,2.2,.05]);box(M.red,main,t+.35,-(SET+.9),Y(2.3),[.3,.3,.06]);}}
  for(let t=door+NF.door/2+.4,k=0;t<north.t1&&k<2;t+=.8,k++)ib(M.shelf,t,SET+1.4,Y(.4),[.7,.8,1.1]);
  for(let t=1.6,k=0;t<LEN-1.3;t+=2.8,k++){
    ib(M.shelf,t,SET+9,Y(.95),[1,1.9,7]);
    for(let y=.45;y<1.8;y+=.45)for(const sd of [-1,1])ib(M.goods[(k*3+Math.round(y*10)+(sd>0?2:0))%M.goods.length],t+sd*.52,SET+9,Y(y),[.06,.28,6.6]);}
  ib(M.interior,LEN/2,15.8,Y(GLASS/2+.3),[LEN,GLASS+.6,.1]);
  return finish();
}
