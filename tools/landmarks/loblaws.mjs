// Loblaws, 396 St Clair Ave W, over St Clair West Station (docs/specs/0085, revisão 2). Frame: src/landmark-frame.js
// (outline OSM 20344182, `building=retail`, `building:levels=2`, `layer=1`). SOURCES: the OSM outline, the store and
// station-entrance nodes on its front, the building passage 249217447 (the bus driveway) and the streetcar ramp's two
// retaining walls (781163035, 781163036). The owner's street-level photo from across St Clair Ave W was LOOKED AT only and
// is described here in our own words (no image is used, traced or shipped): a long, low box clad in white precast panels;
// a dark ground level of openings (the parking and bus driveways, the doors); above it a two-storey band of glass in a grid
// of white frames, broken every few bays by wide white piers; a taller, squarer bay over the store entrance carrying the
// name; a low glass canopy along the western part; concrete parapet walls with a steel rail along the sunken streetcar
// lanes in front. ESTIMATED: every height and bay width, the colours, the sign (the store's real logo is not drawn: the name
// is set in the game's block letters on a red panel). Original geometry; nothing from Google Maps or Street View.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {loblawsLayout,LOB} from '../../src/loblaws.js';
import {addDressing} from './park-dressing.mjs';

const M={
  panel:mat('white-precast',0xe4e2dc,{roughness:.8}),
  reveal:mat('panel-reveal',0xb9b7b1,{roughness:.85}),
  glass:mat('curtain-glass',0x46606b,{roughness:.08,metalness:.15}),
  dark:mat('ground-recess',0x2b2c2d,{roughness:.9}),
  void:mat('driveway-void',0x111213,{roughness:1}),
  door:mat('door-glass',0x5d7682,{roughness:.08,metalness:.15}),
  frame:mat('aluminium',0xc8cbcd,{roughness:.35,metalness:.15}),
  canopy:mat('canopy-glass',0x9fc0b8,{roughness:.1,metalness:.15,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}),
  red:mat('sign-red',0xc8202a,{roughness:.5}),
  white:mat('sign-letters',0xfbfaf6,{roughness:.4,emissive:0x404040}),
  ttc:mat('ttc-red',0xda251d,{roughness:.5}),
  roof:mat('roof',0x6f6c68,{roughness:.95}),
  lit:mat('lighting:store-glow',0xf4eedc,{roughness:.6,emissive:0x6a6658}),
  rail:mat('steel-rail',0x8c9195,{roughness:.4,metalness:.15}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;

export function buildLoblaws(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near',L=loblawsLayout(l),P=p=>toLandmark(l,p);
  const ring=solid(l.points.slice(0,-1).map(P)),front=L.front.map(e=>({...e,a:P(e.a),b:P(e.b)}));
  const datum=Math.max(...front.flatMap(e=>[e.a,e.b]).map(p=>ground(...p))),Y=y=>datum+y;
  const at=(e,t,out=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*out,e.a[1]+e.d[1]*t+e.normal[1]*out];
  const box=(m,e,t,out,y,s)=>{const q=at(e,t,out);B.add(m,BOX,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0]))).multiply(new THREE.Matrix4().makeScale(...s)));};
  const text=(str,e,t,y,h,m,out,stroke=.17)=>{const q=at(e,t,out),mm=new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1])));
    for(const {geometry,matrix} of textBoxes(str,{height:h,stroke,depth:.06}))B.add(m,geometry,mm.clone().multiply(matrix));};
  const idx=k=>L.front.indexOf(k);
  // The box in white panels down to the lowest ground, a flat roof, a coping.
  B.add(M.panel,prism(ring,Math.min(...ring.map(p=>ground(...p)))-1,Y(LOB.parapet),{top:false}));
  B.add(M.roof,prism(ring,Y(LOB.parapet)-.7,Y(LOB.parapet)-.65));
  B.add(M.reveal,prism(ring,Y(LOB.parapet),Y(LOB.parapet+.12),{top:true}));
  const store=front[idx(L.store.edge)],st=L.store.t,bay=[st-LOB.bayWidth/2,st+LOB.bayWidth/2];
  const holes=(e,i)=>[...(i===idx(L.store.edge)?[[bay[0],bay[1]]]:[])];
  for(const [i,e] of front.entries()){
    // Ground level: a dark recessed band with white piers; the glass band above in a grid of white frames.
    box(M.dark,e,e.length/2,.02,Y(LOB.ground/2),[e.length,LOB.ground,.05]);
    box(M.panel,e,e.length/2,.15,Y(LOB.ground+.25),[e.length+.1,.5,.32]);
    box(M.reveal,e,e.length/2,.32,Y(LOB.ground+.52),[e.length+.1,.05,.05]);
    const piers=Math.max(1,Math.round(e.length/8.5)),pw=e.length/piers;
    for(let k=0;k<=piers;k++){const t=k*pw;box(M.panel,e,Math.min(e.length-.45,Math.max(.45,t)),.2,Y(LOB.parapet/2),[.9,LOB.parapet,.42]);}
    for(let k=0;k<piers;k++){const t0=k*pw+.45,t1=(k+1)*pw-.45;
      if(holes(e,i).some(([a,b])=>t1>a&&t0<b))continue;
      box(M.glass,e,(t0+t1)/2,.04,Y((LOB.ground+.5+LOB.glassTop)/2),[t1-t0,LOB.glassTop-LOB.ground-.5,.05]);
      if(near){const n=Math.max(2,Math.round((t1-t0)/1.9));for(let j=1;j<n;j++)box(M.frame,e,t0+(t1-t0)*j/n,.09,Y((LOB.ground+.5+LOB.glassTop)/2),[.09,LOB.glassTop-LOB.ground-.5,.1]);
        for(const y of [LOB.ground+.5+(LOB.glassTop-LOB.ground-.5)*.45,LOB.glassTop-.05])box(M.frame,e,(t0+t1)/2,.09,Y(y),[t1-t0,.1,.1]);}
      else box(M.frame,e,(t0+t1)/2,.08,Y(LOB.ground+.5+(LOB.glassTop-LOB.ground-.5)*.45),[t1-t0,.1,.06]);}
    box(M.panel,e,e.length/2,.12,Y((LOB.glassTop+LOB.parapet)/2),[e.length,LOB.parapet-LOB.glassTop,.26]);
    if(near)box(M.reveal,e,e.length/2,.26,Y(LOB.glassTop+.35),[e.length,.04,.04]);
  }
  // The entrance bay: a squarer, taller block standing proud of the front, glass on its face, the name on a red panel,
  // the doors at street level under a lit soffit.
  {const e=store,c=(bay[0]+bay[1])/2,w=bay[1]-bay[0];
    box(M.panel,e,c,.35,Y(LOB.bay/2),[w,LOB.bay,.9]);box(M.reveal,e,c,.35,Y(LOB.bay+.06),[w+.1,.12,1]);
    box(M.glass,e,c+w*.18,.82,Y((LOB.ground+.6+LOB.bay-1)/2),[w*.55,LOB.bay-LOB.ground-1.6,.05]);
    if(near)for(let j=1;j<4;j++)box(M.frame,e,c+w*.18-w*.275+w*.55*j/4,.86,Y((LOB.ground+.6+LOB.bay-1)/2),[.1,LOB.bay-LOB.ground-1.6,.08]);
    box(M.red,e,c-w*.27,.84,Y(LOB.bay-3.4),[w*.36,4.2,.12]);
    text('LOBLAWS',e,c-w*.27,Y(LOB.bay-4.7),.62,M.white,.92);
    box(M.void,e,c,.82,Y(1.6),[w*.8,3.2,.05]);
    for(let k=0;k<4;k++)box(M.door,e,c-w*.3+k*w*.2,.86,Y(1.2),[w*.17,2.4,.04]);
    box(M.lit,e,c,1.2,Y(3.35),[w*.85,.06,.9]);
    if(near)text('CUSTOMER PARKING',e,c+w*.26,Y(3.7),.26,M.white,.86,.18);}
  // The glass canopy along the western front (from its start to the entrance bay), on slim steel posts.
  {const e=front[0],t1=idx(L.store.edge)===0?bay[0]:e.length-1,t0=1.2,w=t1-t0;
    if(w>2){box(M.canopy,e,(t0+t1)/2,LOB.canopyDepth/2,Y(LOB.canopy),[w,.05,LOB.canopyDepth]);box(M.frame,e,(t0+t1)/2,LOB.canopyDepth,Y(LOB.canopy-.05),[w,.14,.1]);
      for(let t=t0;t<=t1+.01;t+=4.5){const q=at(e,t,LOB.canopyDepth-.1),g=ground(...q);B.add(M.frame,new THREE.CylinderGeometry(.06,.06,Y(LOB.canopy)-g,8),new THREE.Matrix4().makeTranslation(q[0],(Y(LOB.canopy)+g)/2,q[1]));}
      if(near)for(let t=t0+1.5;t<t1;t+=3)box(M.door,e,t,.06,Y(1.25),[2.4,2.5,.04]);}}
  // The bus driveway through the building: a tall dark opening. The station's north entrance: glass doors, a TTC sign.
  if(L.passage){const e=front[idx(L.passage.edge)],t=L.passage.t;box(M.void,e,t,.06,Y(LOB.ground/2),[LOB.passage,LOB.ground-.2,.06]);
    box(M.panel,e,t,.3,Y(LOB.ground-.1),[LOB.passage+.6,.3,.5]);}
  {const e=front[idx(L.station.edge)],t=Math.min(e.length-2.2,Math.max(2.2,L.station.t));
    box(M.door,e,t,.06,Y(1.25),[3.2,2.5,.05]);box(M.frame,e,t,.1,Y(2.6),[3.5,.12,.1]);
    box(M.ttc,e,t,.14,Y(3.4),[1.6,.75,.08]);text('TTC',e,t,Y(3.24),.36,M.white,.2,.2);}
  // The streetcar ramp's parapets (retaining walls, 1.2 m) with a steel rail on top.
  addDressing(B,l,ground,{near,rail:M.rail});
  const root=new THREE.Group();root.name=`landmark:loblaws-st-clair:${detail}`;
  for(const mesh of B.meshes('loblaws-st-clair'))root.add(mesh);
  root.userData={landmark:'loblaws-st-clair',osmId:l.osmId,detail,spec:'0085'};
  return root;
}
