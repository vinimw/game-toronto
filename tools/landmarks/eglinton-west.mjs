// The Eglinton West corridor landmarks (docs/specs/0080). Frame: src/landmark-frame.js.
// SOURCES: OSM outlines 78288184 (124 Eglinton Ave W: office, 4 levels), 56476847 (40 Orchard View Blvd: the
// library podium, 2 levels) with part 167925820 (Stanley Knowles Co-op, levels 2–17), 104938638 (the retail row
// of 253–263 Eglinton Ave W) and the OSM point of Sake Bar Kushi (node 6358860983); mapped library entrance node
// 1300861036. Leasing listings: 124 Eglinton Ave W is a four-storey office building of 1987, renovated 2023. TPL
// archive: the Northern District branch (1975, Pentland and Baker Architects) is a concrete building.
// ESTIMATED: every colour, storey height, window rhythm, the entrances' size, the canopies, the storefront split
// of the retail row and the look of the Kushi frontage (dark timber, fabric curtain, two red lanterns, a name
// board). Original geometry from those outlines; nothing from Street View or Google Maps is used, as image or as
// shape. No interior, no menu, no people.
import * as THREE from 'three';
import {Batch,mat,prism,faces} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {edges,ecLayout,libraryLayout,kushiLayout,ccLayout,EC,LIBRARY,KUSHI,CC} from '../../src/eglinton-west.js';

const M={
  precast:mat('precast',0xb7a991,{roughness:.9}),
  band:mat('spandrel',0x8f826e,{roughness:.9}),
  glass:mat('glass',0x40525c,{roughness:.12,metalness:.15}),
  frame:mat('dark-frame',0x23272a,{roughness:.5,metalness:.15}),
  lit:mat('lobby-glow',0xe0cf9f,{roughness:.6,emissive:0x5a4a2c}),
  warm:mat('warm-glass',0x4a3626,{roughness:.15,metalness:.1,emissive:0x2e1c0e}),
  roof:mat('roof',0x7d7b76,{roughness:.95}),
  plant:mat('roof-plant',0x6f7478,{roughness:.8}),
  concrete:mat('concrete',0xa9a59c,{roughness:.95}),
  brick:mat('brick',0x7f5444,{roughness:.95}),
  sign:mat('sign-panel',0x2f3336,{roughness:.6}),
  stucco:mat('stucco',0x9a8f84,{roughness:.95}),
  timber:mat('charred-timber',0x2a201a,{roughness:.8}),
  board:mat('name-board',0x5e3f27,{roughness:.7}),
  letters:mat('sign-letters',0xf1e6cf,{roughness:.5,emissive:0x3a3428}),
  darkBrick:mat('dark-brick',0x2b2726,{roughness:.95}),
  black:mat('black-trim',0x141414,{roughness:.6}),
  sill:mat('sill',0x8e8a84,{roughness:.9}),
  ac:mat('air-conditioner',0xd9d8d2,{roughness:.7}),
  agedWood:mat('aged-wood',0x8b7863,{roughness:.95}),
  woodSeam:mat('wood-seam',0x5e5040,{roughness:1}),
  darkGlass:mat('dark-glass',0x1d2326,{roughness:.1,metalness:.15}),
  orange:mat('orange-emblem',0xe2781e,{roughness:.6,emissive:0x3a1a04,side:THREE.DoubleSide}),
  white:mat('white-sign',0xf1efe9,{roughness:.6}),
  lightPanel:mat('light-grey-panel',0xc8cbcc,{roughness:.8}),
  panelJoint:mat('panel-joint',0x9a9d9f,{roughness:.8}),
  bikeLane:mat('bike-lane',0x3f8a4b,{roughness:.9}),
  plant:mat('planter-shrub',0x4f6f3a,{roughness:1}),
  soil:mat('tree-pit',0x4a3b2e,{roughness:1}),
  bark:mat('bark',0x5d4a3a,{roughness:1}),
  pole:mat('lamp-pole',0x3a3d40,{roughness:.6,metalness:.15}),
  basket:mat('basket',0x2f3a2a,{roughness:.9,side:THREE.DoubleSide}),
  flowers:mat('flowers',0xc4466f,{roughness:.9}),
  rack:mat('bike-rack',0x8a8f94,{roughness:.4,metalness:.15}),
  timber2:mat('timber-fins',0x9a6b43,{roughness:.8}),
  deck:mat('pool-deck',0xc9c4ba,{roughness:.9}),
  water:mat('pool-water',0x3f9fc2,{roughness:.1,metalness:.1,emissive:0x0a2a36}),
  guardGlass:mat('guard-glass',0xa9c3cc,{roughness:.08,transparent:true,opacity:.45,side:THREE.DoubleSide}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
// prism() draws its walls facing out for rings of positive signed area (x east, z south): turn the others.
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const local=(l,e)=>({...e,a:toLandmark(l,e.a),b:toLandmark(l,e.b),mid:toLandmark(l,e.mid)});
// A box set against a wall: `t` metres along the edge, `out` metres proud of it (negative: inside), `depth` thick.
function onWall(B,material,e,t,w,y0,h,out=.05,depth=.12){
  const x=e.a[0]+e.d[0]*t+e.normal[0]*(out-depth/2),z=e.a[1]+e.d[1]*t+e.normal[1]*(out-depth/2);
  B.add(material,BOX,new THREE.Matrix4().makeTranslation(x,y0+h/2,z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(w,h,depth)));
}
// A box at a point, turned to an edge's direction.
const at=(B,material,p,e,y,s)=>B.add(material,BOX,new THREE.Matrix4().makeTranslation(p[0],y,p[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(...s)));
const plinth=(B,ring)=>B.add(M.concrete,prism(solid(ring),-3,0,{top:false})); // under the low side of the block
const finish=(B,l,id,detail)=>{const root=new THREE.Group();root.name=`landmark:${id}:${detail}`;for(const mesh of B.meshes(id))root.add(mesh);
  root.userData={landmark:id,osmId:l.osmId,detail,spec:'0080'};return root;};

// 124 Eglinton Ave W (EC Toronto on the 2nd floor): a 1980s four-storey office block. Glazed ground floor between
// precast piers, three upper floors of precast panels with a ribbon window on each, a parapet and a roof plant;
// the building entrance at the middle of the Eglinton front, under a canopy with a blank sign band.
export function buildEcToronto(l,detail='near'){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),E=ecLayout(l),top=E.height;
  plinth(B,ring);B.add(M.precast,prism(solid(ring),0,top+.9,{top:false}));B.add(M.roof,prism(solid(ring),top+.5,top+.55));
  for(const e of edges(l.points).map(e=>local(l,e))){
    if(e.length<1)continue;
    onWall(B,M.glass,e,e.length/2,Math.max(.1,e.length-.8),.2,EC.ground-.8,.04,.06);
    const piers=Math.max(1,Math.round(e.length/6));
    for(let i=0;i<=piers;i++)onWall(B,M.precast,e,i*e.length/piers,.7,0,EC.ground,.18,.36);
    onWall(B,M.band,e,e.length/2,e.length,EC.ground-.6,.6,.2,.3);
    for(let f=1;f<EC.levels;f++){const y=EC.ground+(f-1)*EC.storey;
      onWall(B,M.glass,e,e.length/2,Math.max(.1,e.length-1.2),y+.9,1.7,.04,.06);
      onWall(B,M.band,e,e.length/2,e.length,y+.78,.12,.12,.2);}
    onWall(B,M.band,e,e.length/2,e.length,top+.3,.6,.12,.24); // parapet coping
  }
  const front=local(l,E.front),door=toLandmark(l,E.door),n=E.normal;
  at(B,M.lit,[door[0]+n[0]*.08,door[1]+n[1]*.08],front,1.45,[3.4,2.9,.06]);
  for(const s of [-1,1])at(B,M.frame,[door[0]+n[0]*.12+front.d[0]*s*1.75,door[1]+n[1]*.12+front.d[1]*s*1.75],front,1.5,[.12,3,.12]);
  at(B,M.frame,[door[0]+n[0]*1.6,door[1]+n[1]*1.6],front,3.45,[5.6,.25,3.2]); // canopy
  at(B,M.sign,[door[0]+n[0]*.25,door[1]+n[1]*.25],front,EC.ground-.3,[6.4,.9,.12]); // sign band (no lettering)
  const c=ring.reduce((m,q)=>[m[0]+q[0]/ring.length,m[1]+q[1]/ring.length],[0,0]);
  B.add(M.plant,BOX,new THREE.Matrix4().makeTranslation(c[0],top+1.6,c[1]).multiply(new THREE.Matrix4().makeScale(8,2.2,6)));
  return finish(B,l,'ec-toronto',detail);
}

// Toronto Public Library Northern District: a concrete two-storey podium with tall glazing between concrete fins on
// its street fronts, the co-op tower (brick, a window band on each floor) rising from it, the main entrance on the
// east side with a glass vestibule and canopy. The far model is the tower and podium silhouette (seen from Yonge St).
export function buildNorthernDistrictLibrary(l,detail='near'){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),L=libraryLayout(l),near=detail==='near';
  const tower=L.tower?{...L.tower,ring:L.tower.ring.map(p=>toLandmark(l,p))}:null;
  if(!near){B.add(M.concrete,prism(solid(ring),0,LIBRARY.podium));if(tower)B.add(M.brick,prism(solid(tower.ring),tower.base,tower.top));return finish(B,l,'northern-district-library',detail);}
  plinth(B,ring);B.add(M.concrete,prism(solid(ring),0,LIBRARY.podium+.8,{top:false}));B.add(M.roof,prism(solid(ring),LIBRARY.podium+.4,LIBRARY.podium+.45));
  for(const e of edges(l.points).map(e=>local(l,e))){
    if(e.length<3)continue;
    const fins=Math.max(1,Math.round(e.length/4.5));
    if(e.normal[1]>.3||e.normal[0]>.5){ // street sides (Orchard View Blvd, the east courtyard): tall glazing
      onWall(B,M.glass,e,e.length/2,e.length-.6,.3,LIBRARY.podium-1.6,.04,.06);
      for(let i=0;i<=fins;i++)onWall(B,M.concrete,e,i*e.length/fins,.55,0,LIBRARY.podium,.3,.6);
    }else for(let i=0;i<fins;i++)onWall(B,M.glass,e,(i+.5)*e.length/fins,1.2,4.6,1.6,.04,.06); // service sides: slot windows
    onWall(B,M.concrete,e,e.length/2,e.length,LIBRARY.podium-1.3,1.3+.8,.35,.5); // the podium's deep fascia
  }
  if(tower){
    B.add(M.brick,prism(solid(tower.ring),tower.base,tower.top,{top:false}));B.add(M.roof,prism(solid(tower.ring),tower.top,tower.top+.05));
    for(const e of edges([...tower.ring.map(p=>[p[0],p[1]]),tower.ring[0]])){
      if(e.length<2)continue;
      for(let f=0;f<LIBRARY.levels;f++){const y=tower.base+f*LIBRARY.storey;
        onWall(B,M.glass,e,e.length/2,Math.max(.4,e.length*.62),y+.9,1.4,.04,.06);
        onWall(B,M.concrete,e,e.length/2,e.length,y,.18,.1,.2);}
    }
  }
  const side=local(l,L.side),door=toLandmark(l,L.entrance),n=L.normal;
  at(B,M.lit,[door[0]+n[0]*1.1,door[1]+n[1]*1.1],side,1.5,[4,3,2.2]); // glass vestibule
  at(B,M.frame,[door[0]+n[0]*2.2,door[1]+n[1]*2.2],side,3.3,[6,.3,4.4]);   // canopy
  for(const s of [-1,1])at(B,M.frame,[door[0]+n[0]*4+side.d[0]*s*2.6,door[1]+n[1]*4+side.d[1]*s*2.6],side,1.6,[.18,3.2,.18]);
  return finish(B,l,'northern-district-library',detail);
}

// Sake Bar Kushi, revisão 1 (owner's street-level reference, looked at only; nothing of it is used as texture): a
// two-storey front of dark, almost black brick; upstairs windows in dark frames, one with a window air conditioner;
// on the ground floor, left to right: an aged-wood board reading IZAKAYA, a dark shop window with round orange
// emblems, the glass door set back between the windows under a square white sign (a black ring and KUSHI), the
// second dark window and an aged-wood board reading SAKE BAR. On the west (the viewer's right) a light-grey modern
// front with a black door (257) and a large window; east of Kushi the rest of the row. On the sidewalk: concrete
// planters, a bare street tree, a lamp post with hanging flower baskets, a flower-shaped bicycle rack and the green
// cycle lane along the kerb. Letters in the project's own stroke font.
export function buildSakeBarKushi(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),K=kushiLayout(l),H=KUSHI.height,G=KUSHI.ground;
  const front=local(l,K.front),n=front.normal,d=front.d,[k0,k1]=K.kushi,L=front.length;
  const P=(t,out=0)=>[front.a[0]+d[0]*t+n[0]*out,front.a[1]+d[1]*t+n[1]*out];
  const text=(str,t,y,height,material,out=.1,stroke=.14)=>{const q=P(t,out),place=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1])));
    for(const {geometry,matrix} of textBoxes(str,{height,stroke,depth:.04}))B.add(material,geometry,place.clone().multiply(matrix));};
  plinth(B,ring);B.add(M.stucco,prism(solid(ring),0,H+KUSHI.parapet,{top:false}));B.add(M.roof,prism(solid(ring),H,H+.05));
  for(const e of edges(l.points).map(e=>local(l,e)))if(e.length>1)onWall(B,M.band,e,e.length/2,e.length,H+KUSHI.parapet-.2,.2,.08,.2);
  // East of Kushi: the rest of the row, a plain storefront.
  if(k0>1.5){onWall(B,M.stucco,front,k0/2,k0,0,H,.06,.12);onWall(B,M.glass,front,k0/2,k0-1,.5,2.8,.1,.06);onWall(B,M.sign,front,k0/2,k0-.6,3.4,.7,.14,.1);
    for(let x=.8;x<k0-.6;x+=2.6)onWall(B,M.glass,front,x+.7,1.3,G+.9,1.6,.1,.06);}
  // Kushi: the dark brick front, both storeys, with a slim cornice.
  const kw=k1-k0,km=(k0+k1)/2;
  onWall(B,M.darkBrick,front,km,kw,0,H+KUSHI.parapet,.14,.2);
  onWall(B,M.black,front,km,kw+.1,H+KUSHI.parapet-.25,.25,.24,.2);
  onWall(B,M.black,front,km,kw,G-.12,.18,.2,.16); // the line between the storeys
  // Upstairs: three tall windows in dark frames; an air conditioner in the west one.
  for(const [i,f] of [[0,.2],[1,.5],[2,.8]]){
    const t=k0+kw*f;onWall(B,M.black,front,t,1.5,G+.85,2,.17,.08);onWall(B,M.glass,front,t,1.25,G+1,1.75,.2,.04);
    onWall(B,M.black,front,t,1.25,G+1.85,.06,.22,.04);onWall(B,M.sill,front,t,1.7,G+.8,.1,.25,.18);
    if(i===2)onWall(B,M.ac,front,t,.7,G+1.05,.45,.45,.5);}
  // Ground floor: boards, windows, recessed door, white sign.
  const lw=1.3,win=(kw-2*lw-2.2)/2; // board, window, door (2.2 m), window, board
  const tBoardL=k0+lw/2,tWinL=k0+lw+win/2,tDoor=km,tWinR=k1-lw-win/2,tBoardR=k1-lw/2;
  for(const [t,label] of [[tBoardL,'IZAKAYA'],[tBoardR,'SAKE BAR']]){
    onWall(B,M.agedWood,front,t,lw-.1,.2,3.4,.26,.1);
    for(let y=.45;y<3.5;y+=.28)onWall(B,M.woodSeam,front,t,lw-.1,y,.02,.32,.02);
    // the name runs down the board, one letter under the other
    [...label.replace(' ','')].forEach((ch,i,all)=>text(ch,t,3.3-i*(2.05/(all.length-1)),.24,M.black,.34,.18));
  }
  for(const t of [tWinL,tWinR]){
    onWall(B,M.black,front,t,win+.12,.25,3.1,.2,.1);onWall(B,M.darkGlass,front,t,win-.1,.4,2.8,.24,.04);
    for(const [dx,y] of [[-win*.2,1.9],[win*.2,1.3]]){const q=P(t+dx,.27);
      B.add(M.orange,new THREE.CircleGeometry(.24,24),new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1]))));}
  }
  // The recessed entry: side returns, a glass door at the back, a dark soffit.
  const rec=KUSHI.recess;
  for(const s of [-1,1])at(B,M.darkBrick,P(tDoor+s*1.1,.14-rec/2),front,1.6,[.12,3.2,rec]);
  at(B,M.black,P(tDoor,.14-rec/2),front,3.25,[2.3,.12,rec]);
  at(B,M.warm,P(tDoor,-rec+.2),front,1.25,[1,2.3,.05]);at(B,M.black,P(tDoor,-rec+.21),front,1.25,[1.1,2.4,.03]);
  at(B,M.warm,P(tDoor,-rec+.24),front,1.25,[.9,2.2,.02]);at(B,M.lit,P(tDoor+.75,-rec+.2),front,1.25,[.5,2.3,.04]); // side light
  // The square white sign over the door: a black ring and KUSHI.
  onWall(B,M.white,front,tDoor,1.5,3.35,1.5,.3,.08);
  {const q=P(tDoor,.35);B.add(M.black,new THREE.RingGeometry(.3,.4,32),new THREE.Matrix4().makeTranslation(q[0],4.35,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(n[0],n[1]))));}
  text('KUSHI',tDoor,3.55,.26,M.black,.35,.17);
  // West neighbour: a light-grey modern front, a black door with its number (257) and a large window.
  const [w0,w1]=K.west,wm=(w0+w1)/2;
  if(w1-w0>1){onWall(B,M.lightPanel,front,wm,w1-w0,0,H+KUSHI.parapet,.12,.18);
    for(let x=w0+.9;x<w1-.4;x+=1.5)onWall(B,M.panelJoint,front,x,.03,0,H,.22,.02);
    onWall(B,M.black,front,w0+1,1.1,0,2.4,.22,.06);text('257',w0+1,2.55,.22,M.black,.24,.16);
    onWall(B,M.black,front,(w0+1.8+w1-.3)/2,w1-w0-2.1+.12,.35,2.75,.2,.06);onWall(B,M.darkGlass,front,(w0+1.8+w1-.3)/2,w1-w0-2.1,.45,2.55,.24,.04);
    onWall(B,M.darkGlass,front,wm,w1-w0-1.2,G+1,1.8,.24,.04);}
  // Sidewalk: the cycle lane along the kerb (painted green, draped on the ground), planters, a bare street tree,
  // a lamp post with two hanging flower baskets and a flower-shaped bicycle rack.
  const lane=[];for(let t=-6;t<L+6;t+=1)for(const [a,b] of [[5.9,7.5]]){
    const q=[P(t,a),P(t+1,a),P(t+1,b),P(t,b)].map(([x,z])=>[x,ground(x,z)+.06,z]);lane.push(q.reverse());}
  B.add(M.bikeLane,faces(lane));
  for(const t of [tWinL-win*.25,tWinL+win*.25,tWinR-win*.25,tWinR+win*.25]){const q=P(t,.95),g=ground(...q);
    at(B,M.concrete,q,front,g+.33,[.9,.66,.6]);B.add(M.plant,new THREE.IcosahedronGeometry(.42,1),new THREE.Matrix4().makeTranslation(q[0],g+.95,q[1]).multiply(new THREE.Matrix4().makeScale(1.15,.8,.8)));}
  {const q=P(km-3.4,4.7),g=ground(...q); // bare street tree
    B.add(M.bark,new THREE.CylinderGeometry(.11,.17,3.4,7),new THREE.Matrix4().makeTranslation(q[0],g+1.7,q[1]));
    for(let i=0;i<7;i++){const a=i*2.4,tilt=.55+.12*(i%3),len=1.6+.25*(i%2),dir=new THREE.Vector3(Math.cos(a)*Math.sin(tilt),Math.cos(tilt),Math.sin(a)*Math.sin(tilt));
      const m=new THREE.Matrix4().makeTranslation(q[0]+dir.x*len/2,g+3.1+dir.y*len/2,q[1]+dir.z*len/2).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir)));
      B.add(M.bark,new THREE.CylinderGeometry(.03,.06,len,5),m);}
    at(B,M.soil,q,front,g+.02,[1.4,.04,1.4]);}
  {const q=P(k1+1.2,4.9),g=ground(...q); // lamp post with hanging baskets
    B.add(M.pole,new THREE.CylinderGeometry(.07,.1,7.2,8),new THREE.Matrix4().makeTranslation(q[0],g+3.6,q[1]));
    for(const s of [-1,1]){const b=[q[0]+d[0]*s*.55,q[1]+d[1]*s*.55];
      at(B,M.pole,[q[0]+d[0]*s*.28,q[1]+d[1]*s*.28],front,g+4.2,[.56,.04,.04]);
      B.add(M.basket,new THREE.SphereGeometry(.3,10,6,0,Math.PI*2,Math.PI/2,Math.PI/2),new THREE.Matrix4().makeTranslation(b[0],g+3.75,b[1]));
      B.add(M.flowers,new THREE.IcosahedronGeometry(.36,1),new THREE.Matrix4().makeTranslation(b[0],g+3.85,b[1]).multiply(new THREE.Matrix4().makeScale(1,.55,1)));}}
  {const q=P(k0-.8,4.4),g=ground(...q); // flower-shaped bicycle rack
    B.add(M.rack,new THREE.CylinderGeometry(.04,.04,.9,8),new THREE.Matrix4().makeTranslation(q[0],g+.45,q[1]));
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;
      B.add(M.rack,new THREE.TorusGeometry(.32,.025,6,18),new THREE.Matrix4().makeTranslation(q[0]+Math.cos(a)*.32,g+.62,q[1]+Math.sin(a)*.32).multiply(new THREE.Matrix4().makeRotationY(-a)));}}
  return finish(B,l,'sake-bar-kushi',detail);
}

// North Toronto Memorial Community Centre (revisão 1, the owner's "gym"): a long, low two-storey centre set into the
// slope of Eglinton Park, its Eglinton front a glass curtain wall behind vertical timber fins under a thin projecting
// roof, a concrete base; on the roof the outdoor pool (OSM 121510308) with its deck and glass guard. ESTIMATED from
// public descriptions: proportions, fins, colours.
export function buildCommunityCentre(l,detail='near'){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),C=ccLayout(l),h=CC.height;
  plinth(B,ring);B.add(M.concrete,prism(solid(ring),0,h+.6,{top:false}));B.add(M.roof,prism(solid(ring),h+.3,h+.35));
  for(const e of edges(l.points).map(e=>local(l,e))){
    if(e.length<3)continue;
    const street=e.normal[1]>.5||e.normal[0]>.6; // Eglinton front and the east side
    if(street){onWall(B,M.glass,e,e.length/2,e.length-.5,.9,h-1.6,.04,.06);
      for(let x=.6;x<e.length-.3;x+=1.2)onWall(B,M.timber2,e,x,.18,.9,h-1.4,.35,.25);
      onWall(B,M.concrete,e,e.length/2,e.length,0,.9,.12,.24);}
    else for(let x=2;x<e.length-1;x+=4)onWall(B,M.glass,e,x,1.6,4.4,1.4,.04,.06);
    onWall(B,M.white,e,e.length/2,e.length+.6,h-.3,.35,.9,1.2); // thin projecting roof edge
  }
  if(C.pool){const pool=C.pool.map(p=>toLandmark(l,p));
    B.add(M.deck,prism(solid(pool),h+.35,h+.5));
    const c=pool.reduce((m,q)=>[m[0]+q[0]/pool.length,m[1]+q[1]/pool.length],[0,0]);
    const water=pool.map(([x,z])=>[c[0]+(x-c[0])*.72,c[1]+(z-c[1])*.72]);B.add(M.water,prism(solid(water),h+.5,h+.52));
    for(const e of edges([...C.pool,C.pool[0]]).map(e=>local(l,e)))if(e.length>1)onWall(B,M.guardGlass,e,e.length/2,e.length,h+.5,1.1,.02,.04);
  }
  const door=toLandmark(l,C.entrance);
  B.add(M.lit,BOX,new THREE.Matrix4().makeTranslation(door[0],1.5,door[1]).multiply(new THREE.Matrix4().makeScale(2.2,3,2.2)));
  return finish(B,l,'north-toronto-community-centre',detail);
}
