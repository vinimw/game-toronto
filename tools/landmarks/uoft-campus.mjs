// The University of Toronto's St. George campus: the historic buildings (docs/specs/0145). Frame: src/landmark-frame.js.
// SOURCES: the OSM outlines, courtyards (inner ways of the multipolygon relations) and building:part ways of the landmark records (heights, minimum
// heights, roof shapes and heights; `tunnel=building_passage` footways for the passages). Reference descriptions LOOKED AT only, put in our own words
// (docs/art/uoft-campus.md): University College is Romanesque, about a third dressed stone and the rest pale yellow brick, with a tall central tower
// and a round tower at its south-west corner; Hart House and Soldiers' Tower, Trinity, Knox and Wycliffe are Collegiate Gothic in grey-buff stone with
// slate roofs; Convocation Hall is a round hall in buff brick under a green copper dome, ringed by stone columns; Robarts Library is raw concrete with
// two tall towers. ESTIMATED: the storey height and window sizes, every colour, merlon and buttress rhythm, the passage widths. Original geometry;
// nothing from Google Maps or Street View, and no photograph is shipped.
import * as THREE from 'three';
import {Batch,mat,faces,prism,lathe} from './lib.mjs';
import {textBoxes} from './letters.mjs';
import {toLandmark} from '../../src/landmark-frame.js';
import {PASSAGES,passageRing,subtractRect,clipToRect,campusSolids,open,area,inRing} from '../../src/uoft-campus.js';

const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,12);
const mtx=(x,y,z,yaw=0,s=[1,1,1])=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeScale(...s));
const yawOf=d=>-Math.atan2(d[1],d[0]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// Style of each building: wall and trim colours, roof, storey height, window kind and rhythm. ESTIMATED from the descriptions above.
const STYLES={
  'university-college':{wall:0xcdbb86,stone:0xb4a27f,trim:0xdccfae,roof:0x4c5457,storey:4.4,sill:1.0,win:'round',bay:3.8,w:1.25,h:2.5,levels:3,band:true},
  'hart-house':{wall:0xa49c8b,stone:0xa49c8b,trim:0xcbc3af,roof:0x3d484e,storey:4.6,sill:1.1,win:'gothic',bay:3.6,w:1.3,h:2.7,levels:3,crenel:true,buttress:6,rise:3.4},
  'soldiers-tower':{wall:0xd2b48c,stone:0xd2b48c,trim:0xe4d4b2,roof:0x6d8574,storey:6,sill:1.4,win:'gothic',bay:4,w:.9,h:3.4,levels:5,crenel:true},
  'trinity-college':{wall:0xb5ac96,stone:0xb5ac96,trim:0xd3cbb6,roof:0x3f4a50,storey:4.4,sill:1.1,win:'gothic',bay:3.4,w:1.2,h:2.6,levels:3,crenel:true,buttress:5.5,rise:3.6},
  'knox-college':{wall:0xb7ab90,stone:0xb7ab90,trim:0xd6ceb6,roof:0x3f4a50,storey:4.4,sill:1.1,win:'gothic',bay:3.5,w:1.2,h:2.6,levels:3,crenel:true,buttress:6,fill:8},
  'convocation-hall':{wall:0xdcc29a,stone:0xcdb48c,trim:0xe9dfca,roof:0x58605f,storey:5,sill:1.3,win:'round',bay:4,w:1.3,h:2.8,levels:2,dome:0x4f9c8d,fill:9},
  'simcoe-hall':{wall:0xd5b98e,stone:0xbba98a,trim:0xe3d8c0,roof:0x4a5154,storey:4.4,sill:1,win:'gothic',bay:3.6,w:1.2,h:2.5,levels:3,fill:8},
  'robarts-library':{wall:0xa5a49c,stone:0x8f8e87,trim:0xb8b7ae,roof:0x6c6c68,storey:4.2,sill:.8,win:'slit',bay:2.4,w:.5,h:2.6,levels:14},
  'massey-college':{wall:0x9d7e66,stone:0xb8a98c,trim:0xc4b698,roof:0x5b5d5c,storey:4,sill:1.1,win:'modern',bay:3,w:1.4,h:2,levels:3,flat:true},
  'wycliffe-college':{wall:0xaa9e88,stone:0xaa9e88,trim:0xcdc4ae,roof:0x3f4a50,storey:4.3,sill:1.1,win:'gothic',bay:3.4,w:1.2,h:2.5,levels:3,crenel:true,rise:3.6},
  'sanford-fleming':{wall:0xb7a88c,stone:0xb7a88c,trim:0xd8cdb1,roof:0x4b5356,storey:4.5,sill:1.1,win:'round',bay:3.6,w:1.3,h:2.6,levels:4,crenel:true},
};
function palette(id,S){
  return {wall:mat(id+'-wall',S.wall,{roughness:.95}),stone:mat(id+'-stone',S.stone,{roughness:.95}),trim:mat(id+'-trim',S.trim,{roughness:.85}),
    roof:mat(id+'-roof',S.roof,{roughness:.8,side:THREE.DoubleSide}),glass:mat('campus-glass',0x2d3b42,{roughness:.15,metalness:.15}),
    dark:mat('campus-dark',0x2a2623,{roughness:.9}),door:mat('campus-door',0x4a2f22,{roughness:.7}),
    copper:mat('campus-copper',S.dome??0x5f8f7d,{roughness:.55}),lit:mat('lighting:campus-windows',0xf3d9a0,{roughness:.6,emissive:0x8a6a30}),
    paving:mat('campus-pavers',0xa9a496,{roughness:1}),sign:mat('campus-sign',0xe6e0cf,{roughness:.8})};
}
function edgesOf(ring,hole=false){
  const s=(area(ring)>0?1:-1)*(hole?-1:1);
  return ring.map((a,i)=>{const b=ring[(i+1)%ring.length],l=dist(a,b)||1,d=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    return {a,b,d,length:l,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],normal:[d[1]*s,-d[0]*s]};});
}
// A prism over a ring with courtyards cut out (ExtrudeGeometry), from y0 to y1.
function ringPrism(ring,holes,y0,y1,{top=true,bottom=false}={}){
  if(!holes?.length)return prism(ring,y0,y1,{top,bottom});
  const v=p=>new THREE.Vector2(p[0],-p[1]),shape=new THREE.Shape(ring.map(v));
  for(const h of holes)shape.holes.push(new THREE.Path(h.map(v)));
  const g=new THREE.ExtrudeGeometry(shape,{depth:y1-y0,bevelEnabled:false});g.deleteAttribute('uv');g.rotateX(-Math.PI/2);g.translate(0,y0,0);return g;
}
// A roof over a ring from `y0` (eaves) to `y1`: a pyramid (a cone on a round tower) or a hip roof along the long axis.
function hipRoof(ring,y0,y1,shape){
  if(area(ring)<0)ring=ring.slice().reverse();
  const c=ring.reduce((a,q)=>[a[0]+q[0]/ring.length,a[1]+q[1]/ring.length],[0,0]);
  if(shape==='pyramidal'||ring.length>=10)return faces(ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return [[a[0],y0,a[1]],[c[0],y1,c[1]],[b[0],y0,b[1]]];}));
  const longest=edgesOf(ring).reduce((m,e)=>e.length>m.length?e:m),d=longest.d;
  const along=ring.map(q=>(q[0]-c[0])*d[0]+(q[1]-c[1])*d[1]),across=ring.map(q=>Math.abs((q[0]-c[0])*-d[1]+(q[1]-c[1])*d[0]));
  const half=Math.max(...across),lo=Math.min(...along)+half,hi=Math.max(...along)-half;
  const ridge=t=>{const k=lo<hi?Math.max(lo,Math.min(hi,t)):(lo+hi)/2;return [c[0]+d[0]*k,y1,c[1]+d[1]*k];};
  return faces(ring.map((a,i)=>{const b=ring[(i+1)%ring.length],ra=ridge(along[i]),rb=ridge(along[(i+1)%ring.length]);
    return dist([ra[0],ra[2]],[rb[0],rb[2]])<.01?[[a[0],y0,a[1]],ra,[b[0],y0,b[1]]]:[[a[0],y0,a[1]],ra,rb,[b[0],y0,b[1]]];}));
}
// A ring moved `d` metres into the building (negative: out of it), each vertex along the bisector (capped, so thin corners do not spike).
function insetRing(ring,d,intoLeft){
  return ring.map((p,i)=>{const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];
    const l1=dist(a,p)||1,l2=dist(p,b)||1,d1=[(p[0]-a[0])/l1,(p[1]-a[1])/l1],d2=[(b[0]-p[0])/l2,(b[1]-p[1])/l2];
    const n1=[d1[1]*intoLeft,-d1[0]*intoLeft],n2=[d2[1]*intoLeft,-d2[0]*intoLeft],bis=[n1[0]+n2[0],n1[1]+n2[1]],bl=Math.hypot(bis[0],bis[1]);
    if(bl<.2)return [p[0]-n1[0]*d,p[1]-n1[1]*d];
    const k=Math.min(2.2,2/bl);return [p[0]-bis[0]/bl*d*k,p[1]-bis[1]/bl*d*k];});
}

function arched(shape,w,h,depth,pointed){
  // A window head: a round arch (half cylinder) or a pointed one (two arcs meeting in an apex), depth `depth`, springing at y = 0.
  const s=new THREE.Shape();s.moveTo(-w/2,0);
  if(pointed){s.quadraticCurveTo(-w/2,w*.55,0,w*.62);s.quadraticCurveTo(w/2,w*.55,w/2,0);}
  else{s.absarc(0,0,w/2,Math.PI,0,true);}
  s.lineTo(-w/2,0);
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:3});g.deleteAttribute('uv');return g;
}
const HEADS=new Map();
const head=(w,pointed,depth)=>{const k=`${w.toFixed(2)}${pointed}${depth}`;if(!HEADS.has(k))HEADS.set(k,arched(null,w,0,depth,pointed));return HEADS.get(k);};

// The building. `detail`: 'near' (windows, trim, crenellations) or 'far' (the plain massing).
export function buildCampusBuilding(l,detail='near',{ground=()=>0}={}){
  const S=STYLES[l.id],P=palette(l.id,S),B=new Batch(),near=detail==='near';
  const L=p=>toLandmark(l,p);
  const outer=open(l.points).map(L),holes=(l.holes??[]).map(h=>open(h).map(L));
  const passages=(PASSAGES[l.id]??[]).map(p=>({...p,a:L(p.a),b:L(p.b)}));
  const g=([x,z])=>ground(x,z);
  const lows=outer.map(g),datum=lows.reduce((a,b)=>a+b,0)/lows.length,low=Math.min(...lows)-1.5;
  const tags=l.tags??{},levels=Number(tags['building:levels'])||S.levels,heightTag=Number(tags.height)||null;
  const wallH=heightTag??levels*S.storey;
  // ---- parts (OSM building:part ways) ----
  const parts=(l.parts??[]).map(p=>{
    const ring=open(p.points).map(L),top=p.height??(p.levels?p.levels*S.storey:null),ar=Math.abs(area(ring));
    const dim=Math.sqrt(ar),r=Math.sqrt(ar/Math.PI);
    // The OSM height includes the roof; the rise is estimated from the footprint (OSM carries no roof height here).
    const roofH=p.roof==='dome'?Math.min(r*.8,12):['pyramidal','gabled','hipped','mansard'].includes(p.roof)?Math.max(1.6,Math.min(dim*.4,7)):0;
    const column=p.part==='yes'&&ar<9&&top>3&&top<14&&!p.roof&&p.levels==null;
    return {id:p.osmId,kind:p.part==='roof'?'roof':p.part==='steps'?'steps':column?'column':'yes',ring,top,base:p.minHeight??0,roof:p.roof,roofH,levels:p.levels,centre:ring.reduce((a,q)=>[a[0]+q[0]/ring.length,a[1]+q[1]/ring.length],[0,0])};
  }).filter(p=>p.top>0&&p.kind!=='roof'&&p.ring.length>=3);
  const blocks=parts.filter(p=>p.kind!=='column'&&p.kind!=='steps'&&p.top-p.base>.6&&Math.abs(area(p.ring))>1.5);
  blocks.sort((a,b)=>a.top-b.top);blocks.forEach((p,i)=>{p.top+=i*.003;}); // overlapping parts never share a top face
  const covered=(q,y,self)=>blocks.some(o=>o!==self&&o.base<=y+.05&&o.top>=y+.3&&inRing(q,o.ring));
  const throughPassage=q=>passages.some(p=>inRing(q,passageRing(p,.7)));
  // Mass of one ring piece with the passages cut out: walls beside and a bridge over the clear height.
  const mass=(ring,holesOf,y0,y1,material,{top=true}={})=>{
    const pieces=passages.length&&!holesOf?.length?passages.reduce((ps,p)=>ps.flatMap(q=>subtractRect(q,passageRing(p))),[ring]):[ring];
    if(passages.length&&holesOf?.length){
      for(const q of campusSolidsLocal(ring,holesOf,passages))B.add(material,prism(q,y0,y1,{top}));
    }else for(const q of pieces)B.add(material,prism(q,y0,y1,{top}));
    for(const p of passages){
      const slab=clipToRect(ring,passageRing(p));if(!slab||holesOf?.some(h=>inRing(slab[0],h)))continue;
      const clear=datum+p.clear;if(clear>=y1)continue;
      B.add(material,prism(slab,clear,y1,{top,bottom:false}));
      B.add(P.dark,prism(slab,clear-.08,clear,{top:false,bottom:true}));
    }
  };
  const covers=[];
  if(blocks.length){
    if(S.fill)mass(outer,holes,low,datum+S.fill,P.wall); // a base under the parts that float (Convocation Hall's dome drum)
    // The outline itself stands low under parts that do not fill it (the OSM outline is the building's footprint).
    const partArea=blocks.reduce((s,p)=>s+Math.abs(area(p.ring)),0);
    if(partArea<Math.abs(area(outer))*.55){mass(outer,holes,low,datum+Math.min(wallH,levels*S.storey),P.wall);covers.push({ring:outer,base:0,top:wallH,roof:null});}
    for(const p of blocks){
      const roofH=p.roof&&p.roofH?Math.min(p.roofH,(p.top-p.base)*.75):0,wall=p.top-roofH,y0=datum+(p.base>.3?p.base:0),y1=datum+wall;
      if(y1-y0<.2)continue;
      const floor=p.base>.3?y0:low;
      const stoneish=p.top>24&&near&&Math.abs(area(p.ring))>30;
      mass(p.ring,null,floor,y1,stoneish?P.stone:P.wall,{top:!roofH});
      if(p.base>.3)B.add(P.dark,prism(p.ring,y0-.02,y0,{top:false,bottom:true}));
      if(p.roof==='dome'){
        B.add(P.wall,prism(p.ring,y1,y1+.05,{top:true})); // the dome itself is drawn below
      }else if(roofH){
        B.add(P.roof,hipRoof(p.ring,y1,datum+p.top,p.roof));
      }else{
        B.add(P.roof,prism(p.ring,y1,y1+.05,{top:true}));
      }
    }
  }else{
    // No parts mapped: the outline in storeys, under a slate band with a flat top (a mansard stand-in for the real pitched roofs).
    mass(outer,holes,low,datum+wallH,P.wall,{top:false});
    const rise=S.flat?0:(S.rise??4.4),depth=S.flat?0:(S.rise?S.rise*1.7:7.5);
    // A deck at the eaves and, over each edge, a lean-to slope rising `rise` m over `depth` m: where two meet at a corner or across a narrow wing they
    // cross into a hip or a gable (the pieces interpenetrate, so no mitre is computed). ESTIMATED: the pitch, and that slate covers the whole roof.
    B.add(P.roof,ringPrism(outer,holes,datum+wallH,datum+wallH+.06,{top:true}));
    if(rise)for(const [ring,isHole] of [[outer,false],...holes.map(h=>[h,true])])for(const e of edgesOf(ring,isHole)){
      if(e.length<3)continue;
      const inn=[-e.normal[0]*depth,-e.normal[1]*depth],y=datum+wallH;
      B.add(P.roof,faces([[[e.a[0],y,e.a[1]],[e.b[0],y,e.b[1]],[e.b[0]+inn[0],y+rise,e.b[1]+inn[1]],[e.a[0]+inn[0],y+rise,e.a[1]+inn[1]]]]));
    }
    covers.push({ring:outer,base:0,top:wallH});
  }
  // Columns and steps (parts).
  for(const p of parts.filter(p=>p.kind==='column')){
    const r=Math.max(.25,Math.min(.7,Math.sqrt(Math.abs(area(p.ring))/Math.PI)));
    B.add(P.trim,new THREE.CylinderGeometry(r,r*1.08,p.top-p.base,10),mtx(p.centre[0],datum+(p.base+p.top)/2,p.centre[1]));
  }
  for(const p of parts.filter(p=>p.kind==='steps'))B.add(P.trim,prism(p.ring,datum-.3,datum+Math.min(p.top,1.2),{top:true}));
  // Convocation Hall's dome over its drum.
  if(S.dome){
    const dome=parts.find(p=>p.roof==='dome');if(dome&&!S.dome)dome.roofH=0;
    if(dome){const r=Math.sqrt(Math.abs(area(dome.ring))/Math.PI),y1=datum+dome.top-dome.roofH;
      const prof=[];for(let i=0;i<=12;i++){const a=i/12*Math.PI/2;prof.push([Math.cos(a)*r,Math.sin(a)*dome.roofH]);}
      B.add(P.copper,lathe(prof.map(([x,y])=>[x,y]),24),mtx(dome.centre[0],y1,dome.centre[1]));
      B.add(P.copper,new THREE.CylinderGeometry(.5,.5,2.6,8),mtx(dome.centre[0],y1+dome.roofH+1.2,dome.centre[1]));
    }
  }
  if(!near)return finish(B,l,detail);
  // ---- passage arches: stone frames and paving ----
  for(const p of passages){
    const d=[p.b[0]-p.a[0],p.b[1]-p.a[1]],len=Math.hypot(...d),u=[d[0]/len,d[1]/len],n=[-u[1],u[0]],y=g([(p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2]);
    B.add(P.paving,prism(passageRing(p,0,0),y+.01,y+.05,{top:true}));
    const clear=datum+p.clear;
    // Nearest points of the mass along the line, both ends: where the line enters and leaves the building footprint.
    const ends=[];let inside=false;
    for(let t=-6;t<=len+6;t+=.25){const q=[p.a[0]+u[0]*t,p.a[1]+u[1]*t],hit=blocks.length?blocks.some(b=>inRing(q,b.ring)):inRing(q,outer)&&!holes.some(h=>inRing(q,h));
      if(hit!==inside){ends.push({t,enter:hit});inside=hit;}}
    for(const e of ends){
      const q=[p.a[0]+u[0]*e.t,p.a[1]+u[1]*e.t],yaw=yawOf(n),w=p.width,sgn=e.enter?-1:1;
      // Jambs and a lintel course with a pointed or round head: a frame 0.5 m proud of the wall face.
      for(const side of [-1,1])B.add(P.trim,BOX,mtx(q[0]+n[0]*side*(w/2+.3)+u[0]*sgn*.1,clear/2-.1+y/2,q[1]+n[1]*side*(w/2+.3)+u[1]*sgn*.1,yawOf(u),[.5,clear-y+.3,.5]));
      B.add(P.trim,BOX,mtx(q[0]+u[0]*sgn*.1,clear-.1,q[1]+u[1]*sgn*.1,yawOf(u),[.5,.5,w+1.1]));
      B.add(P.dark,BOX,mtx(q[0]-u[0]*sgn*.15,clear-.4,q[1]-u[1]*sgn*.15,yawOf(u),[.1,.7,w]));
    }
  }
  // ---- windows, bands, buttresses and crenellations on every outside wall ----
  const wallSets=blocks.length?blocks.map(p=>({ring:p.ring,self:p,base:Math.max(0,p.base),top:p.top-(p.roof&&p.roofH?Math.min(p.roofH,(p.top-p.base)*.75):0)}))
    :[{ring:outer,self:null,base:0,top:wallH},...holes.map(h=>({ring:h,self:null,base:0,top:wallH,hole:true}))];
  let windows=0;const maxWindows=1500;
  for(const w of wallSets){
    const top=w.top;if(top-w.base<3)continue;
    for(const e of edgesOf(w.ring,w.hole)){
      if(e.length<(w.top>24?1.5:2.4))continue;
      const bays=Math.max(1,Math.floor(e.length/S.bay)),yaw=yawOf(e.d),floors=Math.max(1,Math.floor((top-w.base-.6)/S.storey));
      const at=(t,y,off,s,material,geom=BOX)=>B.add(material,geom,mtx(e.a[0]+e.d[0]*t+e.normal[0]*off,datum+y,e.a[1]+e.d[1]*t+e.normal[1]*off,yaw,s));
      // Plinth (a darker course at the foot) and a string course under the eaves.
      if(w.base<.5){at(e.length/2,-.2+.55,.04,[e.length,1.1,.14],P.stone);}
      at(e.length/2,top-.35,.07,[e.length,.5,.2],P.trim);
      if(S.band)for(let f=1;f<floors;f++)at(e.length/2,w.base+f*S.storey,.04,[e.length,.28,.12],P.stone);
      // Buttresses (Collegiate Gothic): piers up the wall every few metres.
      if(S.buttress&&e.length>S.buttress*1.5)for(let t=S.buttress/2;t<e.length-.8;t+=S.buttress){
        const q=[e.a[0]+e.d[0]*t+e.normal[0]*.9,e.a[1]+e.d[1]*t+e.normal[1]*.9];if(covered(q,top-1,w.self)||throughPassage(q))continue;
        at(t,(w.base+top)/2,.35,[.55,top-w.base,.7],P.trim);
        at(t,top+.5,.35,[.7,.5,.9],P.trim);
      }
      // Crenellated parapet where the roof is flat or hidden behind it (Gothic and castellated styles).
      if(S.crenel&&!(w.self?.roof&&w.self.roofH)&&(!blocks.length||!covered([e.mid[0]+e.normal[0]*.5,e.mid[1]+e.normal[1]*.5],top+.4,w.self))){
        const n=Math.max(1,Math.floor(e.length/1.6));
        for(let i=0;i<n;i++)at((i+.5)/n*e.length,top+.35,-.05,[Math.min(.85,e.length/n*.55),.75,.34],P.wall);
      }
      for(let f=0;f<floors;f++){
        const yc=w.base+f*S.storey+S.sill+S.h/2;if(yc+S.h/2>top-.3)continue;
        for(let i=0;i<bays;i++){
          const t=(i+.5)/bays*e.length,q=[e.a[0]+e.d[0]*t+e.normal[0]*.5,e.a[1]+e.d[1]*t+e.normal[1]*.5];
          if(windows>=maxWindows||throughPassage(q)||(blocks.length&&covered(q,yc,w.self)))continue;
          // Skip the very doorway of a passage's face and the walls hidden behind the other parts.
          windows++;
          const lit=(Math.floor(e.mid[0]*3+e.mid[1]*7+i*5+f*11)%9)===0;
          const gl=lit?P.lit:P.glass;
          if(S.win==='slit'){at(t,yc,.06,[S.w,S.h,.16],P.glass);continue;}
          if(S.win==='modern'){at(t,yc,.06,[S.bay-.7,S.h*.8,.12],P.glass);if(i===0)at(e.length/2,yc-S.h*.45,.05,[e.length,.18,.12],P.trim);continue;}
          at(t,yc,.05,[S.w+.4,S.h+.35,.12],P.trim);               // stone surround
          at(t,yc,.1,[S.w,S.h,.1],gl);                              // glass
          at(t,yc,.14,[.07,S.h,.06],P.trim);                        // mullion
          at(t,yc-S.h/2-.14,.12,[S.w+.7,.14,.3],P.trim);            // sill
          if(S.win==='gothic'||S.win==='round'){
            const pointed=S.win==='gothic',hy=datum+yc+S.h/2;
            // The head: an arch over the window (springing at the top of the glass), drawn as a stone ring and a glass infill.
            B.add(P.trim,head(S.w+.4,pointed,.14),mtx(e.a[0]+e.d[0]*t+e.normal[0]*.06,hy,e.a[1]+e.d[1]*t+e.normal[1]*.06,yaw+Math.PI,[1,1,1]).multiply(new THREE.Matrix4().makeTranslation(0,0,-.14)));
            if(windows<700)B.add(gl,head(S.w,pointed,.1),mtx(e.a[0]+e.d[0]*t+e.normal[0]*.12,hy,e.a[1]+e.d[1]*t+e.normal[1]*.12,yaw+Math.PI,[1,1,1]).multiply(new THREE.Matrix4().makeTranslation(0,0,-.1)));
          }
        }
      }
    }
  }
  features(l,B,P,S,{L,g,datum,outer,blocks,parts,passages,covered,mtx});
  return finish(B,l,detail);
}
// Triangulated pieces of a ring with courtyards, minus the passages (local frame): the same split as src/uoft-campus.js.
function campusSolidsLocal(ring,holes,passages){
  const v=p=>new THREE.Vector2(p[0],p[1]),all=[...ring,...holes.flat()];
  let polys=THREE.ShapeUtils.triangulateShape(ring.map(v),holes.map(h=>h.map(v))).map(t=>t.map(i=>all[i]));
  for(const p of passages)polys=polys.flatMap(q=>subtractRect(q,passageRing(p)));
  return polys.filter(q=>q.length>=3&&Math.abs(area(q))>.02);
}

// ---- the bespoke parts of each building ----
const TEXT={'university-college':['UNIVERSITY COLLEGE'],'hart-house':['HART HOUSE'],'convocation-hall':['CONVOCATION HALL'],'trinity-college':['TRINITY COLLEGE'],
  'knox-college':['KNOX COLLEGE'],'robarts-library':['ROBARTS'],'massey-college':['MASSEY COLLEGE'],'simcoe-hall':['SIMCOE HALL'],'wycliffe-college':['WYCLIFFE COLLEGE']};
function features(l,B,P,S,K){
  const {L,g,datum,outer,blocks}=K;
  // The sign: a carved stone name over the main entrance (the entrance node, else the middle of the longest outside wall facing outwards).
  const label=TEXT[l.id]?.[0];
  if(label){
    const ring=blocks.length?blocks.reduce((a,b)=>Math.abs(area(b.ring))>Math.abs(area(a.ring))?b:a).ring:outer;
    const edges=edgesOf(ring).filter(e=>e.length>8).sort((a,b)=>b.length-a.length);
    const e=l.entrances?.[0]?edgesOf(ring).reduce((best,q)=>{const p=L(l.entrances[0].point),d=Math.abs((p[0]-q.a[0])*q.d[1]-(p[1]-q.a[1])*q.d[0]);return d<best.dd?{...q,dd:d}:best;},{dd:1e9}):edges[0];
    const x=Math.min(e.length*.5,e.length-2),size=Math.min(1,e.length/(label.length*1.5)),yaw=yawOf(e.d);
    for(const item of textBoxes(label,{height:size,stroke:.14,depth:.06})){
      B.add(P.sign,item.geometry,new THREE.Matrix4().makeTranslation(e.a[0]+e.d[0]*x+e.normal[0]*.12,datum+3.2,e.a[1]+e.d[1]*x+e.normal[1]*.12).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(item.matrix));
    }
  }
  // University College: the tower's arched doorway at the head of the passage, with steps.
  if(l.id==='university-college'){
    const p=PASSAGES[l.id][0],a=L(p.a),b=L(p.b),d=[b[0]-a[0],b[1]-a[1]],len=Math.hypot(...d),u=[d[0]/len,d[1]/len];
    for(let i=0;i<4;i++)B.add(P.trim,BOX,mtx(a[0]-u[0]*(1.4+i*.5),datum-.1-i*.18,a[1]-u[1]*(1.4+i*.5),yawOf(u),[.6,.3,6.5-i*.4]));
  }
  // Soldiers' Tower: lancet windows and a belfry on the four faces of the shaft, clock faces, and a copper cap on each corner turret (ESTIMATED).
  if(l.id==='soldiers-tower'){
    const core=blocks.filter(p=>p.top>30&&p.top<36).sort((a,b)=>Math.abs(area(b.ring))-Math.abs(area(a.ring)))[0];
    if(core){const c=core.centre;
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const yaw=Math.atan2(dx,dz),px=c[0]+dx*5.15,pz=c[1]+dz*5.15,side=[Math.abs(dz),Math.abs(dx)]; // along the face
        B.add(P.trim,new THREE.CylinderGeometry(1.1,1.1,.3,16),new THREE.Matrix4().makeTranslation(px,datum+27.5,pz).multiply(new THREE.Matrix4().makeRotationZ(dx?Math.PI/2:0)).multiply(new THREE.Matrix4().makeRotationX(dz?Math.PI/2:0)));
        for(const k of [-1.6,1.6])for(const [y,h] of [[10,3.6],[16.5,3.6],[22,4.6]]){
          const x=px+side[0]*k,z=pz+side[1]*k,n=[dx,dz];
          B.add(P.trim,BOX,mtx(x+n[0]*.05,datum+y+h/2,z+n[1]*.05,yaw,[.95,h+.3,.2]));
          B.add(P.dark,BOX,mtx(x+n[0]*.12,datum+y+h/2,z+n[1]*.12,yaw,[.6,h,.12]));
          B.add(P.trim,head(.95,true,.2),mtx(x+n[0]*.05,datum+y+h,z+n[1]*.05,yaw+Math.PI,[1,1,1]).multiply(new THREE.Matrix4().makeTranslation(0,0,-.2)));}
      }}
    for(const p of blocks.filter(p=>p.top>38&&Math.abs(area(p.ring))<30)){
      B.add(P.copper,hipRoof(p.ring,datum+p.top,datum+p.top+4.5,'pyramidal'));
    }
  }
  // Hart House: the great arched doorway and its porch at the entrance node.
  if(l.id==='hart-house'&&l.entrances?.[0]){
    const p=L(l.entrances[0].point),e=edgesOf(outer).reduce((best,q)=>{const d=Math.abs((p[0]-q.a[0])*q.d[1]-(p[1]-q.a[1])*q.d[0]);return d<best.dd?{...q,dd:d}:best;},{dd:1e9}),yaw=yawOf(e.d),y=g(p);
    B.add(P.trim,BOX,mtx(p[0]+e.normal[0]*.2,y+2.6,p[1]+e.normal[1]*.2,yaw,[6.2,5.2,.5]));
    B.add(P.door,BOX,mtx(p[0]+e.normal[0]*.5,y+1.8,p[1]+e.normal[1]*.5,yaw,[3.2,3.6,.18]));
    B.add(P.trim,head(3.6,true,.4),mtx(p[0]+e.normal[0]*.45,y+3.6,p[1]+e.normal[1]*.45,yaw+Math.PI,[1,1,1]).multiply(new THREE.Matrix4().makeTranslation(0,0,-.4)));
    for(let i=0;i<3;i++)B.add(P.trim,BOX,mtx(p[0]+e.normal[0]*(1.3+i*.5),y+.1-i*.12,p[1]+e.normal[1]*(1.3+i*.5),yaw,[.6,.3,5.2]));
  }
  // Convocation Hall: the entrance portico's steps and the ring of columns draws from the OSM column parts (above).
}
function finish(B,l,detail){
  const root=new THREE.Group();root.name=`landmark:${l.id}:${detail}`;
  for(const mesh of B.meshes(l.id))root.add(mesh);
  root.userData={landmark:l.id,osmId:l.osmId,detail,spec:'0145'};return root;
}
