// No Frills, 755 Mount Pleasant Rd (docs/specs/0096). Frame: src/landmark-frame.js (outline OSM 110480787, `building=retail`).
// SOURCES: the OSM outline, the shop node (754637562) and the `entrance=main` node (11961682097) on its Mount Pleasant Rd front.
// The Forest Hill Village storefront treatment (spec 0088, PR 81) at supermarket scale: deep display windows set back from the
// outline, a recessed entrance vestibule with sliding doors, a big sign band, a canopy over the doors and, in the near model,
// the sales floor seen through the glass (checkouts, aisles, produce). ESTIMATED, from general knowledge of the chain's
// stores (no photo was used, traced or shipped): every height, the tan block walls, the yellow sign band and trim, the posters
// in the windows and the whole interior. The chain's logotype is not drawn: the name is set in the game's block letters on a
// yellow panel. Original geometry; nothing from Google Maps or Street View. Nobody can walk in yet.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {noFrillsLayout,NF,NO_FRILLS_ID} from '../../src/no-frills.js';

const M={
  block:mat('tan-block',0xc6b497,{roughness:.92}),
  base:mat('block-base',0x8d857a,{roughness:.92}),
  coping:mat('coping',0xe2dccf,{roughness:.8}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
  yellow:mat('sign-yellow',0xf3c516,{roughness:.5}),
  black:mat('sign-letters',0x1c1c1a,{roughness:.5}),
  frame:mat('storefront-frame',0x34373a,{roughness:.45,metalness:.15}),
  glass:mat('shop-glass',0x9fb3ba,{roughness:.05,metalness:.15,transparent:true,opacity:.28,depthWrite:false}),
  darkGlass:mat('far-glass',0x34444c,{roughness:.15,metalness:.15}),
  poster:mat('window-poster',0xffd21a,{roughness:.7}),
  posterRed:mat('window-poster-red',0xd8352a,{roughness:.7}),
  lit:mat('lighting:store-glow',0xf4eedc,{roughness:.6,emissive:0x6a6658}),
  floor:mat('interior-floor',0xd6d1c4,{roughness:.6}),
  ceiling:mat('interior-ceiling',0xf1f0ec,{roughness:.9,side:THREE.DoubleSide}),
  wall:mat('interior-wall',0xeae6dc,{roughness:.9,side:THREE.DoubleSide}),
  shelf:mat('shelf',0xe4e2dc,{roughness:.7}),
  counter:mat('checkout',0x6d7276,{roughness:.6}),
  belt:mat('checkout-belt',0x1f2022,{roughness:.8}),
  steel:mat('steel',0xb9bdc0,{roughness:.35,metalness:.15}),
  goods:[0xc8332b,0x2f6fb3,0xf0a12a,0x3f8f45,0xe8e0c8,0x7a3f8f,0xd9c23a].map((c,i)=>mat(`goods-${i}`,c,{roughness:.8})),
  produce:[0x6fae3a,0xd8452b,0xf08a24,0xe9cf3a].map((c,i)=>mat(`produce-${i}`,c,{roughness:.85})),
};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05;
const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

export function buildNoFrills(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near',L=noFrillsLayout(l),P=p=>toLandmark(l,p);
  const ring=solid(l.points.slice(0,-1).map(P)),front=L.front.map(e=>({...e,a:P(e.a),b:P(e.b),mid:P(e.mid)}));
  const main=front[L.front.indexOf(L.entrance.edge)],door=L.entrance.t;
  const datum=Math.max(...front.flatMap(e=>[e.a,e.b]).map(p=>ground(...p))),Y=y=>datum+y,low=Math.min(...ring.map(p=>ground(...p)))-1;
  const G=NF.ground,PAR=NF.parapet,GLASS=3.6,SET=.6;
  const at=(e,t,out=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*out,e.a[1]+e.d[1]*t+e.normal[1]*out];
  const yawOf=e=>-Math.atan2(e.d[1],e.d[0]);
  const box=(m,e,t,out,y,s)=>{const q=at(e,t,out);B.add(m,BOX,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e))).multiply(new THREE.Matrix4().makeScale(...s)));};
  const cyl=(m,q,y0,y1,r)=>B.add(m,CYL,new THREE.Matrix4().makeTranslation(q[0],(y0+y1)/2,q[1]).multiply(new THREE.Matrix4().makeScale(r,y1-y0,r)));
  const text=(str,e,t,y,h,m,out,stroke=.2)=>{const q=at(e,t,out),mm=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1])));
    for(const {geometry,matrix} of textBoxes(str,{height:h,stroke,depth:.08}))B.add(m,geometry,mm.clone().multiply(matrix));};
  const root=new THREE.Group();root.name=`landmark:${NO_FRILLS_ID}:${detail}`;
  const finish=()=>{for(const mesh of B.meshes(NO_FRILLS_ID))root.add(mesh);root.userData={landmark:NO_FRILLS_ID,osmId:l.osmId,detail,spec:'0096'};return root;};
  // The sign: a yellow band over the entrance edge (and the front edges beside it), the name in black block letters.
  const sign=()=>{const w=Math.min(main.length-.6,16),c=Math.min(main.length-w/2-.3,Math.max(w/2+.3,door));
    box(M.yellow,main,c,.3,Y(G+.55),[w,NF.band+.4,.3]);box(M.black,main,c,.47,Y(G-.62),[w,.08,.04]);
    const h=Math.min(1.25,(w-1)/(9*1.05)),words='NO FRILLS';
    text(words,main,c,Y(G+.55-h/2),h,M.black,.46,h*.17);
    for(const e of front)if(e!==main&&e.length>=5)box(M.yellow,e,e.length/2,.25,Y(G+.55),[e.length-.4,.9,.2]);};

  // Shell: tan block over a darker base, the flat roof and a light coping. Far: the massing, the dark glass and the sign.
  B.add(M.base,prism(ring,low,datum-.02,{top:false}));
  B.add(M.block,prism(ring,Y(near?G:0),Y(PAR),{top:false,bottom:near}));
  B.add(M.roof,prism(ring,Y(PAR)-.6,Y(PAR)-.55));
  B.add(M.coping,prism(ring,Y(PAR),Y(PAR+.14),{top:true}));
  if(!near){for(const e of front)box(M.darkGlass,e,e.length/2,.03,Y(GLASS/2+.2),[e.length-.4,GLASS-.4,.05]);sign();return finish();}

  // Ground storey: block walls on every edge that is not a storefront; the fronts are glass set back SET m (deep windows).
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];
    if(front.some(f=>(same(f.a,a)&&same(f.b,b))||(same(f.a,b)&&same(f.b,a))))continue;
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    B.add(M.block,BOX,new THREE.Matrix4().makeTranslation((a[0]+b[0])/2,Y(G/2),(a[1]+b[1])/2).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b[1]-a[1],b[0]-a[0]))).multiply(new THREE.Matrix4().makeScale(len,G,.3)));
    B.add(M.base,BOX,new THREE.Matrix4().makeTranslation((a[0]+b[0])/2,Y(.3),(a[1]+b[1])/2).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b[1]-a[1],b[0]-a[0]))).multiply(new THREE.Matrix4().makeScale(len+.05,.6,.36)));}
  const span=(e,t0,t1)=>e===main?[[t0,Math.min(t1,door-NF.door/2)],[Math.max(t0,door+NF.door/2),t1]].filter(([a,b])=>b-a>.4):[[t0,t1]];
  for(const e of front){
    // Piers at the corners, the header over the glass, the block wall up to the shell.
    box(M.block,e,.25,-.05,Y(G/2),[.5,G,.5]);box(M.block,e,e.length-.25,-.05,Y(G/2),[.5,G,.5]);
    box(M.block,e,e.length/2,-.05,Y((GLASS+G)/2),[e.length,G-GLASS,.4]);
    box(M.frame,e,e.length/2,.08,Y(GLASS+.06),[e.length,.12,.25]);
    for(const [t0,t1] of span(e,.5,e.length-.5)){const w=t1-t0,c=(t0+t1)/2;
      // The window bay: returns at both ends, a base riser, a sill board, the glass and its mullions, posters inside.
      box(M.base,e,c,-SET/2,Y(.25),[w,.5,SET]);box(M.frame,e,c,-SET,Y(.5),[w,.06,.3]);
      box(M.frame,e,t0,-SET/2,Y(GLASS/2),[.12,GLASS,SET]);box(M.frame,e,t1,-SET/2,Y(GLASS/2),[.12,GLASS,SET]);
      box(M.glass,e,c,-SET,Y((GLASS+.5)/2),[w,GLASS-.5,.04]);
      const n=Math.max(1,Math.round(w/2.2));
      for(let k=0;k<=n;k++)box(M.frame,e,t0+w*k/n,-SET+.04,Y((GLASS+.5)/2),[.08,GLASS-.5,.08]);
      box(M.frame,e,c,-SET+.04,Y(GLASS-.45),[w,.08,.08]);
      for(let k=0;k<n;k++)if((k+Math.round(t0))%3!==2){const pc=t0+w*(k+.5)/n;
        box(k%2?M.posterRed:M.poster,e,pc,-SET-.08,Y(1.75),[Math.min(1.3,w/n-.4),1.1,.02]);}}
  }
  // The recessed entrance: a vestibule NF.vestibule m deep, lit soffit, side walls, two pairs of sliding doors, a canopy.
  {const e=main,c=door,w=NF.door,D=NF.vestibule;
    box(M.floor,e,c,-D/2,Y(.02),[w,.04,D]);box(M.lit,e,c,-D/2,Y(GLASS-.02),[w,.04,D]);
    box(M.frame,e,c-w/2,-D/2,Y(GLASS/2),[.15,GLASS,D]);box(M.frame,e,c+w/2,-D/2,Y(GLASS/2),[.15,GLASS,D]);
    for(const s of [-1,1]){box(M.glass,e,c+s*w*.24,-D,Y(1.15),[w*.46,2.3,.04]);box(M.frame,e,c+s*w*.24,-D,Y(2.35),[w*.48,.1,.08]);
      box(M.frame,e,c+s*(w*.47),-D,Y(1.15),[.08,2.3,.08]);}
    box(M.frame,e,c,-D,Y(1.15),[.1,2.3,.08]);box(M.glass,e,c,-D,Y((2.4+GLASS)/2),[w,GLASS-2.4,.04]);
    box(M.frame,e,c,NF.canopyDepth/2,Y(NF.canopy),[w+2.4,.25,NF.canopyDepth]);
    box(M.yellow,e,c,NF.canopyDepth+.02,Y(NF.canopy),[w+2.4,.28,.06]);
    box(M.lit,e,c,NF.canopyDepth/2,Y(NF.canopy-.14),[w+1.6,.03,NF.canopyDepth-.6]);
    for(const s of [-1,1]){const q=at(e,c+s*(w/2+1),NF.canopyDepth-.2);cyl(M.frame,q,ground(...q),Y(NF.canopy),.07);}
    // Yellow bollards in front of the glass on both sides of the doors.
    for(const s of [-1,1])for(const k of [0,1]){const q=at(e,c+s*(w/2+.6+k*1.6),.35);cyl(M.yellow,q,ground(...q),Y(1),.11);}
    // Carts lined up inside the vestibule.
    for(let k=0;k<4;k++){const t=c-w/2+.6+k*.28;box(M.steel,e,t,-D*.55,Y(.6),[.5,.5,.85]);box(M.yellow,e,t,-D*.55+.45,Y(1),[.5,.05,.05]);}}
  sign();

  // The sales floor seen through the glass: floor and ceiling over the first 16 m, light rows, checkouts behind the windows,
  // produce near the doors and aisles of shelving running back from the front.
  const ib=(m,e,t,d,y,s)=>{if(inRing(at(e,t,-d),ring))box(m,e,t,-d,y,s);};
  for(const e of front){
    for(let d=SET+.05;d<16;d+=4)ib(M.floor,e,e.length/2,d+2,Y(.02),[e.length-.2,.04,4]),ib(M.ceiling,e,e.length/2,d+2,Y(GLASS+.6),[e.length-.2,.04,4]);
    for(let d=2;d<15;d+=3.2)for(let t=1.4;t<e.length-1;t+=3.4)ib(M.lit,e,t,d,Y(GLASS+.55),[.5,.05,1.8]);
    if(e===main){for(let t=door+NF.door/2+1.4,k=0;t<e.length-1.2&&k<4;t+=2.6,k++){
        ib(M.counter,e,t,SET+2.2,Y(.45),[.8,.9,2.2]);ib(M.belt,e,t,SET+2.2,Y(.92),[.5,.04,2.1]);
        const q=at(e,t+.35,-(SET+1.2));if(inRing(q,ring)){cyl(M.frame,q,Y(0),Y(2.2),.03);box(M.yellow,e,t+.35,-(SET+1.2),Y(2.3),[.35,.35,.06]);}}
      for(let t=door-NF.door/2-1.4,k=0;t>1&&k<3;t-=2.2,k++){ib(M.shelf,e,t,SET+2.2,Y(.4),[1.6,.8,1.1]);
        for(let j=0;j<2;j++)ib(M.produce[(k*2+j)%4],e,t-.4+j*.8,SET+2.2,Y(.85),[.7,.14,1]);}}
    for(let t=1.6,k=0;t<e.length-1.3;t+=2.8,k++){
      ib(M.shelf,e,t,SET+9,Y(.95),[1,1.9,7]);
      for(let y=.45;y<1.8;y+=.45)for(const s of [-1,1])ib(M.goods[(k*3+Math.round(y*10)+(s>0?2:0))%M.goods.length],e,t+s*.52,SET+9,Y(y),[.06,.28,6.6]);}
    ib(M.wall,e,e.length/2,15.8,Y(GLASS/2+.3),[e.length,GLASS+.6,.1]);
  }
  return finish();
}
