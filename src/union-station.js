import * as THREE from 'three';
import {Batch,place,canvas,canvasTexture} from './toronto-batch.js';
import {addPlinth,groundGrade,groundY} from './toronto-ground.js';
import {normalizeRing,centroid} from './building-shape.js';

// Union Station's exterior (docs/specs/0019, decision 7). The form is OSM's: the station outline
// (way 14744491) and its mapped building:part pieces — the Front St colonnade (column parts, 12 m),
// the Great Hall and the east and west wings with their heights, and the canopies. Over that:
// pale limestone walls with tall recessed window bays, string courses and a deep cornice, round
// columns with plinths and capitals, the head house behind them (spec 0113), and the name on the frieze above the colonnade. Window
// rhythm, mouldings and tones are illustrative of the Beaux-Arts facade, not a survey; the 2026
// state of the ongoing revitalization (hoarding, temporary entrances) is not shown. No interior.

const LIME=new THREE.Color(0xd8cfbc),LIME_DARK=new THREE.Color(0xbfb59f),SHADOW=new THREE.Color(0x3b4247),ROOF=new THREE.Color(0x5d5a55),COPPER=new THREE.Color(0x6f8f83);
const unit=new THREE.BoxGeometry(1,1,1);

function nameTexture(text){
  const [element,ctx]=canvas(1024,128);
  ctx.clearRect(0,0,1024,128); // only the letters: they sit on the frieze's own stone
  ctx.fillStyle='#4a4136';ctx.font='600 78px Georgia, "Times New Roman", serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text.split('').join(String.fromCharCode(8202)),512,70,990);
  return canvasTexture(element,{repeat:false});
}

// Spec 0113: the station behind its colonnade. OSM gives the outline and the pieces that stand on top of it (from 12, 14 and 17 m
// up), not the building that carries them, so they floated over open ground. The head house is the outline's band along
// Front St, as tall as the lowest piece on its roof; the rest is the lower train shed.
export const HEAD_HOUSE_DEPTH=24,LOGGIA_DEPTH=6;
// The part of a ring with `depth(p)` on one side of a limit (one straight cut; the winding is kept).
export function cutRing(ring,depth,limit,front){
  const out=[],keep=p=>front?depth(p)<=limit:depth(p)>=limit;
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length];if(keep(a))out.push(a);
    if(keep(a)!==keep(b)){const t=(limit-depth(a))/(depth(b)-depth(a));out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  });
  return out.length>2?out:null;
}
// Colonnade frame: s along the columns, depth behind them (negative toward Front St).
export function colonnadeFrame(centres,towards){
  let best=null;for(const a of centres)for(const b of centres){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!best||d>best.d)best={a,b,d};}
  const u=[(best.b[0]-best.a[0])/best.d,(best.b[1]-best.a[1])/best.d],mid=[(best.a[0]+best.b[0])/2,(best.a[1]+best.b[1])/2];
  let n=[u[1],-u[0]];if((towards[0]-mid[0])*n[0]+(towards[1]-mid[1])*n[1]<0)n=[-n[0],-n[1]];
  return {u,n,mid,length:best.d,along:p=>(p[0]-mid[0])*u[0]+(p[1]-mid[1])*u[1],depth:p=>-((p[0]-mid[0])*n[0]+(p[1]-mid[1])*n[1]),
    at:(s,d)=>[mid[0]+u[0]*s-n[0]*d,mid[1]+u[1]*s-n[1]*d]};
}
// The head house: the front band of the outline, with the wall behind the columns set back to leave the loggia open.
export function headHouse(ring,frame){
  const front=cutRing(ring,frame.depth,HEAD_HOUSE_DEPTH,true);if(!front)return null;
  const open=p=>frame.depth(p)>-3&&frame.depth(p)<LOGGIA_DEPTH&&Math.abs(frame.along(p))<frame.length/2+8;
  const start=front.findIndex((p,i)=>open(p)&&!open(front[(i+front.length-1)%front.length]));if(start<0)return front;
  const turned=[...front.slice(start),...front.slice(0,start)];let count=0;while(count<turned.length&&open(turned[count]))count++;
  const back=p=>frame.at(frame.along(p),LOGGIA_DEPTH);
  return [back(turned[0]),back(turned[count-1]),...turned.slice(count)];
}

export function buildUnionStation(world,feature,quality='high'){
  const root=new THREE.Group();root.name='toronto:union-station';
  const stone=new Batch(),dark=new Batch(),owned=[];
  const ring=normalizeRing(feature.points);
  const parts=(world.city?.buildingParts??[]).filter(p=>{const r=normalizeRing(p.points);if(!r)return false;const c=centroid(r);
    let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>c[1])!==(bz>c[1])&&c[0]<(bx-ax)*(c[1]-az)/(bz-az)+ax)hit=!hit;}return hit;});
  const columns=parts.filter(p=>p.part==='column'),halls=parts.filter(p=>p.part!=='column'&&p.part!=='roof'),canopies=parts.filter(p=>p.part==='roof');
  // One level for the whole landmark: the ground at the colonnade (the Front St sidewalk).
  const anchor=columns.length?centroid(columns.map(c=>centroid(normalizeRing(c.points)))):centroid(ring);
  const base=groundY(...anchor),grade=groundGrade(ring);
  Batch.lift=base;
  if(base-grade.low>.05)addPlinth((...q)=>stone.quad(...q),ring,base-grade.low+.3,LIME_DARK);
  const outward=(r,a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[1]-a[1])/l,-(b[0]-a[0])/l,l];};
  const slab=(r,y,color)=>{
    const tri=THREE.ShapeUtils.triangulateShape(r.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    for(const [i,j,k] of tri)stone.tri([r[i][0],y,r[i][1]],[r[j][0],y,r[j][1]],[r[k][0],y,r[k][1]],color,[0,1,0]);
  };
  const ledge=(a,b,n,y,out,thick,color)=>{
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.3)return;
    stone.add(unit,place((a[0]+b[0])/2+n[0]*out/2,y,(a[1]+b[1])/2+n[1]*out/2,-Math.atan2(b[1]-a[1],b[0]-a[0]),[l+out,thick,out]),color);
  };
  // A limestone mass from y0 to y1 with window bays every ~4.2 m, a string course and a cornice.
  const mass=(r,y0,y1,{windows=true,skip=()=>false}={})=>{
    for(let i=0;i<r.length;i++){
      const a=r[i],b=r[(i+1)%r.length],[nx,nz,l]=outward(r,a,b);if(l<.05||skip(a,b))continue;
      stone.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],LIME,[nx,0,nz]);
      if(y1-y0>6){ledge(a,b,[nx,nz],y0+1.1,.25,.35,LIME_DARK);ledge(a,b,[nx,nz],y1-.6,.9,.7,LIME_DARK);ledge(a,b,[nx,nz],y1-1.6,.35,.25,LIME_DARK);}
      if(!windows||l<5||y1-y0<6||quality==='low')continue;
      const bays=Math.max(1,Math.floor(l/4.2)),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],w=Math.min(2,l/bays*.5);
      // Two storeys of openings on a tall wall, one on the attics.
      const rows=y1-y0>13?[[y0+1.8,y0+7.4],[y0+9.2,y1-2.6]]:[[y0+2.2,y1-2.4]];
      for(const [bottom,top] of rows)for(let k=0;k<bays;k++){
        const t=(k+.5)*l/bays,x=a[0]+u[0]*t+nx*.03,z=a[1]+u[1]*t+nz*.03;
        dark.add(unit,place(x,(top+bottom)/2,z,-Math.atan2(u[1],u[0]),[w,top-bottom,.06]),SHADOW);
        stone.add(unit,place(x+nx*.06,top+.2,z+nz*.06,-Math.atan2(u[1],u[0]),[w+.5,.4,.16]),LIME_DARK);
      }
    }
    slab(r,y1+.02,ROOF);
  };
  // The station outline (train shed and concourses) at its Massing height, then the mapped halls.
  const shed=Number(feature.massingHeight)>0?Number(feature.massingHeight):9;
  const centres=columns.map(c=>centroid(normalizeRing(c.points)??c.points));
  // Front St is on the side of the columns away from the building. (The nearest road of this sector may lie behind it.)
  let frame=null;
  if(centres.length>1){const mid=centroid(centres),inner=centroid(ring);frame=colonnadeFrame(centres,[2*mid[0]-inner[0],2*mid[1]-inner[1]]);}
  const hallRings=halls.map(part=>({part,ring:normalizeRing(part.points)})).filter(h=>h.ring);
  // The roof the attics stand on: the lowest mapped bottom above the shed that is not one of the pieces over the colonnade.
  const carried=hallRings.filter(({part,ring:r})=>(part.minHeight??0)>shed&&(!frame||r.some(p=>frame.depth(p)>HEAD_HOUSE_DEPTH/2)&&(part.minHeight??0)>=(columns[0]?.height??12)+4));
  const roof=carried.length?Math.min(...carried.map(h=>h.part.minHeight)):null;
  const head=frame&&roof?headHouse(ring,frame):null;
  if(head){
    mass(head,0,roof);
    const back=cutRing(ring,frame.depth,HEAD_HOUSE_DEPTH,false);if(back)mass(back,0,shed);
    // The Great Hall runs deeper than the head house: its walls come down to the shed's roof.
    for(const {part,ring:r} of carried)if(part.minHeight===roof){const deep=cutRing(r,frame.depth,HEAD_HOUSE_DEPTH,false);if(deep)mass(deep,shed,roof);}
    // The loggia's ceiling, from the columns to the wall behind them.
    const y=(columns[0].height??12)-.02,half=frame.length/2+3,q=[[-half,-1.5],[half,-1.5],[half,LOGGIA_DEPTH],[-half,LOGGIA_DEPTH]].map(([along,depth])=>frame.at(along,depth));
    const cross=(q[1][1]-q[0][1])*(q[2][0]-q[0][0])-(q[1][0]-q[0][0])*(q[2][1]-q[0][1]);
    stone.quad(...(cross<0?q:[...q].reverse()).map(([x,z])=>[x,y,z]),LIME_DARK,[0,-1,0]);
  }else mass(ring,0,shed,{windows:false});
  for(const {part,ring:r} of hallRings)mass(r,part.minHeight??0,part.height??(part.levels?part.levels*4.5:12));
  for(const part of canopies){
    const r=normalizeRing(part.points);if(!r)continue;
    const y=part.minHeight??4.2;slab(r,y+.35,COPPER);slab(r,y,ROOF);
  }
  // Columns: round shafts on square plinths, with a capital and abacus.
  const shaft=new THREE.CylinderGeometry(1,1,1,quality==='low'?8:16);owned.push(shaft);
  const columnTops=[];
  for(const column of columns){
    const r=normalizeRing(column.points);if(!r)continue;
    const c=centroid(r),radius=Math.max(.45,Math.sqrt(Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1];},0))/2/Math.PI));
    const h=column.height??12;columnTops.push({c,h});
    stone.add(unit,place(c[0],.5,c[1],0,[radius*2.5,1,radius*2.5]),LIME_DARK);
    stone.add(shaft,place(c[0],1+(h-2)/2,c[1],0,[radius*.92,h-2,radius*.92]),LIME);
    stone.add(unit,place(c[0],h-.75,c[1],0,[radius*2.2,.5,radius*2.2]),LIME_DARK);
    stone.add(unit,place(c[0],h-.25,c[1],0,[radius*2.6,.5,radius*2.6]),LIME);
  }
  // Entablature over the colonnade and the name on its frieze, facing Front St.
  let signs=null;
  if(columnTops.length>=2){
    const {u,n,mid,length}=frame;
    const h=Math.max(...columnTops.map(t=>t.h));
    stone.add(unit,place(mid[0],h+1.1,mid[1],-Math.atan2(u[1],u[0]),[length+4,2.2,3.2]),LIME);
    stone.add(unit,place(mid[0]+n[0]*.2,h+2.45,mid[1]+n[1]*.2,-Math.atan2(u[1],u[0]),[length+5,.5,3.8]),LIME_DARK);
    if(typeof document!=='undefined'){
      // Clear of the mapped pieces over the colonnade, which stand further out than the frieze and used to hide the name.
      const out=Math.max(1.6,...hallRings.filter(({part})=>(part.minHeight??0)<h+1.9&&(part.height??0)>h+.3&&(part.minHeight??0)>=h).flatMap(({ring:r})=>r.filter(p=>Math.abs(frame.along(p))<length/2+2).map(p=>-frame.depth(p))))+.12;
      const texture=nameTexture('UNION STATION'),material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),geometry=new THREE.PlaneGeometry(Math.min(28,length*.6),1.6);
      const sign=new THREE.Mesh(geometry,material);sign.position.set(mid[0]+n[0]*out,base+h+1.1,mid[1]+n[1]*out);sign.rotation.y=Math.atan2(n[0],n[1]);
      sign.name='toronto:union-station-name';root.add(sign);owned.push(texture,material,geometry);signs=sign;
    }
  }
  Batch.lift=0;
  const mesh=(batch,material,name)=>{
    if(batch.empty){material.dispose();return;}
    const geometry=batch.geometry(),m=new THREE.Mesh(geometry,material);m.name=name;m.receiveShadow=true;m.castShadow=quality==='high';root.add(m);owned.push(geometry,material);
  };
  const triangles=stone.triangles+dark.triangles;
  mesh(stone,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}),'toronto:union-station-stone');
  mesh(dark,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.2}),'toronto:union-station-windows');
  root.userData={system:'toronto-union-station',representation:'OSM outline and building parts (colonnade, halls, canopies); limestone detailing illustrative'};
  const top=Math.max(shed,...halls.map(p=>p.height??12));
  return {root,triangles,named:Boolean(signs),parts:{columns:columns.length,halls:halls.length,canopies:canopies.length},
    cameraObstacles:[{kind:'building',id:feature.osmId,points:ring,minHeight:grade.low-.3,height:base+top}],
    dispose(){root.removeFromParent();for(const item of owned)item.dispose();}};
}
