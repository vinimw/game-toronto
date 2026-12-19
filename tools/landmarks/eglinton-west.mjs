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
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {edges,ecLayout,libraryLayout,kushiLayout,EC,LIBRARY,KUSHI} from '../../src/eglinton-west.js';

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
  noren:mat('noren',0x26324a,{roughness:1,side:THREE.DoubleSide}),
  lantern:mat('lantern',0xb5342a,{roughness:.6,emissive:0x5a120c}),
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

// Sake Bar Kushi: the one-storey retail row of 253–263 Eglinton Ave W (stucco, a parapet, three glazed storefronts
// with sign bands); the Kushi unit in dark timber with lit glazing, a fabric curtain over the door, two red
// lanterns and a name board.
export function buildSakeBarKushi(l,detail='near'){
  const B=new Batch(),ring=l.points.slice(0,-1).map(p=>toLandmark(l,p)),K=kushiLayout(l),h=KUSHI.height;
  plinth(B,ring);B.add(M.stucco,prism(solid(ring),0,h+KUSHI.parapet,{top:false}));B.add(M.roof,prism(solid(ring),h,h+.05));
  for(const e of edges(l.points).map(e=>local(l,e)))if(e.length>1)onWall(B,M.band,e,e.length/2,e.length,h+KUSHI.parapet-.25,.25,.08,.2);
  const front=local(l,K.front),w=K.unitWidth;
  for(let i=0;i<K.units;i++){
    const t=(i+.5)*w,mine=i===K.index;
    onWall(B,mine?M.warm:M.glass,front,t,w-1.2,.45,2.9,.04,.06);
    onWall(B,mine?M.timber:M.frame,front,t,w-.4,3.35,.25,.12,.2);
    for(const s of [-1,1])onWall(B,mine?M.timber:M.frame,front,t+s*(w/2-.35),mine?.7:.2,0,3.6,mine?.18:.1,mine?.3:.16);
    onWall(B,mine?M.board:M.sign,front,t,w-.8,3.7,.85,.16,.14); // sign band
  }
  // Kushi: door, curtain, lanterns and the name board's letters.
  const t=(K.index+.5)*w,p=k=>[front.a[0]+front.d[0]*(t+k)+front.normal[0]*.25,front.a[1]+front.d[1]*(t+k)+front.normal[1]*.25];
  at(B,M.timber,p(1.3),front,1.15,[1.1,2.3,.08]);
  for(let i=0;i<4;i++)at(B,M.noren,[p(.85+i*.31)[0]+front.normal[0]*.1,p(.85+i*.31)[1]+front.normal[1]*.1],front,2.15,[.29,.8,.02]);
  for(const s of [-1,1]){const q=p(s*(w/2-.35));
    B.add(M.lantern,new THREE.CylinderGeometry(.22,.22,.6,10),new THREE.Matrix4().makeTranslation(q[0]+front.normal[0]*.45,2.75,q[1]+front.normal[1]*.45));}
  const place=new THREE.Matrix4().makeTranslation(p(0)[0]+front.normal[0]*.04,3.88,p(0)[1]+front.normal[1]*.04)
    .multiply(new THREE.Matrix4().makeRotationY(Math.atan2(front.normal[0],front.normal[1])));
  for(const {geometry,matrix} of textBoxes('KUSHI',{height:.48,stroke:.16,depth:.06}))B.add(M.letters,geometry,place.clone().multiply(matrix));
  return finish(B,l,'sake-bar-kushi',detail);
}
