// The shopfronts of Forest Hill Village, one landmark per building (docs/specs/0088). The same treatment the Second Cup got
// in spec 0085 (revisão 2): dark timber shopfronts with a stall riser, tall glass, a transom, a recessed double door with
// brass push bars, a fascia with the shop's name in the game's block letters, an awning, gooseneck lamps and, in the near
// model, the room seen through the glass. SOURCES: the OSM outlines and shop nodes (names, amenity/shop tags). ESTIMATED:
// everything else, from general knowledge of a two-storey brick main street (no photo was used, traced or shipped): the
// storeys, the brick and trim, the split of a front between its shops, door positions, fascia colours (banks and chains keep
// their familiar colours; no logotype is drawn) and every room's furniture. Nobody can walk in yet.
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {villageShopLayout,unitDoor,kerbPosts,SHOP,PODIUM} from '../../src/village-shops.js';
import {SHOP_LOOKS} from '../../src/shop-looks.js';
import {unitLook,buildingLook} from './shop-looks.mjs';

const M={
  brick:mat('village-brick',0x8e5240,{roughness:.92}),
  brickRed:mat('village-brick-red',0x9a4a3a,{roughness:.92}),
  siding:mat('tan-siding',0xb8a586,{roughness:.8}),
  trim:mat('stone-trim',0xd8cfbd,{roughness:.8}),
  precast:mat('podium-precast',0xc9bfae,{roughness:.85}),
  mullion:mat('podium-mullion',0x565c61,{roughness:.5}),
  curtain:mat('podium-curtain',0x4d6672,{roughness:.2,metalness:.15}),
  spandrel:mat('podium-spandrel',0x8d979c,{roughness:.6}),
  frame:mat('shopfront-frame',0x2b1d17,{roughness:.55}),
  glass:mat('shop-glass',0x9fb3ba,{roughness:.05,metalness:.15,transparent:true,opacity:.28,depthWrite:false}),
  window:mat('window-glass',0x27333b,{roughness:.15,metalness:.15}),
  brass:mat('brass',0xc9a55a,{roughness:.3,metalness:.15}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
  wall:mat('interior-wall',0xeadfcc,{roughness:.9,side:THREE.DoubleSide}),
  white:mat('interior-white',0xf4f3ef,{roughness:.85,side:THREE.DoubleSide}),
  floor:mat('interior-floor',0x7a5236,{roughness:.7}),
  marble:mat('interior-marble',0xc9c5bb,{roughness:.4}),
  wood:mat('counter-wood',0x4a2e20,{roughness:.6}),
  top:mat('counter-top',0xcfc8bb,{roughness:.4}),
  steel:mat('steel',0xb8bcc0,{roughness:.25,metalness:.15}),
  board:mat('menu-board',0x1d1d1d,{roughness:.7}),
  chalk:mat('menu-chalk',0xdedbd2,{roughness:.8}),
  lamp:mat('lighting:shop-lamp',0xffe3b0,{roughness:.5,emissive:0xb08040}),
  screen:mat('lighting:screen',0x9fe0ff,{roughness:.4,emissive:0x3a7090}),
  shelf:mat('shelf',0xd9d6cc,{roughness:.7}),
  metal:mat('dark-metal',0x26292b,{roughness:.45,metalness:.15}),
  leaf:mat('planter-leaf',0x3f6b36,{roughness:.9}),
  pot:mat('planter-pot',0x6b4a38,{roughness:.9}),
  crate:[0x7fae3a,0xe08a2a,0xc8332b,0xe5c33a,0x5a8f3a,0x8c4a8a].map((c,i)=>mat(`crate-${i}`,c,{roughness:.85})),
  garment:[0x2b4a6f,0x7b2d3a,0xd9cfae,0x3f5f4a].map((c,i)=>mat(`garment-${i}`,c,{roughness:.9})),
};
const wideStore=(u,w)=>w>=20&&u.sign&&['market','pharmacy'].includes(u.kind);
const colours=new Map();
const colour=(prefix,hex,extra={})=>{const k=`${prefix}-${hex.toString(16)}`;if(!colours.has(k))colours.set(k,mat(k,hex,{roughness:.6,...extra}));return colours.get(k);};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10),SPH=new THREE.SphereGeometry(1,8,6),FACE=new THREE.PlaneGeometry(1,1).translate(0,0,.5);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const local=(l,e)=>({...e,a:toLandmark(l,e.a),b:toLandmark(l,e.b),mid:toLandmark(l,e.mid)});
const same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05;
// Spec 0109: a front runs over several outline vertices of the same wall.
const onFront=(f,a,b,reach=.35)=>[a,b].every(p=>{const x=p[0]-f.a[0],z=p[1]-f.a[1],t=x*f.d[0]+z*f.d[1];return t>-reach-.05&&t<f.length+reach+.05&&Math.abs(x*f.d[1]-z*f.d[0])<reach;});
const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// Spec 0098: with a shop on nearly every lot of the avenue, one mesh per colour was ~25 draw calls a building. The plain
// materials are merged into one mesh with vertex colours (one more for the two-sided ones); glass and lamps stay apart.
const SOLID=mat('shop-solid',0xffffff,{roughness:.8,vertexColors:true}),SHEET=mat('shop-sheet',0xffffff,{roughness:.88,vertexColors:true,side:THREE.DoubleSide});
// Spec 0109: a complex with 20 shops would weigh 1.3 MB. Everything here is boxes, so the normals go (GLTFLoader then shades each face flat, from
// the fragment's own derivatives), a box needs 8 vertices instead of 24, and the colours are bytes.
function flatten(g){
  g.deleteAttribute('normal');
  const from=g.attributes.color;if(!from)return;
  const to=new Uint8Array(from.count*4);for(let i=0;i<to.length;i++)to[i]=Math.round(from.getComponent(i>>2,i&3)*255);
  g.setAttribute('color',new THREE.BufferAttribute(to,4,true));
}
function mergedMeshes(B,prefix,flat=false){
  const groups=new Map(),out=[];
  for(const [m,list] of B.parts){
    const target=m.transparent||m.name.startsWith('lighting:')?m:m.side===THREE.DoubleSide?SHEET:SOLID;
    if(!groups.has(target))groups.set(target,[]);
    for(const g of list){
      if(target!==m){const n=g.attributes.position.count,c=new Uint16Array(n*4),q=[m.color.r,m.color.g,m.color.b,1].map(v=>Math.round(v*65535));
        for(let i=0;i<n;i++)c.set(q,i*4);g.setAttribute('color',new THREE.BufferAttribute(c,4,true));}
      groups.get(target).push(g);
    }
  }
  for(const [m,list] of groups){const whole=mergeGeometries(list,false);if(flat)flatten(whole);const g=mergeVertices(whole,1e-4);g.computeBoundingBox();g.computeBoundingSphere();const mesh=new THREE.Mesh(g,m);mesh.name=`${prefix}:${m.name}`;out.push(mesh);}
  return out;
}

export function buildVillageShop(l,detail='near',{ground=()=>0,taken=()=>false}={}){
  const layout=villageShopLayout(l);
  // Spec 0098: a block with a dozen shops keeps the 900 KB budget with plainer upper windows and fewer small round things. The
  // spec's own buildings (`compact`) are merged by colour and their letters, 4 cm thick, are only the front face.
  const podium=layout.spec.podium,fronted=Boolean(layout.spec.fronts); // spec 0109
  const lean=Boolean(podium)||layout.fronts.reduce((n,f)=>n+f.units.length,0)>8,compact=lean||fronted||Boolean(layout.spec.corner||layout.spec.street&&layout.spec.extra);
  const B=new Batch(),ring=solid(l.points.slice(0,-1).map(p=>toLandmark(l,p)));
  const levels=layout.spec.levels??Math.max(1,Number.parseInt(l.tags?.['building:levels'],10)||2);
  const size=podium?PODIUM:SHOP,G=size.ground,TOP=G+(levels-1)*size.storey,PAR=TOP+size.parapet;
  const fronts=layout.fronts.map(f=>local(l,f)),sides=layout.sides.map(f=>local(l,f));
  const datum=Math.max(...[...fronts,...sides].flatMap(f=>[f.a,f.b]).map(p=>ground(...p)));
  // Spec 0109 (revisão 1): on a sloping street the storeys above stay level (`datum`) but every shop has its own floor, at the sidewalk in front of its
  // door, and so has the glazing between them: before, one floor for the whole complex left doors up to 3.9 m above the sidewalk.
  let floor=datum;
  const outside=(e,t)=>ground(e.a[0]+e.d[0]*t+e.normal[0]*1.2,e.a[1]+e.d[1]*t+e.normal[1]*1.2);
  const floorAt=(e,t)=>fronted?Math.min(datum,outside(e,t)):datum;
  const Y=y=>floor+y,low=Math.min(...ring.map(p=>ground(...p)))-1;
  const special=SHOP_LOOKS[l.osmId]?.wall?SHOP_LOOKS[l.osmId]:null,wallMat=special?colour('wall',special.wall,{roughness:.88}):podium==='glass'?M.spandrel:podium?M.precast:layout.spec.wall==='siding'?M.siding:l.tags?.['building:colour']==='red'?M.brickRed:M.brick;
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;
  const finish=()=>{for(const mesh of compact?mergedMeshes(B,l.id,fronted):B.meshes(l.id))root.add(mesh);root.userData={landmark:l.id,osmId:l.osmId,detail,spec:'0088'};return root;};

  // Shell: a plinth below the street, brick above the shopfronts and a flat roof. Far: just the massing.
  if(detail==='far'||!fronted)B.add(wallMat,prism(ring,low,datum-.02,{top:false}));
  B.add(wallMat,prism(ring,Y(detail==='far'?0:G),Y(PAR),{top:false,bottom:true}));
  B.add(M.roof,prism(ring,Y(PAR)-.6,Y(PAR)-.55));
  if(detail==='far')return finish();

  const at=(e,t,out=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*out,e.a[1]+e.d[1]*t+e.normal[1]*out];
  const yawOf=e=>-Math.atan2(e.d[1],e.d[0]);
  const place=(m,geom,e,t,out,y,s,turn=0)=>{const q=at(e,t,out);
    B.add(m,geom,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e)+turn)).multiply(new THREE.Matrix4().makeScale(...s)));};
  const box=(m,e,t,out,y,s)=>place(m,BOX,e,t,out,y,s);
  // `where` ([along, out, thickness]): lettering on a sign that hangs square to the wall; `e.normal` is then the way the lettering faces.
  const text=(str,e,t,y,h,m,out,stroke=.16,where=null)=>{if(!str)return;const c=where&&at({...e,normal:e.wallNormal},where[0],where[1]),q=where?c.map((v,i)=>v+e.normal[i]*Math.abs(where[2])):at(e,t,out),mm=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1])));
    for(const {geometry,matrix} of textBoxes(str,{height:h,stroke,depth:.04}))B.add(m,compact?FACE:geometry,mm.clone().multiply(matrix));};
  const fit=(str,w,max=.36)=>Math.max(compact?.13:.16,Math.min(max,(w-.7)/Math.max(1,str.length*1.05-.25)));

  // A piece of wall between two heights (absolute), as wide as `w`.
  const wall=(m,e,t,w,y0,y1,out=special?-.13:-.15,deep=.3)=>{if(y1-y0>.01)box(m,e,t,out,(y0+y1)/2,[w,y1-y0,deep]);};
  const under=(e,t0,t1)=>wall(wallMat,e,(t0+t1)/2,t1-t0,low,floor,-.02,.3);

  // Spec 0109 (revisão 2): the walls that look to no street are not blank either, unless another building stands against them (`taken`): in a
  // complex they are glazed like the rest; in a small building they have plain windows and a service door.
  const blind=[];
  // Ground-storey party walls on every edge that is not a shopfront (the fronts are glass).
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];
    if(fronts.some(f=>(same(f.a,a)&&same(f.b,b))||(same(f.a,b)&&same(f.b,a))||fronted&&onFront(f,a,b,special?.upper?1.4:.35)))continue;
    if(podium&&sides.some(f=>onFront(f,a,b)))continue; // glazed below
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),base=fronted?low:datum;
    if(fronted&&!special&&len>=(podium?3:4)&&!sides.some(f=>onFront(f,a,b))){
      const d=[(b[0]-a[0])/len,(b[1]-a[1])/len],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],k=inRing([mid[0]+d[1]*.3,mid[1]-d[0]*.3],ring)?-1:1,normal=[d[1]*k,-d[0]*k];
      const free=[.2,.5,.8].filter(t=>!taken(a[0]+d[0]*len*t+normal[0]*1.6,a[1]+d[1]*len*t+normal[1]*1.6)).length;
      if(free>1){blind.push({a,b,d,length:len,mid,normal,units:[]});if(podium)continue;}
    }
    B.add(wallMat,BOX,new THREE.Matrix4().makeTranslation((a[0]+b[0])/2,(base+datum+G)/2,(a[1]+b[1])/2).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(b[1]-a[1],b[0]-a[0]))).multiply(new THREE.Matrix4().makeScale(len,datum+G-base,.3)));}

  for(const e of podium?[...fronts,...sides,...blind]:[]){
    // Spec 0109: a complex. Stone: strip windows between precast bands; glass: a curtain wall. Mullions every 3 m, and plain glazing at the
    // sidewalk wherever no shop stands.
    const long=e.length,glazed=podium==='glass';
    box(M.trim,e,long/2,.06,Y(G+.02),[long+.1,.3,.24]);box(wallMat,e,long/2,.08,Y(PAR-.25),[long+.2,.5,.3]);
    for(let k=1;k<levels;k++){const y=G+(k-1)*PODIUM.storey+PODIUM.storey/2+.1,h=glazed?2.9:1.9;
      box(glazed?M.curtain:M.window,e,long/2,.03,Y(y),[long-.6,h,.08]);
      const n=Math.max(1,Math.round(long/3));for(let i=0;i<=n;i++)box(glazed?M.mullion:wallMat,e,.3+(long-.6)*i/n,.07,Y(y),[glazed?.08:.5,h,.12]);}
    let from=.2;
    for(const u of [...(e.units??[]),{t0:long-.2,t1:long-.2}]){
      // Spans of at most 9 m, each down to its own sidewalk.
      const gap=u.t0-from,parts=gap<1.4?1:Math.ceil(gap/9),w=gap/parts;
      for(let k=0;k<parts&&gap>.25;k++){
        const mid=from+w*(k+.5);floor=Math.min(floorAt(e,mid-w/2),floorAt(e,mid+w/2),floorAt(e,mid));
        const top=datum+3.7,tall=top-floor;
        if(gap<1.4){wall(wallMat,e,mid,w,low,datum+G,-.1);continue;}
        under(e,mid-w/2,mid+w/2);
        box(M.mullion,e,mid,.04,Y(.2),[w,.4,.16]);box(M.window,e,mid,-.04,Y(.35+(tall-.3)/2),[w,tall-.3,.06]);wall(wallMat,e,mid,w,top,datum+G,.02,.2);
        if(tall>4.6)box(M.mullion,e,mid,.04,Y(2.9),[w,.14,.14]);
        const n=Math.max(1,Math.round(w/2));for(let i=0;i<=n;i++)box(M.mullion,e,mid-w/2+w*i/n,.03,Y(tall/2),[.08,tall,.12]);
      }
      from=u.t1;}
    floor=datum;
  }
  for(const e of podium?[]:[...fronts,...sides]){
    // Piers at both ends, a stone course over the shopfronts, the cornice and the upper storeys' windows.
    wall(wallMat,e,.2,.4,fronted?low:datum,datum+G);wall(wallMat,e,e.length-.2,.4,fronted?low:datum,datum+G);
    if(fronted&&!e.units?.length)under(e,.4,e.length-.4);
    if(special){buildingLook({special,l,e,B,M,colour,box,place,at,text,wall,datum,G,PAR,top:TOP,floorAt,posts:kerbPosts(l,e),front:e===fronts[0],low});if(e===fronts[0])continue;}
    box(M.trim,e,e.length/2,.06,Y(G+.08),[e.length+.2,.16,.3]);
    box(M.trim,e,e.length/2,.12,Y(PAR-.35),[e.length+.3,.22,.36]);box(M.trim,e,e.length/2,.2,Y(PAR-.12),[e.length+.4,.18,.5]);
    const n=Math.max(1,Math.floor((e.length-1)/2.4));
    for(let k=1;k<levels;k++){const cy=G+(k-1)*SHOP.storey+1.75;
      for(let i=0;i<n;i++){const t=.5+(i+.5)*(e.length-1)/n;
        box(M.trim,e,t,.04,Y(cy),[1.25,2.05,.1]);box(M.window,e,t,.09,Y(cy),[1.05,1.85,.06]);if(lean)continue;box(M.trim,e,t,.13,Y(cy),[1.05,.05,.04]);
        box(M.trim,e,t,.1,Y(cy-1.05),[1.4,.1,.22]);box(M.trim,e,t,.08,Y(cy+1.13),[1.45,.22,.16]);}}
  }

  for(const e of podium||!fronted||special?[]:[...blind,...sides]){
    const n=Math.max(1,Math.floor((e.length-1)/3.4)),pitch=(e.length-1)/n,door=e.length>6&&blind.includes(e)?Math.floor(n/2):-1;
    for(let i=0;i<n;i++){const t=.5+(i+.5)*pitch,y=floorAt(e,t);
      if(i===door){box(M.metal,e,t,.17,y+1.05,[1.05,2.1,.06]);box(M.trim,e,t,.17,y+2.2,[1.3,.12,.1]);}
      else{box(M.trim,e,t,.16,y+2.3,[1.5,1.15,.08]);box(M.window,e,t,.19,y+2.3,[1.3,.95,.06]);}
      if(blind.includes(e))for(let k=1;k<levels;k++){const cy=Y(G+(k-1)*SHOP.storey+1.75);box(M.trim,e,t,.04,cy,[1.25,1.75,.1]);box(M.window,e,t,.09,cy,[1.05,1.55,.06]);}}
  }

  // The room of one unit, seen through the glass: partitions, floor, ceiling, back wall, then its furniture.
  const room=(e,u)=>{
    const w=u.t1-u.t0,mid=(u.t0+u.t1)/2;let D=SHOP.depth;
    while(D>2.4&&!inRing(at(e,mid,-D),ring))D-=.6;
    const ib=(m,t,d,y,s)=>{if(inRing(at(e,t,-d),ring))box(m,e,t,-d,y,s);};
    const cyl=(m,t,d,y,r,h)=>{const q=at(e,t,-d);if(inRing(q,ring))B.add(m,CYL,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeScale(r,h,r)));};
    const lamp=(t,d)=>{const q=at(e,t,-d);B.add(M.lamp,SPH,new THREE.Matrix4().makeTranslation(q[0],Y(G-1.15),q[1]).multiply(new THREE.Matrix4().makeScale(.13,.13,.13)));
      B.add(M.metal,CYL,new THREE.Matrix4().makeTranslation(q[0],Y(G-.72),q[1]).multiply(new THREE.Matrix4().makeScale(.006,.85,.006)));};
    ib(u.kind==='bank'?M.marble:M.floor,mid,D/2,Y(.02),[w,.04,D]);
    ib(M.white,mid,D/2,Y(G-.28),[w,.04,D]);
    ib(M.wall,u.t0,D/2,Y(G/2),[.1,G,D]);ib(M.wall,u.t1,D/2,Y(G/2),[.1,G,D]);ib(u.look?.inside?colour('inside',u.look.inside,{side:THREE.DoubleSide}):M.wall,mid,D,Y(G/2),[w,G,.1]);
    lamp(mid-w*.22,1.4);if(!lean)lamp(mid+w*.22,1.4);if(D>3.6&&!lean){lamp(mid-w*.22,3.1);lamp(mid+w*.22,3.1);}
    const stool=(t,d,m=M.metal)=>{cyl(m,t,d,Y(.45),.17,.04);cyl(M.metal,t,d,Y(.22),.02,.44);};
    const table=(t,d)=>{cyl(M.metal,t,d,Y(.37),.03,.74);cyl(M.wood,t,d,Y(.75),.34,.04);stool(t-.62,d);stool(t+.62,d);};
    switch(u.kind){
      case 'cafe':case 'restaurant':{
        ib(M.wood,mid+w*.1,D-.7,Y(.55),[w*.62,1.1,.7]);ib(M.top,mid+w*.1,D-.7,Y(1.12),[w*.62+.1,.06,.78]);
        ib(M.steel,mid+w*.25,D-.75,Y(1.42),[.8,.55,.5]);
        for(const k of [-1,0,1])ib(M.board,mid+w*.1+k*1.5,D-.1,Y(2.55),[1.3,.9,.04]);
        for(let t=u.t0+1.2,i=0;t<u.t1-1.1&&i<(lean?1:4);t+=2.1,i++)table(t,1.3);
        if(D>3.6&&!lean)for(let t=u.t0+1.5,i=0;t<u.t1-1.5&&i<3;t+=2.6,i++)table(t,2.7);break;}
      case 'bank':{
        ib(M.wood,mid,D-1.5,Y(.55),[w*.7,1.1,.6]);ib(M.top,mid,D-1.5,Y(1.12),[w*.7+.1,.06,.7]);ib(M.glass,mid,D-1.5,Y(1.6),[w*.7,.9,.03]);
        for(const s of [-1,1]){ib(M.wood,mid+s*(w/2-1.5),1.7,Y(.38),[1.3,.76,.65]);ib(M.metal,mid+s*(w/2-1.5),2.35,Y(.45),[.45,.9,.45]);}
        for(const s of [0,1]){ib(M.board,u.t0+.9+s*.9,D-.28,Y(.95),[.6,1.9,.5]);ib(M.screen,u.t0+.9+s*.9,D-.54,Y(1.35),[.4,.3,.03]);}
        break;}
      case 'market':{
        for(let t=u.t0+1.1;t<u.t1-1.9;t+=1.7)ib(M.shelf,t,D*.55+.4,Y(1),[.45,2,D*.6]);
        for(let t=u.t0+.9,i=0;t<u.t1-1.2;t+=1.1,i++)ib(M.crate[i%6],t,.7,Y(.3),[.9,.55,.6]);
        ib(M.wood,u.t1-1.2,1.5,Y(.5),[1.2,1,.6]);break;}
      case 'pharmacy':{
        ib(M.shelf,mid,D-.3,Y(1.1),[w-.4,2.2,.4]);ib(M.wood,mid,2.4,Y(.55),[w*.6,1.1,.6]);
        for(let t=u.t0+1.4;t<u.t1-1.2;t+=2.2)ib(M.shelf,t,1.3,Y(.8),[1.4,1.6,.4]);break;}
      case 'salon':{
        ib(M.glass,mid,D-.15,Y(1.55),[w*.7,1.3,.03]);ib(M.wood,mid,D-.5,Y(.5),[w*.7,1,.4]);
        for(let t=mid-w*.25,i=0;i<3;t+=w*.25,i++){ib(M.board,t,D-1.4,Y(.5),[.55,.55,.55]);cyl(M.steel,t,D-1.4,Y(.25),.04,.5);ib(M.board,t,D-1.15,Y(.95),[.55,.9,.12]);}
        ib(M.wood,u.t1-1,1.4,Y(.55),[1.2,1.1,.6]);break;}
      case 'books':{
        ib(M.wood,u.t0+.5,D/2,Y(1.1),[.4,2.2,D-.8]);ib(M.wood,u.t1-.5,D/2,Y(1.1),[.4,2.2,D-.8]);ib(M.wood,mid,D-.3,Y(1.1),[w-.8,2.2,.4]);
        for(let i=0;i<4;i++)ib(M.crate[(i+2)%6],mid-1.2+i*.8,2.2,Y(.5),[.6,.12,.5]);ib(M.wood,mid,2.2,Y(.38),[2.8,.76,1]);break;}
      case 'cleaner':{
        ib(M.wood,mid,1.8,Y(.55),[Math.max(1,w-1.4),1.1,.6]);ib(M.steel,mid,D-1,Y(1.75),[Math.max(1,w-1),.03,.03]);
        for(let t=mid-w/2+1,i=0;t<mid+w/2-1;t+=.4,i++)ib(M.garment[i%4],t,D-1,Y(1.2),[.28,1,.08]);break;}
      case 'bakery':{ // spec 0127: Kream: a glass case of sweets by the window, a pale counter, pendant lamps, small wall tables
        const treats=[0x4a2a1c,0x4a2a1c,0x7f9a4e,0xd9b27a],left=e.normal[1]*e.d[0]-e.normal[0]*e.d[1]>0?u.t0:u.t1,sign=left===u.t0?1:-1,c=left+sign*w*.28,cw=w*.42;
        ib(M.wood,c,1.15,Y(.4),[cw,.8,.7]);ib(M.top,c,1.15,Y(.82),[cw+.06,.05,.76]);ib(M.glass,c,.86,Y(1.12),[cw,.55,.03]);ib(M.top,c,1.15,Y(1.42),[cw+.06,.05,.76]);
        for(let row=0;row<2;row++)for(let i=0,n=Math.max(4,Math.round(cw/.24));i<n;i++){const q=at(e,c-cw/2+(i+.5)*cw/n,-(1.0+row*.28));
          B.add(colour('treat',treats[(i>>1)%4],{roughness:.9}),SPH,new THREE.Matrix4().makeTranslation(q[0],Y(.94+row*.02),q[1]).multiply(new THREE.Matrix4().makeScale(.095,.09,.095)));}
        ib(M.white,mid+sign*w*.05,D-1.4,Y(.55),[w*.7,1.1,.7]);ib(M.top,mid+sign*w*.05,D-1.4,Y(1.12),[w*.7+.08,.06,.8]);ib(M.steel,mid-sign*w*.18,D-1.4,Y(1.42),[.7,.55,.5]);
        for(const k of [-1,0,1])ib(M.board,mid+k*1.25,D-.1,Y(2.5),[1.1,.8,.04]);
        for(const k of [1.9,2.9]){ib(M.wood,left+sign*(w-.35),k,Y(.78),[.5,.05,.6]);ib(M.pot,left+sign*(w-.3),k,Y(.92),[.16,.22,.16]);ib(M.leaf,left+sign*(w-.3),k,Y(1.16),[.3,.3,.3]);}
        break;}
      case 'optician':{
        ib(M.wood,mid,D-.3,Y(1.1),[w-.5,2.2,.4]);ib(M.glass,mid,1.6,Y(.5),[w*.7,1,.6]);ib(M.wood,mid,1.6,Y(.2),[w*.7+.1,.4,.62]);break;}
      default:{
        ib(M.wood,mid+w*.15,D-1.2,Y(.55),[w*.5,1.1,.6]);ib(M.shelf,mid,D-.3,Y(1.1),[w-.4,2.2,.4]);
        ib(M.wood,mid-w*.2,1.4,Y(.4),[1.2,.8,.8]);}
    }
  };

  // Spec 0109: the shops upstairs: a sign box between the storey's sill and the shopfronts below, spread along the street walls.
  if(layout.upper?.length&&!special){
    const walls=fronts.filter(e=>e.length>4);let i=0;
    const slots=walls.flatMap(e=>{const n=Math.max(1,Math.floor(e.length/6.5));return Array.from({length:n},(_,k)=>[e,(k+.5)*e.length/n,e.length/n]);}).slice(0,layout.upper.length);
    for(const [e,t,room] of slots){const u=layout.upper[i++],w=Math.min(room-.5,5.6),h=fit(u.sign,w,.34);
      box(colour('fascia',u.style.fascia),e,t,.26,Y(G+.62),[w,.62,.2]);text(u.sign,e,t,Y(G+.62-h/2),h,colour('letters',u.style.letters),.375);}
  }

  // Shopfronts, one per unit: a dark timber frame, a stall riser, tall glass, a transom, mullions, a fascia over them.
  for(const e of fronts)for(const u of e.units){
    const t0=u.t0,t1=u.t1,w=t1-t0,mid=(t0+t1)/2,dc=unitDoor(u),dw=SHOP.doorWidth,s=u.style;
    const look=u.look,FR=look?.frame?colour('frame',look.frame):M.frame;
    const fascia=colour('fascia',look?.fascia??s.fascia),letters=colour('letters',s.letters);
    floor=floorAt(e,dc);const lift=datum-floor;
    if(fronted){
      // The wall between this shop and the level storey above it, with a band of windows where the street has dropped far enough.
      under(e,t0,t1);wall(wallMat,e,mid,w,floor+4.2,datum+G,-.05,.2);
      if(lift>1.3)for(let k=0,rows=Math.max(1,Math.round(lift/3.2));k<rows;k++)box(podium==='glass'?M.curtain:M.window,e,mid,.07,Y(G+.3+(lift-.3)*(k+.5)/rows),[w-.5,(lift-.3)/rows-.35,.06]);
      for(const t of [t0,t1])wall(wallMat,e,t,.4,low,datum+G);
    }else{box(wallMat,e,t0,-.15,Y(G/2),[.4,G,.3]);box(wallMat,e,t1,-.15,Y(G/2),[.4,G,.3]);}
    box(FR,e,mid,.04,Y(.25),[w,.5,.14]);
    box(M.glass,e,mid,.02,Y(1.8),[w,2.6,.03]);
    box(FR,e,mid,.05,Y(3.12),[w,.1,.12]);box(M.glass,e,mid,.02,Y(3.4),[w,.45,.03]);box(FR,e,mid,.05,Y(3.66),[w,.1,.12]);
    const k=Math.max(1,Math.round(w/1.7));
    for(let i=0;i<=k;i++){const t=t0+w*i/k;if(Math.abs(t-dc)<dw/2+.05)continue;box(FR,e,t,.05,Y(1.85),[.09,3.6,.12]);}
    if(look)unitLook({look,u,e,w,mid,dc,dw,datum,floor,Y,G,PAR,B,M,colour,box,place,at,text,wall});
    else box(fascia,e,mid,.1,Y(3.98),[w+.1,.56,.16]);box(FR,e,mid,.18,Y(3.69),[w+.1,.06,.06]);
    // Spec 0098: a store as wide as its building (a supermarket, a drugstore) carries its name on a tall board over the fascia.
    if(look);
    else if(wideStore(u,w)){const h=.72,bw=Math.min(w-1,u.sign.length*h*1.05+1.4);box(fascia,e,mid,.22,Y(4.36),[bw,1.1,.24]);text(u.sign,e,mid,Y(4),h,letters,.36);}
    else text(u.sign,e,mid,Y(3.83),fit(u.sign,w),letters,.2);
    // A recessed double glass door with brass push bars, in a frame, a step of stone at the threshold.
    if(look){for(const sd of [-1,1])box(FR,e,dc+sd*(dw/2+.02),.02,Y(1.55),[.12,3.1,.14]);box(FR,e,dc,.02,Y(2.55),[dw,.12,.12]);box(FR,e,dc,-.5,Y(.14),[dw,.28,.06]);}
    else{box(M.wall,e,dc,-.35,Y(1.5),[dw,3,.04]);box(FR,e,dc,0,Y(1.55),[dw+.16,3.1,.08]);}
    for(const sd of [-1,1]){box(M.glass,e,dc+sd*dw/4,-.5,Y(1.25),[dw/2-.06,2.4,.03]);if(look)for(const k of [-1,1])box(FR,e,dc+sd*dw/4+k*(dw/4-.05),-.5,Y(1.25),[.07,2.5,.06]);else box(FR,e,dc+sd*dw/4,-.5,Y(1.25),[dw/2-.02,2.5,.04]);
      box(M.brass,e,dc+sd*.18,-.42,Y(1.1),[.04,.9,.04]);}
    box(M.trim,e,dc,.2,Y(-.05),[dw+.3,.1,.5]);
    // Gooseneck lamps over the fascia of a wide unit.
    if(w>=5&&!lean&&!wideStore(u,w)&&!look)for(let t=t0+1.2;t<t1-.8;t+=2.8){box(M.metal,e,t,.35,Y(4.45),[.04,.04,.5]);
      const q=at(e,t,.6);B.add(M.metal,new THREE.ConeGeometry(.16,.14,10,1,true),new THREE.Matrix4().makeTranslation(q[0],Y(4.38),q[1]));
      B.add(M.lamp,new THREE.CircleGeometry(.14,10),new THREE.Matrix4().makeTranslation(q[0],Y(4.31),q[1]).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)));}
    // An awning over the windows beside the door (sloping canvas with a valance), for the shops that wear one.
    if(look?look.awning:s.awning){const a0=dc+dw/2+.25<t1-1?dc+dw/2+.25:t0+.2,a1=a0>dc?t1-.2:dc-dw/2-.25,aw=a1-a0;
      if(aw>1.6){const awn=colour('awning',look?.awning??s.awning,{roughness:.85,side:THREE.DoubleSide}),q=at(e,(a0+a1)/2,.7);
        B.add(awn,BOX,new THREE.Matrix4().makeTranslation(q[0],Y(3.0),q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e))).multiply(new THREE.Matrix4().makeRotationX(-.42)).multiply(new THREE.Matrix4().makeScale(aw,.03,1.55)));
        box(awn,e,(a0+a1)/2,1.4,Y(2.64),[aw,.28,.02]);}}
    // Street dressing: a hanging blade sign, an A-frame board, planter pots.
    if(!look&&['cafe','restaurant','books','salon','optician'].includes(u.kind)){
      place(M.metal,BOX,e,t1-.6,.55,Y(3.35),[.04,.04,1.0],Math.PI/2);place(fascia,BOX,e,t1-.6,.9,Y(3.0),[.05,.5,.55],Math.PI/2);}
    if(!look?.patio&&!look?.plants&&['cafe','restaurant','market'].includes(u.kind)&&w>3.8){
      for(const sd of [-1,1])place(M.board,BOX,e,dc+dw/2+.9,1.5+sd*.12,Y(.48),[.6,.92,.04]);
      text('OPEN',e,dc+dw/2+.9,Y(.62),.1,M.chalk,1.5+.14,.18);}
    if(['shop','salon','books','optician','pharmacy'].includes(u.kind)&&!lean)for(const sd of [-1,1]){const q=at(e,dc+sd*(dw/2+.5),.55);
      B.add(M.pot,CYL,new THREE.Matrix4().makeTranslation(q[0],Y(.25),q[1]).multiply(new THREE.Matrix4().makeScale(.2,.5,.2)));
      B.add(M.leaf,SPH,new THREE.Matrix4().makeTranslation(q[0],Y(.7),q[1]).multiply(new THREE.Matrix4().makeScale(.28,.3,.28)));}
    room(e,u);floor=datum;
  }
  return finish();
}
