// Toronto Reference Library, 789 Yonge St (docs/specs/0208). Frame: src/landmark-frame.js (outline OSM 28156063, its building parts 10, 15 and 30 m, the
// Coffee Balzac's Roasters and TCAF Shop nodes). SOURCES: the OSM outline and parts (the three heights are the library's stepped brick terraces rising to
// the central block), the two shop nodes on the Yonge front, and the owner's Street View reference (the red-brick masses stepping up, the glass tower at the
// south end, the "Toronto Public Library" lettering). ESTIMATED: every proportion, the window rhythm, the colours and the interior; no photo is traced or shipped.
// The Yonge front gets the Forest Hill Village storefront treatment (spec 0088, PR 81) on its two shops: deep glass set back from the fascia, a recessed
// door, a sign band, an awning and the room seen through the windows.
import * as THREE from 'three';
import {Batch,mat,prism} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {REFERENCE_LIBRARY_ID,RL,referenceLibraryLayout} from '../../src/reference-library.js';

const M={
  brick:mat('library-brick',0x7c4a3c,{roughness:.93}),
  brickDark:mat('library-brick-dark',0x5e382d,{roughness:.95}),
  concrete:mat('library-concrete',0xb9b3a7,{roughness:.88}),
  roofTop:mat('library-roof',0x77726b,{roughness:.95}),
  slit:mat('library-slit',0x1f2a31,{roughness:.2,metalness:.15}),
  glass:mat('library-glass',0x8fb4c4,{roughness:.05,metalness:.15,transparent:true,opacity:.3,depthWrite:false}),
  roofGlass:mat('library-roof-glass',0x7fa6b8,{roughness:.1,metalness:.15,transparent:true,opacity:.7,depthWrite:false}),
  curtain:mat('library-curtain',0x3d5260,{roughness:.2,metalness:.15}),
  frame:mat('library-frame',0x2f3336,{roughness:.45,metalness:.15}),
  paving:mat('library-paving',0xc9c3b6,{roughness:.9}),
  stone:mat('library-stone',0xa7a193,{roughness:.9}),
  fascia:mat('library-fascia',0x203a2c,{roughness:.6}),
  awning:mat('library-awning',0x1d2f55,{roughness:.8,side:THREE.DoubleSide}),
  cream:mat('library-letters',0xf0e6c9,{roughness:.5}),
  brass:mat('library-brass',0xc6a45a,{roughness:.4}),
  lit:mat('lighting:library-glow',0xf6e8c4,{roughness:.6,emissive:0x74603a}),
  floor:mat('library-floor',0xd8cfbd,{roughness:.6}),
  ceiling:mat('library-ceiling',0xf0ece1,{roughness:.9,side:THREE.DoubleSide}),
  wood:mat('library-wood',0x8a5f3a,{roughness:.7}),
  shelf:mat('library-shelf',0x5d432d,{roughness:.8}),
  books:[0xb5412f,0x3f6fa6,0xe4b23a,0x4f8a5b,0xe9e0c8,0x7a4c8f].map((c,i)=>mat(`library-books-${i}`,c,{roughness:.8})),
  counter:mat('library-counter',0x6a4a34,{roughness:.6}),
  steel:mat('library-steel',0xb9bdc0,{roughness:.35,metalness:.15}),
  bench:mat('library-bench',0x9a6a3c,{roughness:.7}),
  soil:mat('library-soil',0x4a3a2c,{roughness:1}),
};
const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10);
const area=r=>r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2;
const solid=r=>area(r)<0?[...r].reverse():r;
const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const gable=(w,rise,len)=>{const k=w/2,p=[[-k,0,0],[k,0,0],[0,rise,0],[-k,0,-len],[k,0,-len],[0,rise,-len]],f=[[0,1,2],[3,5,4],[0,2,5,3],[1,4,5,2],[0,3,4,1]],pos=[];
  for(const face of f)for(let i=1;i<face.length-1;i++)pos.push(...p[face[0]],...p[face[i]],...p[face[i+1]]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;};

export function buildReferenceLibrary(l,detail='near',{ground=()=>0}={}){
  const B=new Batch(),near=detail==='near',P=p=>toLandmark(l,p);
  const ring=solid(open(l.points).map(P)),layout=referenceLibraryLayout({...l,points:l.points.map(P),features:(l.features??[]).map(f=>({...f,point:P(f.point)}))}),{front,entrance}=layout;
  const parts=(l.parts??[]).map(p=>({...p,ring:solid(open(p.points).map(P)),h:p.height??(p.levels?p.levels*3.3:10)})).filter(p=>p.ring.length>=3);
  const frontPts=[front.a,front.b],datum=Math.max(...frontPts.map(q=>ground(...q))),Y=y=>datum+y,low=Math.min(...ring.map(q=>ground(...q)))-1;
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;
  const finish=()=>{for(const mesh of B.meshes(l.id))root.add(mesh);root.userData={landmark:l.id,osmId:l.osmId,detail,spec:'0208'};return root;};
  const H=RL.height;
  const at=(e,t,k=0)=>[e.a[0]+e.d[0]*t+e.normal[0]*k,e.a[1]+e.d[1]*t+e.normal[1]*k];
  const yawOf=e=>-Math.atan2(e.d[1],e.d[0]);
  const box=(m,e,t,k,y,s)=>{const q=at(e,t,k);B.add(m,BOX,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(yawOf(e))).multiply(new THREE.Matrix4().makeScale(...s)));};
  const text=(str,e,t,y,h,m,k,{stroke=.2,advance=.9}={})=>{const q=at(e,t,k),mm=new THREE.Matrix4().makeTranslation(q[0],Y(y),q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1])));
    for(const {geometry,matrix} of textBoxes(str,{height:h,stroke,depth:.1,advance}))B.add(m,geometry,mm.clone().multiply(matrix));};

  // The masses: the 10 m ring of the whole outline (with the entrance recessed into the Yonge front, under the floors above), then the 15 m and 30 m parts stepping up from it.
  const R=RL.recess.depth,t0=entrance.t,half=RL.half;
  const notched=(()=>{ // the ring with a notch cut into the front edge: R m deep and `half`*2 wide around the entrance
    const out=[],n=ring.length,near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05;
    for(let i=0;i<n;i++){const a=ring[i],b=ring[(i+1)%n];out.push(a);
      const forward=near(a,front.a)&&near(b,front.b),backward=near(a,front.b)&&near(b,front.a);
      if(!forward&&!backward)continue;
      const pts=[t0-half,t0+half].map((t,k)=>[[...at(front,t,0)],[...at(front,t,-R)]]);
      // out of the notch's four corners in walking order a→b
      const seq=forward?[pts[0][0],pts[0][1],pts[1][1],pts[1][0]]:[pts[1][0],pts[1][1],pts[0][1],pts[0][0]];
      out.push(...seq);}
    return out;})();
  B.add(M.brickDark,prism(ring,low,Y(0)-.02,{top:false}));
  B.add(M.brick,prism(notched,Y(0)-.02,Y(RL.recess.height),{top:false}));
  B.add(M.brick,prism(ring,Y(RL.recess.height),Y(H.ring),{top:false,bottom:true}));
  B.add(M.roofTop,prism(ring,Y(H.ring),Y(H.ring)+.12,{top:true,bottom:true}));
  const stepped=parts.filter(p=>p.h>H.ring+.5).sort((a,b)=>a.h-b.h);
  for(const p of stepped){B.add(M.brick,prism(p.ring,Y(H.ring)-.02,Y(p.h),{top:false}));B.add(M.roofTop,prism(p.ring,Y(p.h),Y(p.h)+.14,{top:true,bottom:true}));}
  // Heights around a point: what the neighbouring masses cover decides how much of a wall shows.
  const heightAt=(q,skip)=>Math.max(inRing(q,ring)?H.ring:0,...parts.filter(p=>p!==skip&&inRing(q,p.ring)).map(p=>p.h));
  // Pavilion glass and its corner of the front never carry slits; every other exposed wall gets bands and slits.
  const sides=[{ring,top:H.ring,self:null},...stepped.map(p=>({ring:p.ring,top:p.h,self:p}))];
  const walls=[];
  for(const s of sides)for(let i=0;i<s.ring.length;i++){
    const a=s.ring[i],b=s.ring[(i+1)%s.ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<2.5)continue;
    const d=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[d[1],-d[0]],sign=area(s.ring)>0?1:-1,normal=[n[0]*sign,n[1]*sign];
    const mid=[(a[0]+b[0])/2+normal[0]*.8,(a[1]+b[1])/2+normal[1]*.8],cover=heightAt(mid,s.self);
    const from=s.self?Math.max(cover,H.ring):cover,to=s.top;
    if(to-from<2.5)continue;
    walls.push({a,b,d,length:len,normal,mid,from,to,self:s.self});
  }
  // Concrete string courses at each terrace and a cornice, then bands every 5 m on the long walls.
  for(const w of walls){
    const e={a:w.a,d:w.d,normal:w.normal};
    box(M.concrete,e,w.length/2,.06,Y(w.to)+.1,[w.length+.2,.34,.5]);
    if(w.length<6||!near)continue;
    for(let y=w.from+5;y<w.to-1;y+=5)box(M.concrete,e,w.length/2,.04,Y(y),[w.length,.22,.14]);
  }
  if(!near){
    // Far: the front's pavilion as one lit glass box and the lettering.
    box(M.curtain,front,t0,-R,Y(RL.recess.lower/2),[half*2,RL.recess.lower,.1]);
    return finish();
  }

  // ---- Slit windows: narrow dark panes in concrete surrounds, in rows, on every exposed wall (not on the pavilion's corner of the front).
  for(const w of walls){
    const e={a:w.a,d:w.d,normal:w.normal};
    const onFront=Math.abs((w.a[0]-front.a[0])*front.normal[0]+(w.a[1]-front.a[1])*front.normal[1])<1&&Math.abs(w.d[0]*front.d[0]+w.d[1]*front.d[1])>.98;
    const count=Math.max(1,Math.floor((w.length-2.4)/4.4)),gap=(w.length-2.4)/count,rows=[];
    for(let y=w.from+2.3;y<w.to-2.6;y+=Math.max(4.2,Math.min(6,(w.to-w.from)/3)))rows.push(y);
    if(!rows.length)rows.push((w.from+w.to)/2);
    for(const y of rows)for(let k=0;k<=count;k++){
      const t=1.2+k*gap;
      if(onFront&&Math.abs(t-entrance.t)<RL.half+1.4&&y<RL.recess.height+1.8)continue;
      box(M.concrete,e,t,.05,Y(y),[.9,2.6,.12]);box(M.slit,e,t,.09,Y(y),[.56,2.3,.1]);}
  }

  // ---- The Yonge front: the lettering and, under the floors above, the recessed entrance with its two shops and the library's own door between them.
  const e=front,LOW=RL.recess.lower,TOP=RL.recess.height;
  const wordT=Math.max(15,t0-half-2-12);
  text('TORONTO REFERENCE LIBRARY',e,wordT,H.ring-1.9,.95,M.cream,.14,{stroke:.2,advance:.92});
  box(M.concrete,e,wordT,.09,Y(H.ring-2.35),[25,.3,.3]);
  // The lip of the recess: a concrete beam over the opening carrying the sign boards, a stone pier at each end.
  box(M.concrete,e,t0,.12,Y(TOP-.1),[half*2+.4,.3,.5]);
  for(const s of [-1,1])box(M.stone,e,t0+s*half,.1,Y(TOP/2),[.5,TOP,.55]);
  // The ceiling of the recess, lit, and its floor.
  box(M.lit,e,t0,-R/2,Y(TOP-.22),[half*2-.6,.05,R-.4]);box(M.floor,e,t0,-R/2,Y(.04),[half*2,.05,R]);
  box(M.paving,e,t0,1.1,Y(.025),[half*2+.8,.05,2.2]);
  const SET=.15,glassK=-R+.1;
  const shop=(range,name,opts)=>{const [r0,r1]=range,c=t0+(r0+r1)/2,w=r1-r0;
    // The sign board at the lip: a dark green fascia with the name in cream letters, and a sloped dark-blue awning over the glass.
    box(M.fascia,e,c,.1,Y(LOW+.55),[w+.1,1.0,.18]);text(name,e,c,LOW+.2,.5,M.cream,.24,{stroke:.2,advance:.95});
    {const q=at(e,c,-.9);B.add(M.awning,BOX,new THREE.Matrix4().makeTranslation(q[0],Y(LOW-.15),q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1]))).multiply(new THREE.Matrix4().makeRotationX(.3)).multiply(new THREE.Matrix4().makeScale(w+.1,.05,1.8)));}
    // Deep display glass at the back of the recess, on a stone stall riser, with mullions.
    box(M.stone,e,c,glassK+.1,Y(.4),[w,.8,.3]);box(M.glass,e,c,glassK,Y((LOW+.8)/2+.1),[w,LOW-.8,.05]);
    const n=Math.max(1,Math.round(w/1.6));for(let k=0;k<=n;k++)box(M.frame,e,c-w/2+k*w/n,glassK+.04,Y((LOW+.8)/2+.1),[.07,LOW-.8,.08]);
    box(M.frame,e,c,glassK+.04,Y(LOW+.1),[w,.1,.1]);box(M.frame,e,c,glassK+.04,Y(.82),[w,.08,.1]);
    // The room seen through the glass: its floor and a row of lights.
    box(M.floor,e,c,glassK-1.9,Y(.04),[w-.3,.04,3.7]);box(M.ceiling,e,c,glassK-1.9,Y(LOW+.2),[w-.3,.04,3.7]);
    for(let t=c-w/2+1.2;t<c+w/2-.6;t+=2.1)box(M.lit,e,t,glassK-1.6,Y(LOW+.1),[.5,.05,1.6]);
    opts(c,w);};
  // TCAF Shop (north): shelves of books and a till; Balzac's (south): a coffee counter, small tables and stools, and the menu board.
  shop(RL.tcaf,'TCAF SHOP',(c,w)=>{
    box(M.counter,e,c-w/2+1.3,glassK-3.1,Y(.55),[1.6,1.1,.7]);
    for(let k=0;k<3;k++){const t=c-w/2+3.2+k*1.05;box(M.shelf,e,t,glassK-3.3,Y(1),[.8,2.0,.5]);
      for(let y=.35;y<1.9;y+=.4)box(M.books[(k*2+Math.round(y*5))%M.books.length],e,t,glassK-3.02,Y(y),[.7,.28,.05]);}});
  shop(RL.cafe,"BALZAC'S",(c,w)=>{
    box(M.counter,e,c+w/2-2,glassK-3.2,Y(.55),[3.2,1.1,.8]);box(M.steel,e,c+w/2-2,glassK-3.2,Y(1.15),[3.2,.05,.9]);box(M.steel,e,c+w/2-1.2,glassK-3.2,Y(1.5),[.5,.7,.4]);
    for(let k=0;k<2;k++){const t=c-w/2+1.4+k*1.9;box(M.wood,e,t,glassK-1.2,Y(.62),[.9,.06,.9]);box(M.steel,e,t,glassK-1.2,Y(.3),[.08,.6,.08]);
      for(const s of [-1,1]){box(M.wood,e,t+s*.7,glassK-1.2,Y(.4),[.35,.06,.35]);box(M.steel,e,t+s*.7,glassK-1.2,Y(.2),[.05,.4,.05]);}}
    box(M.frame,e,c-w/2+.6,glassK-.5,Y(1.5),[.7,1.0,.05]);box(M.cream,e,c-w/2+.6,glassK-.46,Y(1.7),[.5,.04,.02]);});
  // The library's own door between the shops: tall glass in a deep reveal, a brass handle bar, and its sign board.
  {const w=RL.doorWidth;
    box(M.glass,e,t0,glassK,Y(LOW/2+.05),[w,LOW-.1,.05]);box(M.frame,e,t0,glassK+.04,Y(LOW/2+.05),[.1,LOW-.1,.08]);box(M.frame,e,t0,glassK+.04,Y(2.3),[w,.1,.08]);box(M.frame,e,t0,glassK+.04,Y(LOW),[w,.1,.1]);
    for(const s of [-.5,.5])box(M.brass,e,t0+s*.3,glassK+.1,Y(1.1),[.04,.9,.04]);
    box(M.fascia,e,t0,.1,Y(LOW+.55),[w+.3,1.0,.18]);text('LIBRARY',e,t0,LOW+.3,.46,M.cream,.24,{stroke:.2,advance:.95});}

  // ---- The glass atrium roof over the tallest block: a glazed ridge on a short brick parapet.
  const tall=parts.filter(p=>p.h>=H.tall-.5),cx=tall.reduce((s,p)=>s+p.ring.reduce((u,q)=>u+q[0],0)/p.ring.length,0)/Math.max(1,tall.length),cz=tall.reduce((s,p)=>s+p.ring.reduce((u,q)=>u+q[1],0)/p.ring.length,0)/Math.max(1,tall.length);
  {const q=[cx,cz],yaw=yawOf(front);
    for(const p of tall)B.add(M.brickDark,prism(p.ring,Y(p.h)+.1,Y(p.h)+1.1,{top:true}));
    const m=new THREE.Matrix4().makeTranslation(q[0],Y(H.tall)+1.1,q[1]).multiply(new THREE.Matrix4().makeRotationY(yaw+Math.PI/2));
    B.add(M.roofGlass,gable(26,5.2,44),m.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,22)));
    B.add(M.frame,BOX,m.clone().multiply(new THREE.Matrix4().makeTranslation(0,5.25,0)).multiply(new THREE.Matrix4().makeScale(.3,.3,44.4)));}
  return finish();
}
