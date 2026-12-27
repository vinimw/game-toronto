import {addTimFront,timParts,timMeshes} from './tim-hortons.js';
import {TIM_HORTONS_STORES} from './tim-hortons-stores.js';
import * as THREE from 'three';
import {nearSegment,seeded} from './geo.js';
import {normalizeRing,centroid} from './building-shape.js';
import {acquireTexture,Batch,place,maskedTexture,canvas,canvasTexture,tintedMaterial,windowGlowTexture} from './toronto-batch.js';
import {night} from './night-lighting.js'; // spec 0153
import {MALL,ECONDOS,EDISON,isYongeFrontage,yongeUnits,dressYongeWall} from './yonge-frontages.js';
import {ART_SHOPPE,ART_PODIUM,CANADA_SQUARE,ST_LOUIS,canadaSquareWall,artShoppeWall,artShoppeBalconies,manorTimber} from './midtown-facades.js';
import {addPlinth,groundGrade,groundY} from './toronto-ground.js';
import {CHINATOWN_AWNINGS,CHINATOWN_SIGNS} from './chinatown.js';
import {downtownStyle,EATON_CENTRE} from './downtown-facades.js';
import {TEAHOUSE,TEAHOUSE_PARTS,PODIUM_TOP} from './teahouse-podium.js';

// Spec 0127: along downtown Yonge St (Bloor St to Front St) every wall meets its own sidewalk: see `streetWall`.
export const STEPPED_AREA=[6150,-2060,7200,640]; // world metres: west, north, east, south
const steppedPlan=plan=>{const [x,z]=centroid(plan.ring),[w,n,e,s]=STEPPED_AREA;
  return x>=w&&x<=e&&z>=n&&z<=s&&!['house','canopy'].includes(plan.type)&&!plan.minY&&!plan.units?.size&&Number(plan.osmId)!==TEAHOUSE;};
export const STREET_LEVEL=new Set([1317779683]); // spec 0085 (revisão 2): see the grounding rule below
// The median ground along a ring's edges, sampled every 3 m.
export function perimeterMedian(ring,at=groundY){
  const ys=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/3));
    for(let j=0;j<n;j++)ys.push(at(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n));}
  if(!ys.length)return null;ys.sort((x,y)=>x-y);return ys[ys.length>>1];
}

// Spec 0176: the floor of a building on ground that falls more than 4 m under it (spec 0043: the median ground along its walls). A median that
// sits more than BURIAL_LIMIT under the highest ground buried the uphill wall to its windows (the brick hall at Exhibition Place, 1.3 m, with a
// 9.6 m fall only at the shore). Up to that depth the floor stays on the highest ground, as on every gentler slope.
export const BURIAL_LIMIT=1.5;
export function slopeBase(high,low,plan,streetLevel=false,median=perimeterMedian){
  if(high<=low+4||streetLevel)return high;
  const around=median(plan.ring)??high;
  return high-around<=BURIAL_LIMIT?high:around;
}

// Buildings of the real Toronto scene (docs/specs/0017). OSM gives the footprint,
// building:levels, building:part (tower massing) and the shops inside; the
// facade language comes from street-level reference of Bloor St W and High Park
// Ave: red-brown brick main-street blocks with a storefront, sign band and stone
// window heads; brick walk-up apartments with stacked porches; 1960s-70s
// concrete slab towers with balcony bands. Openings, colours, awnings and
// porches are illustrative inferences, not a survey of each facade.

const ROADS=new Set(['primary','secondary','tertiary','residential','unclassified']);
export const STOREY={tower:2.85,walkup:3.1,mainstreet:3.2,house:3.0,civic:4.2}; // civic: tall institutional storeys (spec 0019)
export const GROUND_SHOP=4.2;
// Spec 0098: on Eglinton Ave but not shops: 53 Division (police) and a dentist's house. They keep a plain wall at the street.
const NO_SHOPFRONT=new Set([25669997,164135181]);
const DEFAULT_LEVELS={apartments:4,house:2,roof:1};

const pointIn=([x,z],ring)=>{
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
  }
  return hit;
};
// Spec 0019: civic, institutional and religious buildings (Queen's Park, U of T, University Ave)
// read as pale stone; offices as glass towers. Both are illustrative, by OSM building type.
const CIVIC=new Set(['university','college','government','civic','public','museum','church','cathedral','school','hospital','library','train_station','transportation']);
const OFFICE=new Set(['office','commercial','hotel','retail']);
const COMMERCIAL=new Set(['retail','commercial','yes']); // spec 0119: blocks that open into shopfronts downtown (office towers keep a lobby)
const HOMES=new Set(['apartments','residential']);
const levelsOf=tags=>{const value=Number.parseFloat(tags?.['building:levels']);return value>0?value:null;};

// Spec 0043 (revisão 2026-12-10): coplanar walls flicker. OSM often maps the same volume twice
// (a building inside another building, a part inside a part or inside its outline); drawn both,
// their walls share a plane and z-fight as the camera moves. `insideShare` is the share of a ring's
// area (sampled) that lies inside another ring.
const ringArea=r=>Math.abs(r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2);
export function insideShare(inner,outer){
  const xs=inner.map(p=>p[0]),zs=inner.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  const step=Math.max(.4,Math.max(x1-x0,z1-z0)/10);let n=0,k=0;
  for(let x=x0+step/2;x<x1;x+=step)for(let z=z0+step/2;z<z1;z+=step)if(pointIn([x,z],inner)){n++;if(pointIn([x,z],outer))k++;}
  return n?k/n:0;
}
// Volumes [{ring,y0,y1}] trimmed so none is drawn inside another: a volume within a larger one
// (90 % of its area) is dropped when it is no taller, or starts at the larger one's top.
export function trimNested(volumes){
  // Spec 0096: rings whose boxes do not overlap share nothing (a cheap test before the sampled one).
  const out=volumes.map((v,i)=>({...v,area:ringArea(v.ring),order:i,box:v.ring.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity])}));
  const apart=(a,b)=>a[2]<=b[0]||b[2]<=a[0]||a[3]<=b[1]||b[3]<=a[1];
  for(const v of out){
    for(const w of out){
      if(w===v||w.skip||w.area<v.area||(w.area===v.area&&w.order>v.order)||apart(v.box,w.box))continue;
      if(w.y0>v.y0+.01||insideShare(v.ring,w.ring)<.9)continue;
      if(v.y1<=w.y1+.01){v.skip=true;break;}
      v.y0=Math.max(v.y0,w.y1);
    }
  }
  return out.filter(v=>!v.skip).map(({order,box,...v})=>v);
}

// Spec 0220: the facade setback moves an outline's street walls back but not the building:parts, so a part (16 York's
// 3-storey brick "roof" part, under its 32-storey glass outline) sticks partly out of the outline it was inside: its
// walls stand on the same plane as the tower's own and flicker through it (z-fighting). `visibleSpans` cuts the wall
// a->b (outward side of a positive-area ring) where it crosses the `cover` rings and keeps the pieces that are not
// inside one. A wall that only touches a cover ring from outside (a neighbour sharing the edge) stays, because its
// inward side is not inside the cover.
export function visibleSpans(a,b,cover){
  if(!cover?.length)return [[a,b]];
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.05)return [];
  const ts=[0,1];
  for(const ring of cover)for(let i=0;i<ring.length;i++){
    const c=ring[i],d=ring[(i+1)%ring.length],ex=d[0]-c[0],ez=d[1]-c[1],den=dx*ez-dz*ex;
    if(Math.abs(den)<1e-9)continue;
    const t=((c[0]-a[0])*ez-(c[1]-a[1])*ex)/den,u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/den;
    if(t>.001&&t<.999&&u>=0&&u<=1)ts.push(t);
  }
  ts.sort((m,n)=>m-n);
  const nx=dz/length,nz=-dx/length,out=[];
  for(let i=1;i<ts.length;i++){
    const t0=ts[i-1],t1=ts[i];if((t1-t0)*length<.05)continue;
    const mid=(t0+t1)/2,p=[a[0]+dx*mid-nx*.15,a[1]+dz*mid-nz*.15];
    if(cover.some(ring=>pointIn(p,ring)))continue;
    const pa=[a[0]+dx*t0,a[1]+dz*t0],pb=[a[0]+dx*t1,a[1]+dz*t1],last=out[out.length-1];
    if(last&&last[1][0]===pa[0]&&last[1][1]===pa[1])last[1]=pb;else out.push([pa,pb]);
  }
  return out;
}

// Parts (building:part) whose centre lies inside a building outline.
export function partsOf(feature,parts=[]){
  const ring=normalizeRing(feature.points);
  if(!ring)return [];
  return parts.filter(part=>{const r=normalizeRing(part.points);return r&&pointIn(centroid(r),ring);});
}

function nearestRoad(point,roads){
  let best={distance:Infinity,road:null,a:null,b:null};
  for(const road of roads)for(let i=1;i<road.points.length;i++){
    const d=nearSegment(point,road.points[i-1],road.points[i]);
    if(d<best.distance)best={distance:d,road,a:road.points[i-1],b:road.points[i]};
  }
  return best;
}

// Archetype, storeys and which edges face the street, from tags and position.
const ringDistance=(p,ring)=>Math.min(...ring.map((a,i)=>nearSegment(p,a,ring[(i+1)%ring.length])));
export function planBuilding(feature,world){
  const ring=normalizeRing(feature.points);
  if(!ring)return null;
  const tags=feature.tags??{},roads=world.features.filter(f=>f.kind==='path'&&ROADS.has(f.tags?.highway));
  const parts=partsOf(feature,world.city?.buildingParts??world.buildingParts);
  const ownLevels=levelsOf(tags);
  const partTop=Math.max(0,...parts.map(p=>p.levels??0));
  // Spec 0019: the City's 3D Massing height (metres) when OSM has no storeys; OSM height next.
  const metres=Number(feature.massingHeight)>0?Number(feature.massingHeight):Number.parseFloat(tags.height)>0?Number.parseFloat(tags.height):null;
  const levels=ownLevels??(partTop||(metres?Math.max(1,Math.round(metres/3.2)):null)||DEFAULT_LEVELS[tags.building]||2);
  const top=Math.max(levels,partTop);
  // Spec 0083 (revisão 2): on the walk from St Patrick to Baldwin St (world.v15) a shop node mapped just outside every
  // footprint (on the sidewalk, 3 m or less from this wall) belongs to this building too.
  // (The nearest such wall only: a shop is never claimed by two buildings.)
  const orphan=p=>{if(!world.v15)return false;const q=[p.x,p.z],d=ringDistance(q,normalizeRing(feature.sourcePoints??feature.points)??ring);
    return d<3&&!world.features.some(f=>f.kind==='building'&&(pointIn(q,f.sourcePoints??f.points)||f!==feature&&ringDistance(q,f.sourcePoints??f.points)<d));};
  // Spec 0083 (revisão 4): a facade moved back for the setback keeps the shops of its OSM outline (`sourcePoints`).
  const source=normalizeRing(feature.sourcePoints??feature.points)??ring;
  // Spec 0096: a shop node more than 3 m outside the outline's box can be neither inside nor an orphan of it (a cheap test first).
  const box=source.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
  const shops=(world.city?.points??[]).filter(p=>p.type==='storefront'&&p.x>box[0]-3.5&&p.x<box[2]+3.5&&p.z>box[1]-3.5&&p.z<box[3]+3.5&&(pointIn([p.x,p.z],source)||orphan(p)));
  // Spec 0198: a mapped Tim Hortons belongs to the building it was planned on, whichever wall its node sits near.
  for(const t of TIM_BY_BUILDING.get(feature.osmId)??[])if(!shops.some(p=>p.osmId===t.id))shops.push({type:'storefront',x:t.x-t.nx*.3,z:t.z-t.nz*.3,osmId:t.id,tags:{name:'Tim Hortons',shop:'coffee'}});
  const edges=ring.map((a,i)=>{
    const b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const normal=[(b[1]-a[1])/(length||1),-(b[0]-a[0])/(length||1)];
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const near=nearestRoad(mid,roads);
    let facing=0;
    if(near.road){
      const vx=near.b[0]-near.a[0],vz=near.b[1]-near.a[1],n=vx*vx+vz*vz||1;
      const t=Math.max(0,Math.min(1,((mid[0]-near.a[0])*vx+(mid[1]-near.a[1])*vz)/n));
      const to=[near.a[0]+vx*t-mid[0],near.a[1]+vz*t-mid[1]],l=Math.hypot(...to)||1;
      facing=(to[0]*normal[0]+to[1]*normal[1])/l;
    }
    return {index:i,a,b,length,normal,mid,road:near.road,roadClass:near.road?.tags?.highway,distance:near.distance,facing};
  });
  const front=edges.filter(e=>e.length>=3&&e.facing>.55&&e.distance<26).sort((p,q)=>p.distance-q.distance);
  // Spec 0083: in Chinatown, Dundas St W (secondary) is a shopping street like Spadina Ave, and the 4-storey
  // blocks of Spadina have shops too.
  const main=c=>c==='primary'||Boolean(world.chinatown)&&c==='secondary';
  const onBloor=front.find(e=>main(e.roadClass)&&e.distance<15);
  let type;
  if(tags.building==='roof')type='canopy';
  else if(CIVIC.has(tags.building)&&top<7)type='civic';
  else if(top>=7)type='tower';
  else if(tags.building==='house')type='house';
  else if(onBloor&&levels<=(world.chinatown?4:3)&&['yes','retail','commercial'].includes(tags.building??'yes'))type='mainstreet';
  else type='walkup';
  // Storefronts: the Bloor frontage of main-street blocks, plus the edge nearest each mapped shop.
  const shopEdges=new Map();
  if(type==='mainstreet')for(const edge of front.filter(e=>main(e.roadClass)&&e.distance<15&&e.length>=3.5))shopEdges.set(edge.index,null);
  // Spec 0083 (revisão 2): with world.v15 every mapped shop gets its own unit (`units`: the shops of each edge, in order
  // along it), and an office or apartment tower has its shops in a glazed podium (`podium`).
  const units=new Map(),podium=(Boolean(world.v15)||shops.some(isTimHortons))&&type==='tower'&&shops.length>0;
  if((type!=='tower'||podium)&&type!=='canopy')for(const shop of shops){
    const facingStreet=front.length?front:edges.filter(e=>e.length>=3);
    const edge=facingStreet.reduce((best,e)=>nearSegment([shop.x,shop.z],e.a,e.b)<nearSegment([shop.x,shop.z],best.a,best.b)?e:best,facingStreet[0]);
    if(!edge)continue;
    if(!shopEdges.get(edge.index))shopEdges.set(edge.index,shop);
    if(world.v15||isTimHortons(shop)){if(!units.has(edge.index))units.set(edge.index,[]);units.get(edge.index).push(shop);}
  }
  for(const [index,list] of units){const e=edges[index],d=[(e.b[0]-e.a[0])/(e.length||1),(e.b[1]-e.a[1])/(e.length||1)];
    list.sort((p,q)=>((p.x-e.a[0])*d[0]+(p.z-e.a[1])*d[1])-((q.x-e.a[0])*d[0]+(q.z-e.a[1])*d[1]));}
  if(NO_SHOPFRONT.has(feature.osmId)){shopEdges.clear();units.clear();} // spec 0098
  const storey=STOREY[type==='canopy'?'mainstreet':type];
  const ground=shopEdges.size||feature.osmId===ST_LOUIS?GROUND_SHOP:storey;
  const height=type==='canopy'?4.8:ground+(levels-1)*storey;
  // Spec 0019: office and commercial towers get a glass curtain wall (University Ave, Union);
  // residential towers keep the balcony slabs of the 0017 Bloor towers.
  const glass=type==='tower'&&(OFFICE.has(tags.building)||tags.building==='yes'&&top>=14);
  const towerTop=type==='tower'&&!ownLevels&&!parts.some(p=>p.levels)&&metres?metres:null;
  // Spec 0043: elevated volumes (skywalks, bridges between buildings: building:min_level or
  // min_height) start above the street; they were drawn from the ground as solid blocks.
  const minLevel=Number.parseFloat(tags['building:min_level']),minHeight=Number.parseFloat(tags.min_height);
  const minY=minHeight>0?minHeight:minLevel>0?minLevel*(type==='tower'?STOREY.tower:storey):0;
  return {feature,osmId:feature.osmId,ring,type,levels,storey,ground,height,glass,towerTop,minY,
    totalHeight:Math.max(towerTop??0,height,...parts.map(p=>(p.levels??0)*STOREY.tower)),
    parts,edges,front:front.map(e=>e.index),shopEdges,shops,units,podium};
}

// Height used for camera blockers and tests (eaves of the tallest part).
export function torontoBuildingHeight(feature,world){
  return planBuilding(feature,world)?.totalHeight??6.4;
}

// ---------- Textures (canvas, generated at load; no image files) ----------
const BRICK_BASE=[206,196,188];
function paintBrick(ctx,mask,x0,y0,w,h,rand,scale){
  const bw=Math.max(6,Math.round(22*scale)),bh=Math.max(3,Math.round(7.5*scale));
  ctx.fillStyle='rgb(222,216,204)';ctx.fillRect(x0,y0,w,h); // mortar
  mask.fillStyle='rgb(150,150,150)';mask.fillRect(x0,y0,w,h);
  for(let row=0,y=y0;y<y0+h;row++,y+=bh){
    for(let x=x0-(row%2?bw/2:0);x<x0+w;x+=bw){
      const s=.86+rand()*.26,burnt=rand()<.08?.78:1;
      ctx.fillStyle=`rgb(${BRICK_BASE[0]*s*burnt|0},${BRICK_BASE[1]*s*burnt|0},${BRICK_BASE[2]*s*burnt|0})`;
      ctx.fillRect(x+1,y+1,bw-1,bh-1);
      mask.fillStyle='#fff';mask.fillRect(x+1,y+1,bw-1,bh-1);
    }
  }
}

function paintWindow(ctx,mask,x,y,w,h,rand,{frame='#ece6d6',stone='#d2c8b4',head=true,sash=true}={}){
  mask.fillStyle='#000';
  if(head){
    ctx.fillStyle=stone;ctx.fillRect(x-6,y-12,w+12,12);mask.fillRect(x-6,y-12,w+12,12); // lintel
    ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(x-6,y-2,w+12,2);
  }
  ctx.fillStyle=stone;ctx.fillRect(x-7,y+h,w+14,8);mask.fillRect(x-7,y+h,w+14,9); // sill
  ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(x-4,y+h+8,w+8,4);
  ctx.fillStyle=frame;ctx.fillRect(x,y,w,h);mask.fillRect(x,y,w,h);
  const g=ctx.createLinearGradient(x,y,x+w*.6,y+h);
  const lit=rand()<.18;
  g.addColorStop(0,lit?'#8a7a5a':'#56636c');g.addColorStop(.55,lit?'#5f523c':'#2b343b');g.addColorStop(1,lit?'#7c6a48':'#3a464e');
  ctx.fillStyle=g;ctx.fillRect(x+4,y+4,w-8,h-8);
  // Curtains or blinds on some windows.
  const curtain=rand();
  if(curtain<.35){ctx.fillStyle=rand()<.5?'rgba(226,214,190,.85)':'rgba(190,200,205,.8)';ctx.fillRect(x+4,y+4,(w-8)*(.25+rand()*.25),h-8);ctx.fillRect(x+w-4-(w-8)*.22,y+4,(w-8)*.22,h-8);}
  else if(curtain<.55){ctx.fillStyle='rgba(222,216,200,.85)';ctx.fillRect(x+4,y+4,w-8,(h-8)*(.2+rand()*.45));}
  ctx.fillStyle=frame;
  if(sash){ctx.fillRect(x,y+h*.48,w,5);ctx.fillRect(x+w/2-2,y,4,h*.5);}
  ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(x+6,y+6,(w-12)*.35,h*.4);
}

// Brick wall with double-hung windows: 2 bays x 2 storeys per tile.
export function brickWindowsTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size),rand=seeded(1717),s=size/512;
  paintBrick(ctx,mask,0,0,size,size,rand,s);
  for(let storey=0;storey<2;storey++)for(let bay=0;bay<2;bay++){
    const w=92*s,h=128*s,x=bay*256*s+128*s-w/2,y=(1-storey)*256*s+256*s-(.85/3.1)*256*s-h;
    paintWindow(ctx,mask,x,y,w,h,rand);
  }
  return maskedTexture(paint,maskCanvas);
}
function brickPlainTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size);
  paintBrick(ctx,mask,0,0,size,size,seeded(2929),size/512);
  return maskedTexture(paint,maskCanvas);
}
// Ground-floor shopfront: 2 bays x 1 storey (7.2 m x 4.2 m). The sign band is tinted per shop.
function storefrontTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size),rand=seeded(3131);
  const sx=size/7.2,sy=size/4.2,Y=m=>size-m*sy;
  ctx.fillStyle='#3c3c3a';ctx.fillRect(0,0,size,size);mask.fillStyle='#000';mask.fillRect(0,0,size,size);
  // Sign band 3.3-4.15 m, tinted by the vertex colour.
  ctx.fillStyle='#d8d8d8';ctx.fillRect(0,Y(4.15),size,(4.15-3.3)*sy);mask.fillStyle='#fff';mask.fillRect(0,Y(4.15),size,(4.15-3.3)*sy);
  ctx.fillStyle='#2a2a28';ctx.fillRect(0,Y(4.2),size,.06*sy);ctx.fillRect(0,Y(3.3),size,.07*sy);
  for(let bay=0;bay<2;bay++){
    const x0=bay*3.6*sx;
    // Pilasters (dark painted) and kick plate.
    ctx.fillStyle='#4a4743';ctx.fillRect(x0,Y(3.3),.28*sx,3.3*sy);ctx.fillRect(x0+3.32*sx,Y(3.3),.28*sx,3.3*sy);
    ctx.fillStyle='#55524d';ctx.fillRect(x0+.28*sx,Y(.5),3.04*sx,.5*sy);
    // Transom.
    ctx.fillStyle='#1f2629';ctx.fillRect(x0+.34*sx,Y(3.2),2.92*sx,.5*sy);
    ctx.fillStyle='#cfcac0';for(let k=0;k<=4;k++)ctx.fillRect(x0+.34*sx+k*.73*sx,Y(3.2),3,.5*sy);
    // Display glass with a lit interior.
    const g=ctx.createLinearGradient(0,Y(2.65),0,Y(.55));
    g.addColorStop(0,'#3d4a50');g.addColorStop(.5,rand()<.6?'#8c7f66':'#5f6b66');g.addColorStop(1,'#2e3335');
    ctx.fillStyle=g;ctx.fillRect(x0+.34*sx,Y(2.65),2.92*sx,2.1*sy);
    ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(x0+.5*sx,Y(2.6),.9*sx,1.4*sy);
    // Goods on shelves behind the glass.
    // Spec 0083: calmer goods (the glass is recessed now).
    for(let k=0;k<8;k++){ctx.fillStyle=`hsl(${rand()*360|0},18%,${34+rand()*14|0}%)`;ctx.fillRect(x0+(.5+rand()*2.6)*sx,Y(.9+rand()*1.2),(.1+rand()*.25)*sx,(.15+rand()*.3)*sy);}
    ctx.fillStyle='#cfcac0';ctx.fillRect(x0+.34*sx,Y(2.7),2.92*sx,.06*sy);ctx.fillRect(x0+.34*sx,Y(.55),2.92*sx,.06*sy);
    if(bay===1){
      // Recessed glass door.
      ctx.fillStyle='#262b2d';ctx.fillRect(x0+1.3*sx,Y(2.65),1*sx,2.65*sy);
      ctx.fillStyle='#cfcac0';ctx.fillRect(x0+1.3*sx,Y(2.65),.07*sx,2.65*sy);ctx.fillRect(x0+2.23*sx,Y(2.65),.07*sx,2.65*sy);
      ctx.fillStyle='#b9b29f';ctx.fillRect(x0+2.05*sx,Y(1.3),.05*sx,.4*sy);
    }else{ctx.fillStyle='#cfcac0';ctx.fillRect(x0+1.75*sx,Y(2.65),.06*sx,2.1*sy);}
  }
  return maskedTexture(paint,maskCanvas);
}
// Spec 0153: the display glass of storefrontTexture, lit warm from inside at night (same layout, black elsewhere).
function storefrontGlowTexture(size){
  const [paint,ctx]=canvas(size,size),sx=size/7.2,sy=size/4.2,Y=m=>size-m*sy;
  ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);
  for(let bay=0;bay<2;bay++){
    const x0=bay*3.6*sx,g=ctx.createLinearGradient(0,Y(2.65),0,Y(.55));
    g.addColorStop(0,'#c98a3e');g.addColorStop(.5,'#ffc878');g.addColorStop(1,'#e6a458');
    ctx.fillStyle=g;ctx.fillRect(x0+.4*sx,Y(2.55),2.8*sx,1.95*sy);
    if(bay===1){ctx.fillStyle='#000';ctx.fillRect(x0+1.3*sx,Y(2.65),1*sx,2.65*sy);ctx.fillStyle='#e8b36a';ctx.fillRect(x0+1.38*sx,Y(2.55),.84*sx,2.4*sy);}
  }
  return canvasTexture(paint);
}
// Concrete slab tower (1960s-70s High Park Ave pattern): 2 bays (3.4 m) x 2 storeys (2.85 m).
// Light concrete slab edges and balcony parapets (tinted), recessed glass behind.
// Spec 0019: glass curtain wall, 3 m storeys of blue-grey vision glass behind thin mullions and
// opaque spandrels (illustrative, not a survey of any tower).
function curtainTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size),rand=seeded(5151);
  const rows=2,cols=4,h=size/rows,w=size/cols;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const x=c*w,y=r*h,g=ctx.createLinearGradient(x,y,x+w,y+h),tone=rand();
    g.addColorStop(0,tone<.2?'#7f97a4':'#5f7884');g.addColorStop(.55,'#34474f');g.addColorStop(1,tone<.6?'#4d6470':'#425863');
    ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    ctx.fillStyle='rgba(32,40,44,.9)';ctx.fillRect(x,y+h*.78,w,h*.22);
    if(rand()<.2){ctx.fillStyle='rgba(222,214,196,.55)';ctx.fillRect(x+3,y+h*.1,w*.4,h*.6);}
    ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(x+4,y+4,w*.3,h*.5);
  }
  mask.fillStyle='#000';mask.fillRect(0,0,size,size);
  ctx.fillStyle='#9aa3a6';
  for(let c=0;c<=cols;c++)ctx.fillRect(c*w-2,0,4,size);
  for(let r=0;r<=rows;r++)ctx.fillRect(0,r*h-2,size,4);
  return maskedTexture(paint,maskCanvas);
}

// Spec 0077 (revisão 1): residential glass tower, 2 bays (3 m) x 2 storeys (2.85 m): pale blue-green
// glass from floor to ceiling with mullions, a white slab edge at each floor and a glass balcony rail
// on alternate bays (illustrative, after Yonge–Eglinton condos of the 2010s–2020s).
// Spec 0077 (revisão 1): precast concrete, 2 bays (3 m) x 2 storeys (4.2 m): wide fins between
// deep-set dark windows, a spandrel band at each floor.
function precastTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size),rand=seeded(8383);
  const sx=size/6,sy=size/8.4;
  ctx.fillStyle='#d8d4cb';ctx.fillRect(0,0,size,size);mask.fillStyle='#fff';mask.fillRect(0,0,size,size);
  for(let storey=0;storey<2;storey++){
    const top=size-(storey+1)*4.2*sy;
    for(let bay=0;bay<4;bay++){
      const x=bay*1.5*sx+.42*sx,w=.66*sx,y=top+1.0*sy,h=2.3*sy;
      ctx.fillStyle='#8a867e';ctx.fillRect(x-4,y-4,w+8,h+8); // reveal shadow
      const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#5d6a70');g.addColorStop(.6,'#2c3539');g.addColorStop(1,'#46535a');
      ctx.fillStyle=g;ctx.fillRect(x,y,w,h);mask.fillStyle='#000';mask.fillRect(x,y,w,h);
      if(rand()<.2){ctx.fillStyle='rgba(222,214,196,.5)';ctx.fillRect(x+2,y+2,w*.5,h*.6);}
    }
    // Fin shading and the floor band.
    for(let bay=0;bay<=4;bay++){ctx.fillStyle='rgba(0,0,0,.10)';ctx.fillRect(bay*1.5*sx+.32*sx,top,.1*sx,4.2*sy);}
    ctx.fillStyle='#e2ded6';ctx.fillRect(0,top+3.6*sy,size,.6*sy);
  }
  return maskedTexture(paint,maskCanvas);
}

function condoTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size),rand=seeded(7373);
  const sx=size/6,sy=size/5.7;
  mask.fillStyle='#000';mask.fillRect(0,0,size,size);
  for(let storey=0;storey<2;storey++){
    const top=size-(storey+1)*2.85*sy;
    for(let bay=0;bay<2;bay++){
      const x=bay*3*sx,g=ctx.createLinearGradient(x,top,x+3*sx,top+2.85*sy),lit=rand()<.05;
      g.addColorStop(0,lit?'#b9a985':'#b4cbd1');g.addColorStop(.5,lit?'#7d6c4e':'#6f8c96');g.addColorStop(1,'#8ea8b0');
      ctx.fillStyle=g;ctx.fillRect(x,top,3*sx,2.85*sy);
      if(rand()<.25){ctx.fillStyle='rgba(232,228,216,.3)';ctx.fillRect(x+sx*(.2+rand()*1.4),top+.35*sy,sx*(.5+rand()*.6),2.1*sy);}
      ctx.fillStyle='rgba(255,255,255,.13)';ctx.fillRect(x+.15*sx,top+.2*sy,.7*sx,1.4*sy);
      // Mullions.
      ctx.fillStyle='#c9d0d2';for(const m of [0,1,2])ctx.fillRect(x+m*sx-1,top,3,2.85*sy);
      // Glass balcony rail on alternate bays.
      if((bay+storey)%2===0){ctx.fillStyle='rgba(214,232,236,.5)';ctx.fillRect(x,top+1.75*sy,3*sx,.85*sy);ctx.fillStyle='#e6eaea';ctx.fillRect(x,top+1.72*sy,3*sx,3);}
    }
    // White slab edge at the floor.
    ctx.fillStyle='#f2f3f1';ctx.fillRect(0,top+2.55*sy,size,.3*sy);
  }
  return maskedTexture(paint,maskCanvas);
}

function towerTexture(size){
  const [paint,ctx]=canvas(size,size),[maskCanvas,mask]=canvas(size,size),rand=seeded(4141);
  const sx=size/6.8,sy=size/5.7;
  const concrete=(x,y,w,h,shade='#e6e2d8')=>{ctx.fillStyle=shade;ctx.fillRect(x,y,w,h);mask.fillStyle='#fff';mask.fillRect(x,y,w,h);};
  for(let storey=0;storey<2;storey++){
    const top=size-(storey+1)*2.85*sy,Ym=m=>top+(2.85-m)*sy;
    // Recessed wall (shadowed concrete) with sliding door and window.
    ctx.fillStyle='#8f8c86';ctx.fillRect(0,top,size,2.85*sy);mask.fillStyle='#fff';mask.fillRect(0,top,size,2.85*sy);
    for(let bay=0;bay<2;bay++){
      const x0=bay*3.4*sx,lit=rand()<.15;
      const glass=(x,w)=>{
        const g=ctx.createLinearGradient(x,Ym(2.5),x+w,Ym(.3));
        g.addColorStop(0,lit?'#a08a62':'#6f8089');g.addColorStop(.6,lit?'#6d5c40':'#2f3a40');g.addColorStop(1,'#4b585f');
        ctx.fillStyle=g;ctx.fillRect(x,Ym(2.45),w,2.15*sy);mask.fillStyle='#000';mask.fillRect(x,Ym(2.45),w,2.15*sy);
        if(rand()<.45){ctx.fillStyle='rgba(228,222,206,.8)';ctx.fillRect(x+w*(rand()*.5),Ym(2.4),w*(.25+rand()*.3),2.05*sy);}
        ctx.fillStyle='#c9c6be';ctx.fillRect(x,Ym(2.45),3,2.15*sy);ctx.fillRect(x+w-3,Ym(2.45),3,2.15*sy);ctx.fillRect(x+w/2-1,Ym(2.45),3,2.15*sy);
      };
      glass(x0+.35*sx,1.5*sx);glass(x0+2.05*sx,1.0*sx);
      // Balcony front: solid concrete parapet on one bay, glass-and-rail on the other.
      if((bay+storey)%2===0)concrete(x0,Ym(1.05),3.4*sx,.8*sy,'#ebe7dd');
      else{ctx.fillStyle='rgba(205,220,226,.6)';ctx.fillRect(x0,Ym(1.05),3.4*sx,.8*sy);ctx.fillStyle='#d9d7d0';ctx.fillRect(x0,Ym(1.08),3.4*sx,4);}
    }
    // Slab edge at the floor line and the party fins between balconies.
    concrete(0,Ym(.3),size,.3*sy,'#f0ece3');
    for(const x of [0,3.4*sx-.1*sx])concrete(x,top,.1*sx,2.85*sy,'#dedad0');
    for(const x of [3.4*sx,size-.1*sx])concrete(x,top,.1*sx,2.85*sy,'#dedad0');
  }
  return maskedTexture(paint,maskCanvas);
}

const BRICKS=[[.78,.46,.37],[.70,.40,.33],[.62,.40,.34],[.80,.52,.40],[.55,.33,.28],[.86,.72,.55]];
const CONCRETE=[[1,1,.97],[.95,.93,.88],[.9,.9,.9],[1,.97,.9]];
const GLASS=[[1,1,1],[.92,.97,1],[.86,.9,.92],[1,.98,.94]];
const LIMESTONE=[[1.18,1.12,1.0],[1.1,1.06,.98],[1.22,1.15,1.02]];
const SIGNS=[0x2b3a46,0x23412f,0x5a2125,0x1f1f22,0x3b2c4a,0x1d3f4f];
// Spec 0083 (revisão 2): OSM building:colour names as the muted tones a facade of that name has in the street.
const NAMED_COLOURS={grey:0x8e8b85,gray:0x8e8b85,maroon:0x6d2f28,brown:0x7a5038,white:0xe2ded4,beige:0xcbbd9e,red:0x8f3e30,black:0x323232,yellow:0xc8b27c,tan:0xb59a74};
const AWNINGS=[0x2f5d46,0x7a2a2c,0x1f3550,0x3a3a3a,0x9a6a2a];
const TRIM=new THREE.Color(0xd9d0bd),STONE=new THREE.Color(0xc9bfab),DARK=new THREE.Color(0x3b3833),ROOF=new THREE.Color(0x8b8984);
const SLAB=new THREE.Color(0xe9ebe9),CONCRETE_GREY=new THREE.Color(0xe0dbd0),DARK_GLASS=new THREE.Color(0x9aa6ab),SILL=new THREE.Color(0xd6ccb8),BASE=new THREE.Color(0x9a958c),UNIT=new THREE.Color(0xb4b2ad);

// Spec 0198: a Tim Hortons keeps the building's own storefront, in the brand's red with its script name; it is never a separate shell.
const TIM_BY_BUILDING=new Map();for(const t of TIM_HORTONS_STORES)if(!t.standalone&&!t.existing){if(!TIM_BY_BUILDING.has(t.osm))TIM_BY_BUILDING.set(t.osm,[]);TIM_BY_BUILDING.get(t.osm).push(t);}
export const isTimHortons=shop=>/^tim hortons$/i.test(shop?.tags?.name??'')||/^tim hortons$/i.test(shop?.tags?.brand??'');
const TIM_RED=new THREE.Color(0xc8102e);
export const TIM_STOREFRONTS=new Set(); // OSM ids of the Tim Hortons that got a storefront in this building pass (DEV: inspectTimHortonsStorefronts)
function signAtlas(shops,size){
  const rows=Math.max(1,shops.length),h=Math.min(Math.round(size/8),Math.floor(4096/rows));
  const [element,ctx]=canvas(size,h*rows);
  shops.forEach((shop,i)=>{
    const y=i*h,name=shop.tags?.name??'';
    ctx.fillStyle=shop.color;ctx.fillRect(0,y,size,h);
    ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(0,y,size,h*.12);
    ctx.font=`600 ${Math.round(h*.52)}px "Helvetica Neue", Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
    if(shop.script)ctx.font=`italic 700 ${Math.round(h*.77)}px "Brush Script MT", "Apple Chancery", cursive`;
    ctx.fillStyle=shop.ink??'#f4efe2';
    const label=shop.script||shop.preserveCase?name:name.toUpperCase();
    if(shop.at){
      const scale=size*.84/Math.max(1,ctx.measureText(label).width);
      ctx.save();
      ctx.translate(size/2,y+h*.54);
      ctx.scale(scale,1);
      ctx.fillText(label,0,0);
      ctx.restore();
    }else ctx.fillText(label,size/2,y+h*.54,size*.92);
  });
  return {texture:canvasTexture(element,{repeat:false}),rows};
}

// Builds every Toronto building of the scene into a few merged meshes.
export function buildTorontoBuildings(world,features,quality='high'){
  const size=quality==='low'?256:quality==='balanced'?512:1024;
  const planned=features.map(f=>planBuilding(f,world)).filter(Boolean);
  // A building mapped inside another one that is at least as tall is the same volume twice.
  // Containers from other sectors (world.containers) take part in the test and are never drawn.
  const phantoms=(world.containers??[]).map(f=>planBuilding(f,world)).filter(Boolean);
  const kept=trimNested([...phantoms,...planned].map(plan=>({ring:plan.ring,y0:plan.minY??0,y1:plan.totalHeight,plan,phantom:phantoms.includes(plan)})));
  const plans=kept.filter(v=>!v.phantom).map(v=>{if(v.y0>(v.plan.minY??0)+.01)v.plan.minY=v.y0;return v.plan;});
  const timFront=timParts(),brick=new Batch(),plain=new Batch(),shopfront=new Batch(),tower=new Batch(),trim=new Batch(),signs=new Batch(),curtain=new Batch(),condo=new Batch(),precast=new Batch();
  const outlines=plans.map(p=>p.ring);
  const allShops=[], customSigns=[], customShopIds=new Set();
  const box=new THREE.BoxGeometry(1,1,1);
  // A wall quad from a to b between y0 and y1, UVs in tiles.
  const wall=(batch,a,b,y0,y1,normal,color,tileW,tileH,v0=0)=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),bays=Math.max(1,Math.round(length/(tileW/2)));
    const u1=bays/2,va=v0,vb=v0+(y1-y0)/tileH;
    batch.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],color,[normal[0],0,normal[1]],[[0,va],[u1,va],[u1,vb],[0,vb]]);
  };
  // Edges hidden against a neighbour (party walls) are drawn plain.
  const shared=(a,b,self)=>outlines.some(r=>r!==self&&r.some((p,i)=>{
    const q=r[(i+1)%r.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];return nearSegment(mid,p,q)<.8;
  }));
  const flatRoof=(ring,y,color,down=false)=>{
    const triangles=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    for(const [a,b,c] of triangles){const [i,j,k]=down?[c,b,a]:[a,b,c];trim.tri([ring[i][0],y,ring[i][1]],[ring[j][0],y,ring[j][1]],[ring[k][0],y,ring[k][1]],color,[0,down?-1:1,0]);}
  };
  const ledge=(a,b,y,out,thick,color)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.3)return;
    const n=[dz/length,-dx/length];
    trim.add(box,place((a[0]+b[0])/2+n[0]*out/2,y,(a[1]+b[1])/2+n[1]*out/2,-Math.atan2(dz,dx),[length+out*2,thick,out]),color);
  };
  // Spec 0083 (revisão 2): one storefront per mapped shop along the edge (equal bays, in the shops' order), each with
  // its own awning and sign; an edge with no unit list keeps one storefront for its whole length.
  const shopUnits=(plan,i,a,b,normal,y0)=>{
    const list=plan.units?.get(i)??[plan.shopEdges.get(i)],n=Math.max(1,Math.min(list.length,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/3)));
    for(let k=0;k<n;k++){
      const pa=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],pb=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n],l=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]);
      storefront(pa,pb,normal,y0,plan,l,list[k]);
      if(plan.awning&&!isTimHortons(list[k]))awning(pa,pb,normal,y0,unitAwning(plan,k));
      allShops.push({shop:list[k]??null,a:pa,b:pb,normal,y0,plan});
    }
  };
  const unitAwning=(plan,k)=>k===0||!plan.awningSet?plan.awning:plan.awningSet[k%plan.awningSet.length];
  const frontageTools=(plan,edge)=>{
    const {a,b,length,normal}=edge;
    const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    const at=(t,y,out)=>[a[0]+(b[0]-a[0])*t/length+normal[0]*out,y,a[1]+(b[1]-a[1])*t/length+normal[1]*out];
    return {
      panel(start,end,bottom,top,out,depth,color){
        if(end<=start)return;
        trim.add(box,place(...at((start+end)/2,(bottom+top)/2,out),yaw,[end-start,top-bottom,depth]),color);
      },
      brace(start,bottom,end,top,out,width,depth,color){
        trim.add(box,place(...at((start+end)/2,(bottom+top)/2,out),yaw,
          [Math.hypot(end-start,top-bottom),width,depth],0,Math.atan2(top-bottom,end-start)),color);
      },
      sign(label){customSigns.push({...label,at,plan,normal,tags:{name:label.name}});},
    };
  };
  // Spec 0083 (Yonge): the mapped Yonge storefront units of one frontage edge.
  const yongeShopUnits=(base,units,panel,sign,floorAt)=>{
    for(const unit of units){
      const {start,end,door,pier,color}=unit;
      if(unit.osmId)customShopIds.add(unit.osmId);
      const width=end-start,centre=(start+end)/2;
      const y=floorAt?.(centre)??base;
      if(y<base)panel(start,end,y+4.16,base+4.2,.1,.15,pier??0x605953);
      panel(start,end,y+.04,y+4.2,.08,.13,0x242627);
      const columns=unit.bays??Math.max(1,Math.round(width/1.8));
      const pitch=width/columns;
      const entrance=Math.floor(columns*(unit.doorAt??(door ? .43 : .5)));
      const sill=unit.sill??.61;
      for(let i=0;i<columns;i++){
        const left=start+i*pitch,right=left+pitch;
        const isDoor=i===entrance;
        panel(left+.055,right-.055,y+(isDoor?.1:sill-.15),y+3.28,.17,.08,isDoor?door??0x383638:0x2b3334);
        if(isDoor){
          panel(left+.15,right-.15,y+.35,y+2.63,.23,.05,0x475150);
          panel(left+pitch*.53,left+pitch*.60,y+1.06,y+1.55,.29,.055,0xb7b4ac);
          if(unit.doubleDoor)panel(left+pitch*.47,left+pitch*.53,y+.23,y+2.71,.29,.07,door);
        }else{
          panel(left+.13,right-.13,y+sill,y+2.88,.23,.05,unit.glass??(i%3===0?0x45565a:0x36474c));
          panel(left+.08,right-.08,y+sill-.08,y+sill,.26,.15,pier??0x555b57);
          if(unit.display==='counter'){
            panel(left+.13,right-.13,y+sill+.07,y+sill+.52,.28,.105,0x9a7957);
            panel(left+.16,right-.16,y+sill+.52,y+sill+.59,.34,.12,0xe2b983);
            for(let j=0;j<3;j++){
              const u=left+pitch*(.22+j*.22);
              panel(u,u+pitch*.12,y+sill+.59,y+sill+.77,.32,.05,j%2?0xcc9e7c:0xe0bd87);
            }
          }
          if(unit.display==='furniture'){
            panel(left+pitch*.2,right-pitch*.13,y+sill+.21,y+1.18,.31,.08,i%2?0xa9987e:0x748f85);
            panel(left+pitch*.2,right-pitch*.13,y+sill+.12,y+sill+.5,.37,.07,0x937663);
          }
          if(unit.display==='menu'&&Math.abs(i-entrance)===1){
            panel(left+pitch*.31,left+pitch*.69,y+1.56,y+2.25,.28,.022,0x9e825e);
            panel(left+pitch*.35,left+pitch*.65,y+1.69,y+2.11,.3,.015,0xd8c7a2);
          }
          if(unit.display==='goods'||unit.display==='books'){
            for(const h of [sill+.22,sill+.66]){
              panel(left+.18,right-.18,y+h,y+h+.06,.27,.05,0x453e34);
              const colours=unit.display==='books'?[0x945443,0x9d8060,0x78897b]:[0x8c6d42,0x9c7147,0x797e4a];
              colours.forEach((c,j)=>{
                const u=left+pitch*(.17+j*.22);
                panel(u,u+pitch*.13,y+h+.06,y+h+.24+j*.035,.28,.026,c);
              });
            }
          }
        }
      }
      const cap=Math.min(.55,width*.1);
      panel(start,start+cap,y+.04,y+3.45,.21,.22,pier??0x605953);
      panel(end-cap,end,y+.04,y+3.45,.21,.22,pier??0x605953);
      panel(start,end,y+3.36,y+4.16,.2,.18,color);
      if(unit.canopy){
        panel(start+.09,end-.09,y+3.19,y+3.34,.49,.74,unit.canopy);
        panel(start+.09,end-.09,y+3.04,y+3.23,.86,.08,unit.canopy);
      }
      if(!unit.hideSign)sign({...unit,centre,width:Math.min(width*.94,Math.max(3,unit.name.length*(door ? .65 : .45))),y:y+3.41,height:.7,depth:.31});
    }
  };
  // Extruded prism for a ring between y0 and y1 in the given style.
  // Spec 0134: the underside of a raised building (a bridge over a street), seen from the street below. A triangle fan of
  // degenerate quads, wound so that it faces down.
  const soffit=(ring,y,colour)=>{
    const [a,b,c]=ring,down=((b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]))<0;
    for(let i=1;i<ring.length-1;i++){
      const p=[ring[0],ring[i],ring[i+1]].map(q=>[q[0],y,q[1]]);
      if(!down)p.reverse();
      trim.quad(p[0],p[1],p[2],p[2],colour,[0,-1,0]);
    }
  };
  const prism=(plan,ring,y0,y1,style,rand,{parapet=true,cornice=false,cover=null}={})=>{
    const tint=style==='tower'?plan.concrete:plan.tint;
    for(let i=0;i<ring.length;i++)for(const [a,b] of visibleSpans(ring[i],ring[(i+1)%ring.length],cover)){ // spec 0220: walls inside a taller volume are not drawn
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<.05)continue;
      const normal=[(b[1]-a[1])/length,-(b[0]-a[0])/length];
      const edge=ring===plan.ring?plan.edges[i]:null;
      if(edge&&y0===0){
        const {panel,brace,sign}=frontageTools(plan,edge);
        if(plan.osmId===CANADA_SQUARE){
          canadaSquareWall(edge,y1,panel);
          continue;
        }
        if(plan.osmId===ART_SHOPPE){
          artShoppeWall(edge,panel,sign);
          continue;
        }
        dressYongeWall(plan,edge,y0,y1-y0,panel,sign);
        if(isYongeFrontage(edge)||plan.osmId===ECONDOS){
          const units=yongeUnits(plan,edge,nearSegment);
          if(units.length){
            const stepped=[110481142,167925715,EDISON,ECONDOS].includes(plan.osmId);
            const sidewalkFloor=stepped?t=>{
              const u=t/edge.length;
              const x=a[0]+(b[0]-a[0])*u+normal[0]*.55;
              const z=a[1]+(b[1]-a[1])*u+normal[1]*.55;
              return Math.max(-2,Math.min(0,groundY(x,z)+.15-plan.base));
            }:null;
            yongeShopUnits(y0,units,panel,sign,sidewalkFloor);
            if(plan.osmId===104060184&&edge.index===2)manorTimber(length,panel,brace);
            if(plan.osmId===ST_LOUIS){
              const centre=length*.19;
              panel(centre-.42,centre+.42,.05,5.72,.6,.45,0x9c333c);
              panel(centre-.92,centre+.92,5.17,5.89,.66,.51,0x502e35);
              sign({name:'St. Louis',centre,width:1.79,y:5.22,height:.61,
                color:'#47272e',ink:'#ffdad0',depth:.93});
            }
            if(style==='brick'&&y1>=4.2){
              if(plan.osmId===104060184&&edge.index===2){
                const start=units[0].start/length;
                wall(brick,a,[a[0]+(b[0]-a[0])*start,a[1]+(b[1]-a[1])*start],0,4.2,normal,tint,6,plan.storey*2);
              }
              wall(brick,a,b,4.2,y1+(parapet?.75:0),normal,tint,6,plan.storey*2);
              windowTrim(a,b,normal,4.2,y1,plan.storey);
              continue;
            }
          }
        }
      }
      if(plan.stepped&&y0===0&&y1>2){streetWall(plan,i,ring,a,b,length,normal,y1,style,rand,{parapet,cornice});continue;}
      if(plan.osmId===ART_SHOPPE&&y0>=ART_PODIUM-.01){
        const {panel}=frontageTools(plan,{a,b,length,normal});
        wall(curtain,a,b,y0,y1,normal,new THREE.Color(0xa4acaf),6,6);
        artShoppeBalconies(length,y0,y1,panel);
        continue;
      }
      // Spec 0083 (revisão 2): a tower's shop edge opens into storefronts at street level; its wall starts above them.
      if(plan.podium&&ring===plan.ring&&y0===0&&plan.shopEdges.has(i)&&length>=3){
        shopUnits(plan,i,a,b,normal,0);ledge(a,b,plan.ground+.05,.3,.22,DARK);
        if(!prismEdge(plan,a,b,normal,length,plan.ground,y1,style,parapet,rand))wall(brick,a,b,plan.ground,y1+(parapet?.75:0),normal,tint,6,plan.storey*2);
        continue;
      }
      if(prismEdge(plan,a,b,normal,length,y0,y1,style,parapet,rand))continue;
      const party=ring===plan.ring&&shared(a,b,plan.ring);
      const shop=ring===plan.ring&&plan.shopEdges.has(i);
      const top=y1+(parapet?.75:0);
      if(party||length<2.2){wall(plain,a,b,y0,top,normal,tint,6,6.2);continue;}
      if(shop){
        if(plan.units?.size)shopUnits(plan,i,a,b,normal,y0);
        else{const one=plan.shopEdges.get(i);storefront(a,b,normal,y0,plan,length,one);if(plan.awning&&!isTimHortons(one))awning(a,b,normal,y0,plan.awning);allShops.push({shop:plan.shopEdges.get(i),a,b,normal,y0,plan});}
        wall(brick,a,b,y0+plan.ground,top,normal,tint,6,plan.storey*2);
        ledge(a,b,y0+plan.ground+.05,.22,.18,STONE);
        windowTrim(a,b,normal,y0+plan.ground,y1,plan.storey);
      }else{wall(brick,a,b,y0,top,normal,tint,6,plan.storey*2);windowTrim(a,b,normal,y0,y1,plan.storey);}
      if(!shop&&y0===0)ledge(a,b,.28,.05,.56,BASE);
      if(cornice)ledge(a,b,y1-.15,.38,.42,plan.cornice);
      if(parapet)ledge(a,b,top+.04,.08,.1,STONE);
    }
    flatRoof(ring,y1+.02,ROOF);
  };
  // Spec 0127: a wall on a sloping street. A level ground floor stood over the sidewalk on a blank plinth at the low end and sank into it at the high
  // end (the Eaton Centre's shopfronts at Dundas St). Here the wall is cut into bays, each with its floor on its own piece of sidewalk: a shop bay is a
  // whole storefront, any other bay is the wall's own material down to a base course that follows the ground. The storeys above stay level and
  // start at the first floor line that clears every bay.
  const streetWall=(plan,index,ring,a,b,length,normal,y1,style,rand,{parapet,cornice})=>{
    const own=ring===plan.ring,brickish=!['concrete','condo','glass','tower'].includes(style),tint=style==='tower'?plan.concrete:plan.tint;
    const at=(t,out=0)=>[a[0]+(b[0]-a[0])*t+normal[0]*out,a[1]+(b[1]-a[1])*t+normal[1]*out],ground=t=>groundY(...at(t,.9))-plan.base;
    const party=brickish&&(own&&shared(a,b,plan.ring)||length<2.2),face=plan.edges.find(e=>e.a[0]===a[0]&&e.a[1]===a[1]&&e.b[0]===b[0]&&e.b[1]===b[1]);
    const shop=!party&&y1>=GROUND_SHOP-.3&&(brickish?own&&plan.shopEdges.has(index):plan.downtownShops&&length>=6&&(face?face.facing>.3&&face.distance<30:true));
    const samples=Array.from({length:Math.max(2,Math.ceil(length/2)+1)},(_,i,n=Math.max(2,Math.ceil(length/2)+1))=>ground(i/(n-1)));
    const range=Math.max(...samples)-Math.min(...samples),bays=range<.3?1:Math.max(1,Math.min(Math.ceil(range/.3),Math.floor(length/(shop?5:3))));
    const list=Array.from({length:bays},(_,i)=>{const t0=i/bays,t1=(i+1)/bays,h=[0,.25,.5,.75,1].map(k=>ground(t0+(t1-t0)*k));return {pa:at(t0),pb:at(t1),floor:Math.max(...h)+.03,low:Math.min(...h)-.3};});
    const highest=Math.max(...list.map(q=>q.floor)),storey=brickish?plan.storey:style==='concrete'?STOREY.civic:style==='glass'?3:STOREY.tower,top=y1+(parapet?.75:0);
    const first=shop?plan.ground:0,start=Math.min(y1,first+Math.ceil((highest-(shop?.15:.6))/storey)*storey);
    // The wall between a bay and the level storeys, in the wall's own material without windows.
    const fill=(pa,pb,from,to)=>{
      if(to-from<.03)return;
      if(brickish)wall(plain,pa,pb,from,to,normal,tint,6,6.2,from/6.2);
      else if(style==='glass')wall(curtain,pa,pb,from,to,normal,plan.glassTint,6,6,from/6);
      else trim.quad([pa[0],from,pa[1]],[pb[0],from,pb[1]],[pb[0],to,pb[1]],[pa[0],to,pa[1]],style==='concrete'?CONCRETE_GREY.clone().multiplyScalar(.8):style==='condo'?SLAB.clone().multiplyScalar(.8):tint.clone().multiplyScalar(.86),[normal[0],0,normal[1]]);
    };
    for(const {pa,pb,floor,low} of list){
      const wide=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]);
      if(shop){
        const one=plan.shopEdges.get(index);storefront(pa,pb,normal,floor,plan,wide,one);if(plan.awning&&!isTimHortons(one))awning(pa,pb,normal,floor,plan.awning);
        // The step under the glass, and the floor of the recess.
        const back=q=>[q[0]-normal[0]*.5,q[1]-normal[1]*.5],ia=back(pa),ib=back(pb),stone=new THREE.Color(0x77726a);
        trim.quad([pa[0],low,pa[1]],[pb[0],low,pb[1]],[pb[0],floor+.02,pb[1]],[pa[0],floor+.02,pa[1]],stone,[normal[0],0,normal[1]]);
        trim.quad([pa[0],floor+.02,pa[1]],[pb[0],floor+.02,pb[1]],[ib[0],floor+.02,ib[1]],[ia[0],floor+.02,ia[1]],stone,[0,1,0]);
        fill(pa,pb,floor+plan.ground,Math.max(start,floor+plan.ground));
        if(brickish)ledge(pa,pb,floor+plan.ground+.05,.22,.18,STONE);
      }else{
        fill(pa,pb,low,start);
        if(style==='concrete'&&start-floor<3.2&&y1-floor>4.4)wall(curtain,[pa[0]+normal[0]*.03,pa[1]+normal[1]*.03],[pb[0]+normal[0]*.03,pb[1]+normal[1]*.03],floor,floor+4,normal,DARK_GLASS,6,6,0);
      }
    }
    if(shop){const middle=list[list.length>>1];if(brickish)allShops.push({shop:plan.shopEdges.get(index),a:middle.pa,b:middle.pb,normal,y0:middle.floor,plan});}
    else if(!party){ // the base course: 45 cm over the sidewalk all along it
      const steps=Math.max(1,Math.ceil(length/3)),out=.07,colour=style==='glass'?DARK_GLASS.clone().multiplyScalar(.45):BASE;
      for(let i=0;i<steps;i++){const t0=i/steps,t1=(i+1)/steps,p=at(t0,out),q=at(t1,out),pi=at(t0),qi=at(t1),h0=ground(t0)+.45,h1=ground(t1)+.45;
        trim.quad([p[0],h0-.9,p[1]],[q[0],h1-.9,q[1]],[q[0],h1,q[1]],[p[0],h0,p[1]],colour,[normal[0],0,normal[1]]);
        trim.quad([p[0],h0,p[1]],[q[0],h1,q[1]],[qi[0],h1,qi[1]],[pi[0],h0,pi[1]],colour,[0,1,0]);}
    }
    if(y1-start<.05){if(brickish&&parapet){wall(plain,a,b,y1,top,normal,tint,6,6.2);ledge(a,b,top+.04,.08,.1,STONE);}return;}
    if(!brickish){prismEdge(plan,a,b,normal,length,start||1e-4,y1,style,parapet,rand);return;}
    if(party){wall(plain,a,b,start,top,normal,tint,6,6.2,start/6.2);return;}
    wall(brick,a,b,start,top,normal,tint,6,plan.storey*2);windowTrim(a,b,normal,start,y1,plan.storey);
    if(cornice)ledge(a,b,y1-.15,.38,.42,plan.cornice);
    if(parapet)ledge(a,b,top+.04,.08,.1,STONE);
  };
  // The non-brick styles of one prism edge (true when drawn).
  const prismEdge=(plan,a,b,normal,length,y0,y1,style,parapet,rand)=>{
    const tint=style==='tower'?plan.concrete:plan.tint;
    {
      if(style==='concrete'){
        // Spec 0077 (revisão 1): 1970s precast concrete office block (Canada Square, 2190 Yonge): deep vertical
        // fins and dark recessed windows; a glazed, darker ground floor.
        // Spec 0119: a downtown commercial block opens into shopfronts at street level (deep glass, sign band, awning), as in Forest Hill Village.
        const own=y0===0&&plan.downtownShops&&length>=6?plan.edges.find(e=>e.a[0]===a[0]&&e.a[1]===a[1]&&e.b[0]===b[0]&&e.b[1]===b[1]):null;
        if(y0===0&&plan.downtownShops&&length>=6&&(own?own.facing>.3&&own.distance<30:true)){
          storefront(a,b,normal,0,plan,length);if(plan.awning)awning(a,b,normal,0,plan.awning);
          wall(precast,a,b,Math.min(plan.ground,y1),y1,normal,CONCRETE_GREY,6,(plan.osmId===MALL?STOREY.tower:STOREY.civic)*2,Math.min(plan.ground,y1)/((plan.osmId===MALL?STOREY.tower:STOREY.civic)*2));
          if(parapet)ledge(a,b,y1+.4,.08,.8,CONCRETE_GREY);
          return true;
        }
        wall(precast,a,b,y0,y1,normal,CONCRETE_GREY,6,(plan.osmId===MALL?STOREY.tower:STOREY.civic)*2,0);
        if(y0===0)wall(curtain,[a[0]+normal[0]*.03,a[1]+normal[1]*.03],[b[0]+normal[0]*.03,b[1]+normal[1]*.03],0,Math.min(4,y1),normal,DARK_GLASS,6,6,0);
        if(parapet)ledge(a,b,y1+.4,.08,.8,CONCRETE_GREY);
        return true;
      }
      if(style==='condo'){
        // Spec 0077 (revisão 1): residential glass tower (Yonge–Eglinton, Redpath): glass from floor to
        // ceiling, a white slab edge at every floor and thin balcony slabs on the long faces.
        wall(condo,a,b,y0,y1,normal,plan.glassTint,6,5.7,y0/5.7);
        if(parapet&&length>=10&&y1-y0>14){
          const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),w=length*.7,mid=[(a[0]+b[0])/2+normal[0]*.75,(a[1]+b[1])/2+normal[1]*.75];
          for(let y=Math.max(y0+2*STOREY.tower,plan.osmId===ECONDOS?4*STOREY.tower:0);y<y1-1;y+=STOREY.tower)trim.add(box,place(mid[0],y,mid[1],yaw,[w,.16,1.5]),SLAB);
        }
        if(parapet)ledge(a,b,y1+.45,.06,.9,SLAB);
        return true;
      }
      if(style==='glass'){
        const own=y0===0&&plan.downtownShops&&length>=6?plan.edges.find(e=>e.a[0]===a[0]&&e.a[1]===a[1]&&e.b[0]===b[0]&&e.b[1]===b[1]):null;
        if(y0===0&&plan.downtownShops&&length>=6&&(own?own.facing>.3&&own.distance<30:true)){
          storefront(a,b,normal,0,plan,length);if(plan.awning)awning(a,b,normal,0,plan.awning);
          wall(curtain,a,b,Math.min(plan.ground,y1),y1,normal,plan.glassTint,6,6,Math.min(plan.ground,y1)/6);
          if(parapet)ledge(a,b,y1+.3,.06,.6,plan.glassTint.clone().multiplyScalar(.55));
          return true;
        }
        wall(curtain,a,b,y0,y1,normal,plan.glassTint,6,6,y0/6);
        if(parapet)ledge(a,b,y1+.3,.06,.6,plan.glassTint.clone().multiplyScalar(.55));
        return true;
      }
      if(style==='tower'){
        wall(tower,a,b,y0,y1,normal,tint,6.8,5.7,y0/5.7);
        // Projecting balcony slabs on the long faces (silhouette from the street).
        if(parapet&&plan.type==='tower'&&length>=12&&y1-y0>14){
          const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),w=length*.78,mid=[(a[0]+b[0])/2+normal[0]*.62,(a[1]+b[1])/2+normal[1]*.62];
          for(let y=y0+2*STOREY.tower;y<y1-1;y+=STOREY.tower)trim.add(box,place(mid[0],y,mid[1],yaw,[w,.2,1.24]),tint.clone().multiplyScalar(.97));
        }
        if(parapet){
          const c=tint.clone().multiplyScalar(.86);
          trim.quad([a[0],y1,a[1]],[b[0],y1,b[1]],[b[0],y1+.9,b[1]],[a[0],y1+.9,a[1]],c,[normal[0],0,normal[1]]);
          ledge(a,b,y1+.92,.12,.08,c);
        }
        return true;
      }
    }
    return false;
  };
  // Stone sills and heads in 3D over the painted windows of the brick texture: one window
  // per 3 m bay, sill at 0.274 and head at 0.774 of the storey (brickWindowsTexture).
  const windowTrim=(a,b,normal,floor0,top,storey)=>{
    if(quality==='low')return;
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),bays=Math.max(1,Math.round(length/3)),bay=length/bays;
    const yaw=-Math.atan2(dz,dx),w=bay*.36;
    for(let floor=floor0;floor+storey*.8<=top+.01;floor+=storey)for(let j=0;j<bays;j++){
      const t=(j+.5)*bay/length,x=a[0]+dx*t,z=a[1]+dz*t;
      trim.add(box,place(x+normal[0]*.07,floor+storey*.274-.03,z+normal[1]*.07,yaw,[w+.2,.08,.14]),SILL);
      trim.add(box,place(x+normal[0]*.03,floor+storey*.774+.07,z+normal[1]*.03,yaw,[w+.14,.16,.06]),SILL);
    }
  };
  // Spec 0083: a storefront in depth, not a picture on the wall. The glazing (the storefront texture) sits
  // RECESS m back from the wall line, behind reveals and a soffit; the sign band is a board standing proud
  // of the wall; pilasters close both ends and a stall riser runs under the glass. A few boxes per shop.
  const RECESS=.42,BAND=3.28;
  const storefront=(a,b,normal,y0,plan,length,shop=null)=>{
    const tim=isTimHortons(shop);if(tim&&shop.osmId!=null)TIM_STOREFRONTS.add(shop.osmId);
    const signColor=tim?TIM_RED:plan.signColor;
    if(tim&&length>=3.2){ // spec 0198: a hollow shopfront with a real room behind the glass, centred on the shop
      let t0=0,t1=length;
      const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
      if(length>8){const w=7.2,t=(shop.x-a[0])*dx+(shop.z-a[1])*dz;t0=Math.max(0,Math.min(length-w,t-w/2));t1=t0+w;
        for(const [u0,u1] of [[0,t0],[t1,length]])if(u1-u0>.4)storefront([a[0]+dx*u0,a[1]+dz*u0],[a[0]+dx*u1,a[1]+dz*u1],normal,y0,plan,u1-u0,null);}
      const w=t1-t0,m=(t0+t1)/2,c=[a[0]+dx*m,a[1]+dz*m];
      addTimFront(timFront,{x:c[0],z:c[1],nx:normal[0],nz:normal[1],ux:dx,uz:dz,w},y0,Math.min(2.6,Math.max(1.4,plan.depth??2.6)));
      return;
    }
    const ia=[a[0]-normal[0]*RECESS,a[1]-normal[1]*RECESS],ib=[b[0]-normal[0]*RECESS,b[1]-normal[1]*RECESS];
    wall(shopfront,ia,ib,y0,y0+plan.ground,normal,signColor,7.2,4.2);
    const dark=new THREE.Color(0x2c2b29),reveal=new THREE.Color(0x4a4743),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),d=[(b[0]-a[0])/length,(b[1]-a[1])/length];
    // Reveals (both ends) and the soffit over the glass.
    trim.quad([a[0],y0,a[1]],[ia[0],y0,ia[1]],[ia[0],y0+BAND,ia[1]],[a[0],y0+BAND,a[1]],reveal,[d[0],0,d[1]]);
    trim.quad([ib[0],y0,ib[1]],[b[0],y0,b[1]],[b[0],y0+BAND,b[1]],[ib[0],y0+BAND,ib[1]],reveal,[-d[0],0,-d[1]]);
    trim.quad([a[0],y0+BAND,a[1]],[ia[0],y0+BAND,ia[1]],[ib[0],y0+BAND,ib[1]],[b[0],y0+BAND,b[1]],dark,[0,-1,0]);
    // The sign band: a tinted board over the opening, up to the storey line.
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],h=plan.ground-BAND;
    trim.add(box,place(mid[0]+normal[0]*.08,y0+BAND+h/2,mid[1]+normal[1]*.08,yaw,[length,h,.16]),signColor.clone().multiplyScalar(.9));
    if(length<2.6)return;
    // Pilasters at both ends (proud of the wall) and a stall riser at the glass line.
    for(const t of [.16,length-.16])trim.add(box,place(a[0]+d[0]*t+normal[0]*.04,y0+BAND/2,a[1]+d[1]*t+normal[1]*.04,yaw,[.32,BAND,.5+RECESS]),reveal);
    trim.add(box,place(mid[0]-normal[0]*(RECESS-.06),y0+.22,mid[1]-normal[1]*(RECESS-.06),yaw,[length-.3,.44,.12]),new THREE.Color(0x55524d));
  };
  const awning=(a,b,normal,y0,color)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),d=[dx/length,dz/length];
    const inset=Math.min(.6,length*.08),p=t=>[a[0]+d[0]*t,a[1]+d[1]*t];
    const s=p(inset),e=p(length-inset),out=1.35,hi=y0+3.25,lo=y0+2.65;
    const at=(q,o,y)=>[q[0]+normal[0]*o,y,q[1]+normal[1]*o];
    const c=new THREE.Color(color);
    trim.quad(at(s,.02,hi),at(e,.02,hi),at(e,out,lo),at(s,out,lo),c,[normal[0],1,normal[1]]);
    trim.quad(at(s,out,lo-.06),at(e,out,lo-.06),at(e,.02,hi-.06),at(s,.02,hi-.06),c.clone().multiplyScalar(.55),[0,-1,0]); // spec 0083: underside (a canvas with thickness)
    trim.quad(at(s,out,lo),at(e,out,lo),at(e,out,lo-.28),at(s,out,lo-.28),c.clone().multiplyScalar(.82),[normal[0],0,normal[1]]);
    for(const q of [s,e])trim.tri(at(q,.02,hi),at(q,out,lo),at(q,.02,lo),c.clone().multiplyScalar(.7));
  };
  // Stacked open porches on walk-up apartments (Bloor/High Park Ave pattern).
  const porches=(plan,rand)=>{
    const edge=plan.edges[plan.front[0]];
    if(!edge||edge.length<9||plan.shopEdges.has(edge.index))return;
    const d=[(edge.b[0]-edge.a[0])/edge.length,(edge.b[1]-edge.a[1])/edge.length],n=edge.normal,yaw=-Math.atan2(d[1],d[0]);
    const spots=edge.length>=16?[.25,.75]:[.5];
    for(const t of spots){
      const c=[edge.a[0]+d[0]*edge.length*t,edge.a[1]+d[1]*edge.length*t],w=Math.min(3.4,edge.length*.28),deep=1.5;
      const at=(o)=>[c[0]+n[0]*o,c[1]+n[1]*o];
      for(let s=0;s<plan.levels;s++){
        const y=s*plan.storey+(s?0:.0);
        const [x,z]=at(deep/2);
        trim.add(box,place(x,y+.12,z,yaw,[w,.24,deep]),TRIM);
        if(s>0){
          trim.add(box,place(...[at(deep-.04)[0],y+.62,at(deep-.04)[1]],yaw,[w,.06,.06]),TRIM);
          for(let k=0;k<=6;k++){const [px,pz]=at(deep-.04);trim.add(box,place(px+d[0]*(k/6-.5)*w,y+.42,pz+d[1]*(k/6-.5)*w,yaw,[.04,.42,.04]),TRIM);}
        }
        for(const side of [-.5,.5]){const [px,pz]=at(deep-.1);trim.add(box,place(px+d[0]*side*(w-.2),y+plan.storey/2,pz+d[1]*side*(w-.2),yaw,[.2,plan.storey,.2]),side<0?TRIM:TRIM);}
      }
      const [rx,rz]=at(deep/2);trim.add(box,place(rx,plan.levels*plan.storey+.1,rz,yaw,[w+.2,.2,deep+.1]),STONE);
      // Entrance with a stone surround at the middle porch.
      if(t===spots[0]){
        const [ex,ez]=at(.05);
        trim.add(box,place(ex,1.25,ez,yaw,[1.5,2.5,.12]),STONE);
        trim.add(box,place(at(.12)[0],1.1,at(.12)[1],yaw,[1.0,2.2,.04]),new THREE.Color(0x3a2a22));
      }
    }
    void rand;
  };
  // Spec 0018: each building is level, its floor on the highest ground under it, with a plinth
  // down past the lowest (the park's grounding rule, spec 0011). Batch.lift raises every piece.
  // Spec 0043 (revisão 11): on ground that falls more than 4 m under it (the Convention Centre
  // between Front St and the rail corridor), the highest point lifted the whole building over the
  // street on a storey-high plinth. There it stands on the median ground along its walls instead:
  // it meets the street, and is set into the slope where the ground is higher.
  // Spec 0085 (revisão 2): buildings on the Davenport escarpment whose entrance faces the uphill street keep their floor at
  // that street, with the walk-out storey exposed downhill (77 Clarendon Ave: 4.4 m of fall, the median buried its front).
  for(const plan of plans){const {high,low}=groundGrade(plan.ring);plan.base=slopeBase(high,low,plan,STREET_LEVEL.has(Number(plan.osmId)));plan.plinth=plan.base-low;
    // Spec 0127: tall buildings of downtown Yonge St sit on the middle of their slope, so the storeys above the shops start low.
    plan.stepped=steppedPlan(plan);if(plan.stepped&&high-low>1.2&&plan.height>8){plan.base=perimeterMedian(plan.ring)??high;plan.plinth=plan.base-low;}}
  for(const plan of plans){
    Batch.lift=plan.base;
    const rand=seeded((Number(plan.osmId)%2147483647)+31);
    plan.tint=new THREE.Color(...BRICKS[Math.floor(rand()*BRICKS.length)]).multiplyScalar(.95+rand()*.1);
    plan.signColor=new THREE.Color(SIGNS[Math.floor(rand()*SIGNS.length)]);
    plan.concrete=new THREE.Color(...CONCRETE[Math.floor(rand()*CONCRETE.length)]);
    plan.cornice=rand()<.5?DARK:STONE;
    plan.glassTint=new THREE.Color(...GLASS[Math.floor(rand()*GLASS.length)]);
    if(plan.type==='civic')plan.tint=new THREE.Color(...LIMESTONE[Math.floor(rand()*LIMESTONE.length)]);
    // Spec 0043 (revisão 7): OSM building:colour and building:material, when mapped, take precedence
    // over the illustrative palette (a concrete convention centre is not a brick walk-up).
    const tags=plan.feature.tags??{},colour=/^#[0-9a-f]{6}$/i.test(tags['building:colour']??'')?new THREE.Color(tags['building:colour']):null;
    if(colour){plan.tint=colour.clone();plan.concrete=colour.clone();}
    plan.face=tags['building:material']==='glass'?'glass':tags['building:material']==='concrete'&&plan.type!=='house'?'tower':'brick';
    const shopKinds=[...plan.shopEdges.values()].filter(Boolean).map(s=>s.tags?.amenity??s.tags?.shop);
    plan.awning=quality!=='low'&&(plan.type==='mainstreet'||shopKinds.length)&&(shopKinds.some(k=>['cafe','ice_cream','restaurant','convenience','bakery'].includes(k))||rand()<.5)
      ?AWNINGS[Math.floor(rand()*AWNINGS.length)]:null;
    // Spec 0083: Chinatown's storefronts all have an awning, and its sign bands and awnings use the district's palette.
    if(world.chinatown&&plan.shopEdges.size){plan.signColor=new THREE.Color(CHINATOWN_SIGNS[Math.floor(rand()*CHINATOWN_SIGNS.length)]);
      plan.awning=quality!=='low'?CHINATOWN_AWNINGS[Math.floor(rand()*CHINATOWN_AWNINGS.length)]:null;}
    // Spec 0083 (revisão 2): on the St Patrick–Baldwin walk each shop unit has its own awning colour, and OSM's named
    // building colours (grey stone, maroon, brown or white brick) are honoured, in muted real-world tones.
    if(world.v15){const set=world.chinatown?CHINATOWN_AWNINGS:AWNINGS,o=Math.floor(rand()*set.length);plan.awningSet=set.map((_,k)=>set[(o+k)%set.length]);
      const named=NAMED_COLOURS[String(tags['building:colour']??'').toLowerCase()];
      if(named&&!colour){plan.tint=new THREE.Color(named);plan.concrete=new THREE.Color(named);}
      if(tags['building:material']==='stone'&&!colour&&!named)plan.tint=new THREE.Color(...LIMESTONE[0]);}
    if(plan.plinth>.05&&plan.type!=='canopy'&&!plan.minY&&!plan.stepped)addPlinth((...q)=>trim.quad(...q),plan.ring,plan.plinth+.3,plan.type==='tower'?plan.concrete.clone().multiplyScalar(.8):new THREE.Color(0x8b8378));
    if(plan.type==='canopy'){
      // Spec 0076: 4.8 m (was 3.6), so the third-person camera sits under the roof and the slab stays in view.
      flatRoof(plan.ring,4.8,DARK);flatRoof(plan.ring,4.5,DARK);flatRoof(plan.ring,4.5,DARK,true);
      for(const [x,z] of plan.ring)trim.add(box,place(x,2.25,z,0,[.18,4.5,.18]),DARK);
      continue;
    }
    if(plan.type==='house')continue; // houses keep the shared generator (gabled roofs)
    if(plan.type==='tower'){
      const own=levelsOf(plan.feature.tags);
      // Spec 0077 (revisão 1): a residential tower of glass is a condo, not an office curtain wall.
      let style=plan.glass||plan.face==='glass'?(HOMES.has(plan.feature.tags?.building)?'condo':'glass'):'tower';
      const storey=STOREY.tower;
      // Spec 0119: downtown east of University Ave varies its towers (glass tints, precast, condos); the Eaton Centre is precast.
      const downtown=colour?null:downtownStyle(plan);
      if(downtown){style=downtown.style;plan.glassTint=downtown.glass;plan.concrete=downtown.stone;
        plan.downtownShops=(style==='concrete'||style==='glass')&&COMMERCIAL.has(tags.building);
        if(plan.downtownShops)plan.ground=GROUND_SHOP;
        if(plan.downtownShops&&quality!=='low')plan.awning=AWNINGS[Math.floor(rand()*AWNINGS.length)];}
      const volumes=[];
      if(plan.osmId===ART_SHOPPE)volumes.push({ring:plan.ring,y0:0,y1:ART_PODIUM,draw:'brick'});
      else if(plan.osmId===EDISON)volumes.push({ring:plan.ring,y0:0,y1:GROUND_SHOP,draw:'brick'});
      else if(plan.osmId===TEAHOUSE)volumes.push({ring:plan.ring,y0:0,y1:PODIUM_TOP,draw:'glass'}); // spec 0127: its street front is src/teahouse-podium.js
      else if(own||!plan.parts.some(p=>p.levels))volumes.push({ring:plan.ring,y0:plan.minY,y1:plan.towerTop??(own??plan.levels)*storey,draw:'outline'});
      // Spec 0147: a building whose parts carry a height but no storeys (the Medical Sciences Building: one part has `levels`, the other six only
      // `height`) left its outline out and drew just the part with storeys, so most of it was a collider with no walls. Those parts get their storeys from the height.
      const heightOnly=!own&&plan.parts.some(p=>p.levels)&&plan.parts.some(p=>!p.levels&&p.height>0);
      const drawParts=heightOnly?plan.parts.map(p=>p.levels||!(p.height>0)?p:{...p,levels:p.height/storey,minLevel:(p.minHeight??0)/storey}):plan.parts;
      // Parts that cover under 60% of the outline leave the rest of the footprint without walls: it stands at the height of the lowest part (Woodsworth College).
      const partArea=drawParts.reduce((a,p)=>{const r=!own&&p.levels?normalizeRing(p.points):null;return a+(r?ringArea(r):0);},0);
      if(!own&&drawParts.some(p=>p.levels)&&partArea<.6*ringArea(plan.ring))
        volumes.push({ring:plan.ring,y0:plan.minY,y1:Math.max(1,Math.min(...drawParts.filter(p=>p.levels).map(p=>p.levels)))*storey,draw:'outline'});
      for(const part of drawParts){
        if(plan.osmId===TEAHOUSE){
          const ring=TEAHOUSE_PARTS[part.osmId]&&normalizeRing(part.points);
          if(ring)volumes.push({ring,y0:PODIUM_TOP,y1:TEAHOUSE_PARTS[part.osmId],draw:'tower'});
          continue;
        }
        if(!part.levels)continue;
        const ring=normalizeRing(part.points);if(!ring)continue;
        const y0=part.minLevel*storey;
        if(plan.osmId===MALL&&[1025705911,1025705913].includes(part.osmId)){
          volumes.push({ring,y0,y1:part.levels*STOREY.walkup,draw:'glass'});
          continue;
        }
        if(part.part==='elevator'||(own&&part.minLevel>=own))volumes.push({ring,y0,y1:part.levels*storey,draw:plan.osmId===MALL?'concrete':'bare'});
        else if(plan.osmId===MALL&&part.levels>=7)volumes.push({ring,y0,y1:part.levels*storey,draw:'concrete'});
        else if(part.material==='concrete')volumes.push({ring,y0,y1:part.levels*STOREY.civic,draw:'concrete'}); // spec 0077 (revisão 1)
        else if(part.levels<=4)volumes.push({ring,y0,y1:part.levels*STOREY.walkup,draw:'brick'});
        else volumes.push({ring,y0,y1:part.levels*storey,draw:'tower'});
      }
      // Parts within the outline or within a bigger part start at its top (spec 0043: no coplanar walls).
      const trimmed=trimNested(volumes);
      for(const v of trimmed){
        if(v.y1-v.y0<.3)continue;
        // Spec 0220: the volumes of this building that start at or below this one and reach at least its height (the earlier one wins a tie).
        const cover=v.ring===plan.ring?null:trimmed.filter(w=>w!==v&&w.ring!==v.ring&&w.y0<=v.y0+.01&&(w.y1>v.y1+.01||w.y1>=v.y1-.01&&trimmed.indexOf(w)<trimmed.indexOf(v))).map(w=>w.ring);
        // Postal Station K: close the underside of the setback where the
        // seventh-floor tower projects beyond the lower podium (spec 0082).
        if(plan.osmId===96001323&&v.y0>0)flatRoof(v.ring,v.y0,ROOF,true);
        if(v.draw==='bare')prism(plan,v.ring,v.y0,v.y1,style,rand,{parapet:false,cover});
        else if(v.draw==='brick')prism(plan,v.ring,v.y0,v.y1,plan.osmId===EATON_CENTRE?'concrete':'brick',rand,plan.osmId===EATON_CENTRE?{cover}:{cornice:true,cover}); // spec 0119: the Eaton Centre's low blocks are precast with glazed shopfronts, not brick walk-ups
        else if(v.draw==='glass')prism(plan,v.ring,v.y0,v.y1,'glass',rand,{parapet:false,cover});
        else if(v.draw==='concrete')prism(plan,v.ring,v.y0,v.y1,'concrete',rand,{cover});
        else prism(plan,v.ring,v.y0,v.y1,style,rand,{cover});
      }
      continue;
    }
    if(plan.minY){if(plan.height-plan.minY>.3){prism(plan,plan.ring,plan.minY,plan.height,plan.face,rand,{cornice:plan.face==='brick'});if(plan.minY>=2.5)soffit(plan.ring,plan.minY,plan.tint.clone().multiplyScalar(.45));}continue;}
    if(plan.face!=='brick'){prism(plan,plan.ring,0,plan.height,plan.face,rand);continue;}
    prism(plan,plan.ring,0,plan.height,'brick',rand,{cornice:true});
    if(plan.type==='walkup'&&plan.osmId!==56522543&&plan.osmId!==ST_LOUIS){
      const e=plan.stepped?plan.edges[plan.front[0]]:null;if(e)Batch.lift=groundY(e.mid[0]+e.normal[0]*1.5,e.mid[1]+e.normal[1]*1.5)+.03; // spec 0127: the porch stands on the sidewalk side
      porches(plan,rand);Batch.lift=plan.base;
    }
    // Rooftop details: a hatch box on larger roofs.
    if(plan.ring.length&&plan.height>6){
      const [cx,cz]=centroid(plan.ring);
      trim.add(box,place(cx,plan.height+.5,cz,0,[1.6,1,1.6]),new THREE.Color(0x8a8780));
      // Mechanical units and vent stacks, kept inside the outline.
      if(quality!=='low')for(let k=0;k<3;k++){
        const x=cx+(rand()-.5)*6,z=cz+(rand()-.5)*6;
        if(!pointIn([x,z],plan.ring)||!pointIn([x+1,z+1],plan.ring)||!pointIn([x-1,z-1],plan.ring))continue;
        if(k<2)trim.add(box,place(x,plan.height+.45,z,rand()*Math.PI,[1.2+rand(),.9,.9+rand()*.6]),UNIT);
        else trim.add(box,place(x,plan.height+.6,z,0,[.25,1.2,.25]),DARK);
      }
    }
  }
  Batch.lift=0;
  // Shop signs: one atlas, one quad per named shop on its storefront.
  const named=[...allShops.filter(s=>s.shop?.tags?.name&&!customShopIds.has(s.shop.osmId)&&!isTimHortons(s.shop)).map(s=>isTimHortons(s.shop)?({...s,tags:s.shop.tags,color:'#c8102e',ink:'#fff8ea',script:true}):({...s,tags:s.shop.tags,color:'#'+s.plan.signColor.getHexString()})),...customSigns];
  const atlas=named.length?signAtlas(named,quality==='low'?512:1024):null;
  named.forEach((s,i)=>{
    if(s.at){
      const {centre,width,y,height,depth}=s;
      const u0=centre+width/2,u1=centre-width/2;
      const v0=1-(i+1)/atlas.rows,v1=1-i/atlas.rows;
      Batch.lift=s.plan.base??0;
      signs.quad(s.at(u0,y,depth),s.at(u1,y,depth),s.at(u1,y+height,depth),s.at(u0,y+height,depth),
        0xffffff,[s.normal[0],0,s.normal[1]],[[0,v0],[1,v0],[1,v1],[0,v1]]);
      return;
    }
    // Text runs to the right of someone facing the storefront (looking along -normal).
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],length=Math.hypot(dx,dz),d=[s.normal[1],-s.normal[0]];
    const w=Math.min(length*.8,Math.max(3,s.tags.name.length*.42)),mid=[s.a[0]+dx/2,s.a[1]+dz/2];
    const at=(t,y)=>[mid[0]+d[0]*t+s.normal[0]*.175,y,mid[1]+d[1]*t+s.normal[1]*.175]; // spec 0083: on the sign board
    const v0=1-(i+1)/atlas.rows,v1=1-i/atlas.rows;
    Batch.lift=s.plan.base??0;
    signs.quad(at(-w/2,s.y0+3.36),at(w/2,s.y0+3.36),at(w/2,s.y0+4.08),at(-w/2,s.y0+4.08),0xffffff,[s.normal[0],0,s.normal[1]],[[0,v0],[1,v0],[1,v1],[0,v1]]);
  });
  Batch.lift=0;
  box.dispose();
  const root=new THREE.Group();root.name='toronto:buildings';
  const textures=[],materials=[],geometries=[];
  const mesh=(batch,material,name)=>{
    if(batch.empty){material.dispose();return;}
    const geometry=batch.geometry();geometries.push(geometry);materials.push(material);
    const m=new THREE.Mesh(geometry,material);m.name=name;m.receiveShadow=true;root.add(m);
  };
  const tex=t=>{textures.push(t);return t;};
  // Spec 0018: facade textures are shared by every sector's batch (painted once per size).
  const leases=[],sharedTex=(name,size,make)=>{const lease=acquireTexture(name,size,make);leases.push(lease);return lease.texture;};
  // Spec 0153: after dark about half the windows are lit (`windowGlow`); the textures are shared, so is their glow.
  const windowGlow=(name,sz,make,cells,lit=.5)=>({map:sharedTex(name+'-glow',sz,()=>windowGlowTexture(sharedTex(name,sz,make))),cells,lit});
  if(!brick.empty)mesh(brick,tintedMaterial(sharedTex('brick-windows',size,brickWindowsTexture),{glow:windowGlow('brick-windows',size,brickWindowsTexture,[2,2],.45)}),'toronto:brick-facades');
  if(!plain.empty)mesh(plain,tintedMaterial(sharedTex('brick-plain',Math.min(512,size),brickPlainTexture)),'toronto:party-walls');
  if(!shopfront.empty)mesh(shopfront,tintedMaterial(sharedTex('storefront',size,storefrontTexture),{roughness:.6,glow:{map:sharedTex('storefront-glow',size,storefrontGlowTexture),cells:[2,1],lit:.85}}),'toronto:storefronts');
  if(!tower.empty)mesh(tower,tintedMaterial(sharedTex('tower',size,towerTexture),{roughness:.7,glow:windowGlow('tower',size,towerTexture,[2,2],.55)}),'toronto:towers');
  if(!precast.empty)mesh(precast,tintedMaterial(sharedTex('precast',Math.min(512,size),precastTexture),{roughness:.85,glow:windowGlow('precast',Math.min(512,size),precastTexture,[4,2],.5)}),'toronto:precast');
  if(!condo.empty)mesh(condo,tintedMaterial(sharedTex('condo-glass',Math.min(512,size),condoTexture),{roughness:.35,metalness:.12,glow:windowGlow('condo-glass',Math.min(512,size),condoTexture,[2,2],.5)}),'toronto:condo-glass');
  if(!curtain.empty)mesh(curtain,tintedMaterial(sharedTex('curtain-wall',Math.min(512,size),curtainTexture),{roughness:.25,metalness:.3,glow:windowGlow('curtain-wall',Math.min(512,size),curtainTexture,[4,2],.6)}),'toronto:curtain-walls');
  mesh(trim,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),'toronto:trim');
  const timBuilt=timFront.solid.empty&&timFront.board.empty?null:timMeshes(timFront,quality,'fronts');
  if(timBuilt)root.add(timBuilt.root);
  if(atlas)mesh(signs,new THREE.MeshStandardMaterial({map:tex(atlas.texture),roughness:.5,emissive:0xffffff,emissiveMap:atlas.texture,emissiveIntensity:.12}),'toronto:signs');
  const signLight=root.children.find(m=>m.name==='toronto:signs')?.material;
  if(signLight){signLight.onBeforeCompile=shader=>{shader.uniforms.signNight=night.amount;shader.fragmentShader='uniform float signNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=1.+signNight*7.;');};signLight.customProgramCacheKey=()=>'toronto-signs-night';}
  root.userData={system:'toronto-buildings',representation:'OSM footprints, levels and parts; facades, porches, awnings and colours are illustrative inferences from street-level reference'};
  const counts={};for(const plan of plans)counts[plan.type]=(counts[plan.type]??0)+1;
  return {root,plans,stats:{buildings:plans.length,types:counts,signs:named.length,
    triangles:[brick,plain,shopfront,tower,trim,signs,curtain,condo,precast].reduce((n,b)=>n+b.triangles,0)+(timBuilt?.triangles??0),drawCalls:root.children.length},
  dispose(){timBuilt?.dispose();root.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();for(const l of leases)l.release();}};
}
