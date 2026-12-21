// Casa Loma, 1 Austin Terrace (docs/specs/0085). Frame: src/landmark-frame.js (outline 198471666).
// SOURCES: OSM outline 198471666 (`building:material=stone`, `building:colour=grey`, `roof:colour=#b22222`) and its
// ~100 building:part ways: height, min_height, roof:shape (pyramidal, skillion) and roof:height per part, the
// porte-cochère and loggia columns. Reference views (Wikipedia's lead photo of the garden front, casaloma.ca) were
// LOOKED AT only, described here in our own words: grey-buff rough stone walls, cream dressed-stone trim round
// tall mullioned windows, crenellated parapets on the flat roofs, red clay-tile roofs (pyramids and cones on the
// towers, the round Scottish tower with a conical cap), the square Norman tower with a corbelled, crenellated crown,
// arched openings at the base. ESTIMATED: the storey height (4.2 m), window size and spacing, merlon rhythm and the
// stone colours; walls are flat (no carved detail). Original geometry; nothing from Google Maps or Street View.
import * as THREE from 'three';
import {Batch,mat,faces,prism} from './lib.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {castleParts,entranceLayout,inRing,casaLomaCar} from '../../src/casa-loma.js';
import {addVintageCar} from './vintage-car.mjs';
import {addDressing} from './park-dressing.mjs';

const M={
  stone:mat('castle-stone',0x8f8b82,{roughness:.95}),
  dark:mat('castle-stone-dark',0x6f6b63,{roughness:.95}),
  trim:mat('dressed-stone',0xd9d0bb,{roughness:.8}),
  glass:mat('window-glass',0x27333b,{roughness:.15,metalness:.15}),
  tile:mat('roof-tile',0xa2412e,{roughness:.8}),
  lead:mat('flat-roof',0x5b5a56,{roughness:.9}),
  terrace:mat('terrace-stone',0xb9b09d,{roughness:.9}),
  door:mat('door',0x4a2f22,{roughness:.7}),
  lit:mat('lighting:window-glow',0xf3d9a0,{roughness:.6,emissive:0x8a6a30}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const mtx=(x,y,z,yaw=0,s=[1,1,1])=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s));
const yawOf=d=>-Math.atan2(d[1],d[0]);
const STOREY=4.2; // ESTIMATED
const signedArea=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
// Edges of a ring with their outward normals (rings are in the landmark frame).
function ringEdges(r){
  const s=signedArea(r)>0?1:-1;
  return r.map((a,i)=>{const b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,d=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    return {a,b,d,length:l,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],normal:[d[1]*s,-d[0]*s]};});
}
// A roof over a ring from `y0` (eaves) to `y1`: a pyramid (or a cone on a round tower) for `pyramidal`, a hip roof
// along the long axis otherwise (OSM `skillion` parts here are the steep tiled roofs over the wings).
function roof(ring,y0,y1,shape){
  const c=ring.reduce((a,q)=>[a[0]+q[0]/ring.length,a[1]+q[1]/ring.length],[0,0]);
  if(shape==='pyramidal')return faces(ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return [[a[0],y0,a[1]],[c[0],y1,c[1]],[b[0],y0,b[1]]];}));
  const longest=ringEdges(ring).reduce((m,e)=>e.length>m.length?e:m),d=longest.d;
  const along=ring.map(q=>(q[0]-c[0])*d[0]+(q[1]-c[1])*d[1]),across=ring.map(q=>Math.abs((q[0]-c[0])*-d[1]+(q[1]-c[1])*d[0]));
  const half=Math.max(...across),lo=Math.min(...along)+half,hi=Math.max(...along)-half;
  const ridge=t=>{const k=lo<hi?Math.max(lo,Math.min(hi,t)):(lo+hi)/2;return [c[0]+d[0]*k,y1,c[1]+d[1]*k];};
  return faces(ring.map((a,i)=>{const b=ring[(i+1)%ring.length],ra=ridge(along[i]),rb=ridge(along[(i+1)%ring.length]);
    return Math.hypot(ra[0]-rb[0],ra[2]-rb[2])<.01?[[a[0],y0,a[1]],ra,[b[0],y0,b[1]]]:[[a[0],y0,a[1]],ra,rb,[b[0],y0,b[1]]];}));
}

export async function buildCasaLoma(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near';
  const L=p=>toLandmark(l,p);
  const parts=castleParts(l).map(p=>({...p,ring:p.ring.map(L),centre:L(p.centre)}));
  // Datum: OSM heights are measured from the entrance level (the porte-cochère on the north forecourt). The frame's
  // y = 0 is the lowest ground under the outline (the garden side), so the castle stands on a stone base there.
  const E=entranceLayout(l),porch=L(E.porch),datum=Math.max(0,ground(porch[0],porch[1]));
  const blocks=parts.filter(p=>p.kind==='block'),cols=parts.filter(p=>p.kind==='column');
  const coveredAt=(p,y,self)=>blocks.some(o=>o!==self&&o.base<=y+.05&&o.top>=y+.3&&inRing(p,o.ring));
  // Base: the outline as a stone plinth from below the lowest ground up to the entrance level.
  B.add(M.dark,prism(open(l.points).map(L),-2,datum,{top:false}));
  for(const t of parts.filter(p=>p.kind==='terrace'))B.add(M.terrace,prism(t.ring,datum-.2,datum+t.top,{top:true}));
  for(const p of blocks){
    const roofH=p.roof&&p.roofHeight?Math.min(p.roofHeight,(p.top-p.base)*.8):0,wall=p.top-roofH;
    const y0=datum+(p.base>0?p.base:0),y1=datum+wall;
    if(y1-y0<.2)continue;
    B.add(M.stone,prism(p.ring,p.base>0?y0:datum-.2,y1,{top:!roofH,bottom:p.base>0}));
    if(roofH){B.add(M.tile,roof(p.ring,y1,datum+p.top,p.roof));continue;}
    if(!near)continue;
    // Flat roofs read as lead; exposed ones (nothing standing on them) carry a crenellated parapet: a band of
    // dressed stone and merlons every 1.5 m (ESTIMATED rhythm). Low flat parts get a plain parapet.
    B.add(M.lead,prism(p.ring,y1,y1+.05,{top:true}));
    if(coveredAt(p.centre,wall,p))continue;
    for(const e of ringEdges(p.ring)){
      if(e.length<.8)continue;
      const out=[e.mid[0]+e.normal[0]*.4,e.mid[1]+e.normal[1]*.4];
      if(coveredAt(out,wall,p))continue; // a wall against a taller part
      const yaw=yawOf(e.d),inset=[-e.normal[0]*.18,-e.normal[1]*.18];
      B.add(M.trim,BOX,mtx(e.mid[0]+inset[0],y1+.3,e.mid[1]+inset[1],yaw,[e.length+.05,.6,.4]));
      if(wall<7)continue;
      const n=Math.max(1,Math.floor(e.length/1.5));
      for(let i=0;i<n;i++){const t=(i+.5)/n*e.length;
        B.add(M.stone,BOX,mtx(e.a[0]+e.d[0]*t+inset[0],y1+.95,e.a[1]+e.d[1]*t+inset[1],yaw,[Math.min(.8,e.length/n*.55),.7,.42]));}
    }
  }
  for(const c of cols){const r=Math.max(.25,Math.min(.6,Math.sqrt(Math.abs(signedArea(c.ring))/Math.PI)));
    B.add(M.trim,new THREE.CylinderGeometry(r,r*1.1,c.top-c.base,10),mtx(c.centre[0],datum+(c.base+c.top)/2,c.centre[1]));}
  if(!near)return finish(B,l,detail);
  // Windows on every outside wall: tall mullioned windows in cream stone surrounds, one bay every 3.6 m on each
  // storey (ESTIMATED), arched openings on the entrance level. A wall touching another part gets none.
  for(const p of blocks){
    const roofH=p.roof&&p.roofHeight?Math.min(p.roofHeight,(p.top-p.base)*.8):0,wall=p.top-roofH;
    if(wall-p.base<3.5)continue;
    for(const e of ringEdges(p.ring)){
      if(e.length<2.2)continue;
      const bays=Math.max(1,Math.floor(e.length/3.6)),yaw=yawOf(e.d);
      for(let f=Math.floor(p.base/STOREY);(f+1)*STOREY<=wall-.6;f++){
        const y=f*STOREY+2.1;if(y<p.base+1.2)continue;
        const out=[e.mid[0]+e.normal[0]*.5,e.mid[1]+e.normal[1]*.5];
        if(coveredAt(out,y,p)||coveredAt(out,y-1.5,p))continue;
        for(let i=0;i<bays;i++){
          const t=(i+.5)/bays*e.length,x=e.a[0]+e.d[0]*t,z=e.a[1]+e.d[1]*t,w=Math.min(1.5,e.length/bays*.5),h=f===0?2.8:2.4;
          const at=(o,yy,s,material)=>B.add(material,BOX,mtx(x+e.normal[0]*o,datum+yy,z+e.normal[1]*o,yaw,s));
          at(.06,y,[w+.36,h+.4,.14],M.trim);                    // stone surround
          at(.1,y-.05,[w,h-.1,.1],M.glass);                      // glazing
          at(.14,y,[.12,h-.1,.06],M.trim);                       // mullion
          at(.14,y+h*.18,[w,.1,.06],M.trim);                     // transom
          if(f===0)at(.12,y+h/2+.18,[w*.7,.36,.12],M.trim);      // arch head (stepped)
        }
      }
    }
  }
  // The main door under the porte-cochère: a timber double door in a dressed-stone surround, warm light behind.
  const n=E.normal,al=E.along,door=[porch[0]-n[0]*2.6,porch[1]-n[1]*2.6],yaw=yawOf(al);
  B.add(M.trim,BOX,mtx(door[0]+n[0]*.1,datum+1.9,door[1]+n[1]*.1,yaw,[3.2,3.8,.2]));
  B.add(M.door,BOX,mtx(door[0]+n[0]*.22,datum+1.5,door[1]+n[1]*.22,yaw,[2.2,3,.1]));
  B.add(M.lit,BOX,mtx(door[0]+n[0]*.2,datum+3.4,door[1]+n[1]*.2,yaw,[2,.5,.08]));
  // Revisão 1: the garden front (OSM beds, the two fountains, the hedge and the stone walls; see park-dressing.mjs).
  addDressing(B,l,ground);
  // Revisão 2 (owner): the black vintage car parked on the forecourt drive (vintage-car.mjs, ESTIMATED).
  const car=casaLomaCar(l),cp=L(car.point);addVintageCar(B,cp,yawOf(car.along),ground(...cp));
  return finish(B,l,detail);
}
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
function finish(B,l,detail){
  const root=new THREE.Group();root.name=`landmark:casa-loma:${detail}`;
  for(const mesh of B.meshes('casa-loma'))root.add(mesh);
  root.userData={landmark:'casa-loma',osmId:l.osmId,detail,spec:'0085'};
  return root;
}
