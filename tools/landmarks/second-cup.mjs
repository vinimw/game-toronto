// Second Cup, 415 Spadina Rd, Forest Hill Village (docs/specs/0085, revisão 2). Frame: src/landmark-frame.js (outline
// OSM 1316550314). SOURCES: the OSM outline (two street fronts: 14.8 m on Lonsdale Rd, 11.4 m on Spadina Rd) and its
// nodes 1138448667 (Second Cup, addr 415 Spadina Road, `cuisine=coffee_shop`, `outdoor_seating=yes`) and 12098014921
// (Apotheca Compounding Pharmacy). ESTIMATED: everything else, from general knowledge of the village's two-storey brick
// main street and of a coffee house's front (no photo was used, traced or shipped): the brick and trim colours, storey
// heights, the café's share of the Spadina front, the recessed double door on Lonsdale Rd near the corner, the deep red
// fascia with cream raised letters (the brand's real logo is not drawn: the name is set in the game's block letters),
// the awning, the patio's bistro tables, and the room seen through the glass (bar, menu boards, pendants, tables). The
// room is drawn so the windows read true and a future interior can start from the door; nobody can walk in yet.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {secondCupLayout,CUP} from '../../src/second-cup.js';

const M={
  brick:mat('village-brick',0x8e5240,{roughness:.92}),
  trim:mat('stone-trim',0xd8cfbd,{roughness:.8}),
  frame:mat('shopfront-frame',0x2b1d17,{roughness:.55}),
  fascia:mat('cafe-fascia',0x6b1f27,{roughness:.6}),
  cream:mat('cafe-letters',0xf3e7cf,{roughness:.45,emissive:0x3a3020}),
  pharmacy:mat('pharmacy-fascia',0xefede6,{roughness:.6}),
  green:mat('pharmacy-letters',0x2f4f3f,{roughness:.5}),
  glass:mat('shop-glass',0x9fb3ba,{roughness:.05,metalness:.15,transparent:true,opacity:.28,depthWrite:false}),
  window:mat('window-glass',0x27333b,{roughness:.15,metalness:.15}),
  brass:mat('brass',0xc9a55a,{roughness:.3,metalness:.15}),
  awning:mat('awning-canvas',0x7a2630,{roughness:.85,side:THREE.DoubleSide}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
  wall:mat('interior-wall',0xeadfcc,{roughness:.9,side:THREE.DoubleSide}),
  white:mat('interior-white',0xf4f3ef,{roughness:.85,side:THREE.DoubleSide}),
  floor:mat('interior-floor',0x7a5236,{roughness:.7}),
  wood:mat('bar-wood',0x4a2e20,{roughness:.6}),
  top:mat('bar-top',0xcfc8bb,{roughness:.4}),
  steel:mat('espresso-steel',0xb8bcc0,{roughness:.25,metalness:.15}),
  board:mat('menu-board',0x1d1d1d,{roughness:.7}),
  chalk:mat('menu-chalk',0xdedbd2,{roughness:.8}),
  lamp:mat('lighting:cafe-lamp',0xffe3b0,{roughness:.5,emissive:0xb08040}),
  shelf:mat('pharmacy-shelf',0xd9d6cc,{roughness:.7}),
  metal:mat('bistro-metal',0x26292b,{roughness:.45,metalness:.15}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const local=(l,e)=>({...e,a:toLandmark(l,e.a),b:toLandmark(l,e.b),mid:toLandmark(l,e.mid)});
const same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05;

export function buildSecondCup(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),S=secondCupLayout(l),ring=solid(l.points.slice(0,-1).map(p=>toLandmark(l,p)));
  const lon=local(l,S.lonsdale),spRaw=local(l,S.spadina),corner=toLandmark(l,S.corner);
  // The Spadina front oriented from the corner northwards.
  const sp=same(spRaw.b,corner)?spRaw.a&&{...spRaw,a:spRaw.b,b:spRaw.a,d:[-spRaw.d[0],-spRaw.d[1]]}:spRaw;
  const G=CUP.ground,TOP=G+CUP.upper,PAR=TOP+CUP.parapet,datum=Math.max(...[lon.a,lon.b,sp.b].map(p=>ground(...p)));
  const Y=y=>datum+y;
  // `at(e, t, out)`: t metres along front e from its corner end, `out` metres in front of the wall.
  const at=(e,t,out=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*out,e.a[1]+e.d[1]*t+e.normal[1]*out];
  const yawOf=e=>-Math.atan2(e.d[1],e.d[0]);
  const box=(m,e,t,out,y,s)=>{const q=at(e,t,out);B.add(m,BOX,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e))).multiply(new THREE.Matrix4().makeScale(...s)));};
  const text=(str,e,t,y,h,m,out,stroke=.16)=>{const q=at(e,t,out),mm=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1])));
    for(const {geometry,matrix} of textBoxes(str,{height:h,stroke,depth:.04}))B.add(m,geometry,mm.clone().multiply(matrix));};

  // Shell: a plinth below the street, the upper storey and parapet in brick, a flat roof. The ground storey is walled
  // only on the two party walls; the street fronts are shopfronts.
  B.add(M.brick,prism(ring,Math.min(...ring.map(p=>ground(...p)))-1,datum-.02,{top:false}));
  B.add(M.brick,prism(ring,Y(G),Y(PAR),{top:false,bottom:true}));
  B.add(M.roof,prism(ring,Y(PAR)-.6,Y(PAR)-.55));
  const fronts=[lon,sp];
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];
    if(fronts.some(f=>(same(f.a,a)&&same(f.b,b))||(same(f.a,b)&&same(f.b,a))))continue;
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    B.add(M.brick,BOX,new THREE.Matrix4().makeTranslation((a[0]+b[0])/2,Y(G/2),(a[1]+b[1])/2).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b[1]-a[1],b[0]-a[0]))).multiply(new THREE.Matrix4().makeScale(len,G,.3)));}
  // Corner pier and end piers in brick; a stone sill course over the shopfronts; the cornice.
  for(const e of fronts){box(M.brick,e,.25,-.15,Y(G/2),[.5,G,.3]);box(M.brick,e,e.length-.2,-.15,Y(G/2),[.4,G,.3]);
    box(M.trim,e,e.length/2,.06,Y(G+.08),[e.length+.2,.16,.3]);
    box(M.trim,e,e.length/2,.12,Y(PAR-.35),[e.length+.3,.22,.36]);box(M.trim,e,e.length/2,.2,Y(PAR-.12),[e.length+.4,.18,.5]);
    if(detail==='near')for(let t=.6;t<e.length-.4;t+=.5)box(M.trim,e,t,.05,Y(PAR-.52),[.12,.12,.12]); // dentils
    // Upper storey: pairs of sash windows with stone lintels and sills.
    const n=Math.max(1,Math.floor((e.length-1)/2.4));
    for(let i=0;i<n;i++){const t=.5+(i+.5)*(e.length-1)/n;
      box(M.trim,e,t,.04,Y(G+1.75),[1.25,2.05,.1]);box(M.window,e,t,.09,Y(G+1.75),[1.05,1.85,.06]);box(M.trim,e,t,.13,Y(G+1.75),[1.05,.05,.04]);
      box(M.trim,e,t,.1,Y(G+.7),[1.4,.1,.22]);box(M.trim,e,t,.08,Y(G+2.88),[1.45,.22,.16]);}
  }
  // Shopfronts: a dark timber frame, a stall riser, tall glass, a transom, mullions, a fascia over them.
  const cafeSp=S.cafeOnSpadina;
  const shopfront=(e,t0,t1,{fascia,letters,name,door=null})=>{
    const w=t1-t0,mid=(t0+t1)/2;
    box(M.frame,e,mid,.04,Y(.25),[w,.5,.14]);
    box(M.glass,e,mid,.02,Y(1.8),[w,2.6,.03]);
    box(M.frame,e,mid,.05,Y(3.12),[w,.1,.12]);box(M.glass,e,mid,.02,Y(3.4),[w,.45,.03]);box(M.frame,e,mid,.05,Y(3.66),[w,.1,.12]);
    const k=Math.max(1,Math.round(w/1.6));
    for(let i=0;i<=k;i++){const t=t0+w*i/k;if(door&&Math.abs(t-door[0]-door[1]/2)<door[1]/2+.05)continue;box(M.frame,e,t,.05,Y(1.85),[.09,3.6,.12]);}
    box(fascia,e,mid,.1,Y(3.98),[w+.1,.56,.16]);box(M.frame,e,mid,.18,Y(3.69),[w+.1,.06,.06]);
    text(name,e,mid,Y(3.83),.32,letters,.2);
    if(door){const [d0,dw]=door,dc=d0+dw/2;
      // A recessed double glass door with brass push bars, in a frame, a step of stone at the threshold.
      box(M.wall,e,dc,-.35,Y(1.5),[dw,3,.04]);box(M.frame,e,dc,0,Y(1.55),[dw+.16,3.1,.08]);
      for(const s of [-1,1]){box(M.glass,e,dc+s*dw/4,-.5,Y(1.25),[dw/2-.06,2.4,.03]);box(M.frame,e,dc+s*dw/4,-.5,Y(1.25),[dw/2-.02,2.5,.04]);
        box(M.brass,e,dc+s*.18,-.42,Y(1.1),[.04,.9,.04]);}
      box(M.trim,e,dc,.2,Y(-.05),[dw+.3,.1,.5]);}
    // Gooseneck lamps over the fascia.
    if(detail==='near')for(let t=t0+1;t<t1-.4;t+=2.6){box(M.metal,e,t,.35,Y(4.45),[.04,.04,.5]);
      const q=at(e,t,.6);B.add(M.metal,new THREE.ConeGeometry(.16,.14,12,1,true),new THREE.Matrix4().makeTranslation(q[0],Y(4.38),q[1]));
      B.add(M.lamp,new THREE.CircleGeometry(.14,12),new THREE.Matrix4().makeTranslation(q[0],Y(4.31),q[1]).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)));}
  };
  shopfront(lon,.5,lon.length-.4,{fascia:M.fascia,letters:M.cream,name:'SECOND CUP',door:[CUP.doorAt,CUP.doorWidth]});
  shopfront(sp,.5,cafeSp,{fascia:M.fascia,letters:M.cream,name:'COFFEE'});
  shopfront(sp,cafeSp+.3,sp.length-.4,{fascia:M.pharmacy,letters:M.green,name:'APOTHECA'});
  box(M.brick,sp,cafeSp+.15,-.15,Y(G/2),[.45,G,.3]);
  text('415',lon,CUP.doorAt+CUP.doorWidth/2,Y(3.38),.2,M.brass,.08,.18);
  // The awning over the café's Lonsdale windows (east of the door): sloping canvas with a valance.
  {const t0=CUP.doorAt+CUP.doorWidth+.3,t1=lon.length-.5,w=t1-t0,q=at(lon,(t0+t1)/2,.75);
    B.add(M.awning,BOX,new THREE.Matrix4().makeTranslation(q[0],Y(3.0),q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(lon))).multiply(new THREE.Matrix4().makeRotationX(-.42)).multiply(new THREE.Matrix4().makeScale(w,.03,1.65)));
    box(M.awning,lon,(t0+t1)/2,1.5,Y(2.62),[w,.28,.02]);}

  if(detail==='near'){
    // The room behind the glass (seen, not walked): floor, walls, ceiling with pendants; the bar along the back wall
    // with an espresso machine and a pastry case, menu boards above it; small tables by the windows. A partition
    // with the pharmacy's white room (shelves and a counter).
    const o=1;B.add(M.floor,prism(ring,Y(-.02),Y(.02),{top:true}));
    B.add(M.white,prism(ring,Y(G-.3),Y(G-.25),{top:false,bottom:true}));
    const inner=(e,t,out)=>at(e,t,-out),deep=Math.min(sp.length,lon.length);
    // Partition between café and pharmacy: parallel to Lonsdale, cafeSp north of it.
    {const a=at(sp,cafeSp+.15,0),len=lon.length,u=lon.d,c=[a[0]+u[0]*len/2,a[1]+u[1]*len/2];
      B.add(M.wall,BOX,new THREE.Matrix4().makeTranslation(c[0],Y(G/2),c[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(lon))).multiply(new THREE.Matrix4().makeScale(len-.4,G,.12)));
      // Café back wall face (cream), the bar in front of it, menu boards, the espresso machine.
      box(M.wood,lon,lon.length*.6,-(cafeSp-1.2),Y(.55),[lon.length*.55,1.1,.7]);box(M.top,lon,lon.length*.6,-(cafeSp-1.2),Y(1.12),[lon.length*.55+.1,.06,.78]);
      box(M.steel,lon,lon.length*.72,-(cafeSp-1.15),Y(1.42),[.8,.55,.5]);box(M.glass,lon,lon.length*.45,-(cafeSp-1.1),Y(1.35),[1.2,.45,.6]);
      for(const k of [-1,0,1]){box(M.board,lon,lon.length*.6+k*1.6,-(cafeSp-.12),Y(2.55),[1.4,.9,.04]);
        for(let r=0;r<4;r++)box(M.chalk,lon,lon.length*.6+k*1.6,-(cafeSp-.15),Y(2.85-r*.2),[1.05,.03,.02]);}
      // Pharmacy: shelves along the partition, a counter.
      for(let t=1;t<lon.length-1;t+=2.2)box(M.shelf,lon,t,-(cafeSp+.6),Y(1.1),[1.9,2.2,.4]);
      box(M.shelf,sp,cafeSp+(sp.length-cafeSp)/2,-(deep*.55),Y(.55),[1.6,1.1,.6]);}
    for(const e of [lon]){for(let t=CUP.doorAt+CUP.doorWidth+1.4;t<e.length-1;t+=2.4){
      const q=inner(e,t,1.2),g=Y(0);B.add(M.metal,new THREE.CylinderGeometry(.03,.03,.72,8),new THREE.Matrix4().makeTranslation(q[0],g+.36,q[1]));
      B.add(M.wood,new THREE.CylinderGeometry(.33,.33,.04,16),new THREE.Matrix4().makeTranslation(q[0],g+.74,q[1]));}}
    for(let t=1.4;t<lon.length-.8;t+=2.2){const q=inner(lon,t,Math.min(cafeSp,4)*.5);
      B.add(M.metal,new THREE.CylinderGeometry(.006,.006,.9,4),new THREE.Matrix4().makeTranslation(q[0],Y(G-.75),q[1]));
      B.add(M.lamp,new THREE.SphereGeometry(.13,12,8),new THREE.Matrix4().makeTranslation(q[0],Y(G-1.25),q[1]));}
    // The patio: bistro tables (a dark metal pedestal, a round top) with two chairs each; an A-frame board.
    for(const tw of S.tables){const q=toLandmark(l,tw),g=ground(...q),m=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
      B.add(M.metal,new THREE.CylinderGeometry(.03,.22,.74,10),m(q[0],g+.37,q[1]));B.add(M.metal,new THREE.CylinderGeometry(.32,.32,.03,18),m(q[0],g+.75,q[1]));
      for(const s of [-1,1]){const c=[q[0]+lon.d[0]*s*.55,q[1]+lon.d[1]*s*.55];
        B.add(M.metal,new THREE.CylinderGeometry(.19,.19,.03,14),m(c[0],g+.46,c[1]));
        for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]])B.add(M.metal,new THREE.CylinderGeometry(.012,.012,.46,4),m(c[0]+a*.12,g+.23,c[1]+b*.12));
        const back=[c[0]+lon.d[0]*s*.18,c[1]+lon.d[1]*s*.18];B.add(M.metal,BOX,m(back[0],g+.7,back[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(lon)+Math.PI/2)).multiply(new THREE.Matrix4().makeScale(.36,.42,.025)));}}
    {const q=at(lon,CUP.doorAt-.6,1.6),g=ground(...q),yaw=yawOf(lon);
      for(const s of [-1,1])B.add(M.board,BOX,new THREE.Matrix4().makeTranslation(q[0]+lon.normal[0]*s*.12,g+.5,q[1]+lon.normal[1]*s*.12).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(s*.22)).multiply(new THREE.Matrix4().makeScale(.58,.95,.04)));
      text('COFFEE',lon,CUP.doorAt-.6,g+.72,.08,M.chalk,1.6+.15,.18);}
  }
  const root=new THREE.Group();root.name=`landmark:second-cup:${detail}`;
  for(const mesh of B.meshes('second-cup'))root.add(mesh);
  root.userData={landmark:'second-cup',osmId:l.osmId,detail,spec:'0085'};
  return root;
}
