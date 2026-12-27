import {TIM_HORTONS_STORES} from './tim-hortons-stores.js';
import {TIM_HORTONS_RESIDENTS} from './tim-hortons-residents.js';
import * as THREE from 'three';
import {signals as signalRegistry} from './traffic-signals.js';
import {LensBatch,lensMaterial} from './signal-lenses.js';
import {cornerPlan} from './street-corners.js';
import {createGridIndex,pointsBounds} from './spatial-index.js';
import {nearSegment,seeded} from './geo.js';
import {realPathAppearance} from './visual-settings.js';
import {Batch,place,canvas,canvasTexture,acquireTexture} from './toronto-batch.js';
import {drapeOnGround,groundY} from './toronto-ground.js';
import {roadPaintProjector} from './toronto-road-paint.js';
import {PAINT_CLEAR} from './streetcar.js';
import {zoneHit,zoneHitAny} from './portal-zones.js';
import {night,lampHalos} from './night-lighting.js'; // spec 0153

// Street surfaces, paint and furniture of the real Toronto scene (docs/specs/0017).
// Placement is data-driven: asphalt on the mapped road centrelines at the widths
// the scene already uses, concrete on mapped sidewalks, lane paint from lanes /
// lanes:forward / lanes:backward / cycleway* tags, separators only where OSM says
// cycleway:separation=kerb;flex_post, and furniture only at mapped nodes. Shapes
// and colours follow street-level reference of Bloor St W (Toronto yellow signal
// heads, concrete davit lamps, TTC stop poles); exact dimensions are illustrative.

const CAR=new Set(['primary','secondary','tertiary','residential','unclassified','service']);
const HARD=new Set(['asphalt','concrete','paved','paving_stones','concrete:plates']);
const MAJOR=new Set(['primary','secondary','tertiary']);
export const isCarRoad=f=>f.kind==='path'&&CAR.has(f.tags?.highway);
export const isPavedWalk=f=>f.kind==='path'&&f.tags?.footway!=='crossing'&&
  ['footway','pedestrian','path'].includes(f.tags?.highway)&&(f.tags?.footway==='sidewalk'||HARD.has(f.tags?.surface));
export const torontoDrawsPath=f=>isCarRoad(f)||isPavedWalk(f);
export const roadHalf=f=>realPathAppearance(f).width/2;
export const walkHalf=f=>Math.max(.9,realPathAppearance(f).width/2);

// Spec 0095 (revisão 1): streets painted with the same lanes on every block, [forward, backward]. OSM counts the turn lanes of each block
// (Eglinton Ave W goes 1+2, 2+3, 2+2…), and every change moved the centre line sideways in a 30 m S-bend.
export const UNIFORM_LANES={'Eglinton Avenue West':[2,2],'Eglinton Avenue East':[2,2]}; // spec 0096: and east to Bayview Ave
const Y={asphalt:.04,green:.008,paint:.012,crosswalk:.016,symbol:.02,walk:.056};
const BIKE=1.5,BUFFER=.7;

// ---------- Cross-section and paint plan (pure; tested in Node) ----------
export function roadSection(feature){
  const t=feature.tags??{},half=roadHalf(feature),oneway=t.oneway==='yes';
  const lanes=Number.parseInt(t.lanes,10)||(oneway?1:2);
  let forward=Number.parseInt(t['lanes:forward'],10),backward=Number.parseInt(t['lanes:backward'],10);
  if(!(forward>=0&&backward>=0)){backward=oneway?0:Math.floor(lanes/2);forward=lanes-backward;}
  // Spec 0095 (revisão 1): one lane layout along the whole street, so the centre line does not jog from block to block.
  const uniform=!oneway&&UNIFORM_LANES[t.name];
  if(uniform)[forward,backward]=uniform;
  const bike=side=>{
    const value=t['cycleway:'+side]??t['cycleway:both']??t.cycleway;
    if(!['track','lane'].includes(value)||half<4)return null;
    if(oneway&&side==='left'&&!t['cycleway:left']&&!t['cycleway:both'])return null;
    const separation=t['cycleway:separation:'+side]??t['cycleway:separation:both']??'';
    return {kind:value,separated:value==='track'||/kerb|flex_post/.test(separation)};
  };
  const left=bike('left'),right=bike('right');
  const width=b=>b?BIKE+(b.separated?BUFFER:.15):0;
  const leftEdge=-half+width(left),rightEdge=half-width(right);
  const laneWidth=(rightEdge-leftEdge)/Math.max(1,forward+backward);
  const shared=[t.cycleway,t['cycleway:both'],t['cycleway:left'],t['cycleway:right']].includes('shared_lane');
  return {half,forward,backward,left,right,leftEdge,rightEdge,laneWidth,centre:leftEdge+backward*laneWidth,
    centreLine:forward>0&&backward>0&&MAJOR.has(t.highway),shared};
}

export function measure(points){
  const s=[0];for(let i=1;i<points.length;i++)s.push(s[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  return s;
}
// Point at distance `s` along the line, pushed `offset` metres to the right of travel.
export function at(points,cum,s,offset=0){
  // The first vertex at or past `s` (binary search: the avenue's car routes are thousands of points long, spec 0096).
  let i=1,hi=points.length-1;while(i<hi){const mid=(i+hi)>>1;if(cum[mid]<s)i=mid+1;else hi=mid;}
  const a=points[i-1],b=points[i],l=cum[i]-cum[i-1]||1,t=Math.max(0,Math.min(1,(s-cum[i-1])/l));
  const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
  return {x:a[0]+(b[0]-a[0])*t-dz*offset,z:a[1]+(b[1]-a[1])*t+dx*offset,dx,dz};
}
export function project(points,cum,p){
  let best=Infinity,s=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz||1;
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/n));
    const d=Math.hypot(a[0]+vx*t-p[0],a[1]+vz*t-p[1]);
    if(d<best){best=d;s=cum[i-1]+Math.sqrt(n)*t;}
  }
  return {s,distance:best};
}

// Ways of one street joined end to end into chains, each piece with its section turned
// to the chain's direction (a reversed way swaps forward/backward and left/right). OSM
// splits Bloor St W into six ways with different lane tags; painting them one by one
// made the centre line jump at every join (spec 0017, iteration 2).
const close=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.6;
function orient(section,reversed){
  if(!reversed)return section;
  return {...section,forward:section.backward,backward:section.forward,left:section.right,right:section.left,
    leftEdge:-section.rightEdge,rightEdge:-section.leftEdge,centre:-section.centre};
}
export function roadChains(world,accept=()=>true){
  const roads=world.features.filter(f=>isCarRoad(f)&&accept(f));
  const groups=new Map();
  for(const road of roads){const key=road.tags.name??'osm:'+road.osmId;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(road);}
  const chains=[];
  for(const [name,ways] of groups){
    const remaining=[...ways];
    while(remaining.length){
      const chain=[{way:remaining.shift(),reversed:false}];
      const ends=()=>{
        const f=chain[0],l=chain.at(-1);
        return [f.reversed?f.way.points.at(-1):f.way.points[0],l.reversed?l.way.points[0]:l.way.points.at(-1)];
      };
      for(let grown=true;grown;){
        grown=false;
        const [head,tail]=ends();
        for(let i=0;i<remaining.length;i++){
          const w=remaining[i],a=w.points[0],b=w.points.at(-1);
          if(close(tail,a))chain.push({way:w,reversed:false});
          else if(close(tail,b))chain.push({way:w,reversed:true});
          else if(close(head,b))chain.unshift({way:w,reversed:false});
          else if(close(head,a))chain.unshift({way:w,reversed:true});
          else continue;
          remaining.splice(i,1);grown=true;break;
        }
      }
      const points=[],pieces=[];
      for(const {way,reversed} of chain){
        const own=reversed?[...way.points].reverse():way.points;
        const start=points.length?measure(points).at(-1):0;
        for(const point of own)if(!points.length||!close(point,points.at(-1)))points.push(point);
        pieces.push({way,reversed,start,section:orient(roadSection(way),reversed)});
      }
      const cum=measure(points);
      pieces.forEach((piece,i)=>{piece.end=pieces[i+1]?.start??cum.at(-1);});
      chains.push({name,points,cum,length:cum.at(-1),pieces,ways:chain.map(c=>c.way)});
    }
  }
  return chains;
}
const TAPER=15;
const taperedFields=['leftEdge','rightEdge','centre','laneWidth'];
// Section at distance s along a chain: lane counts and bike lanes from the piece there;
// offset changes blend smoothly at each join, including overlapping tapers.
const pieceAt=(chain,s)=>{let i=chain.pieces.findIndex(p=>s<p.end);return chain.pieces[i<0?chain.pieces.length-1:i];};
export function sectionAt(chain,s){
  const piece=pieceAt(chain,s),base={...piece.section};
  // Joins already passed in full add up to the last piece's own section, so start there (Bloor St has over a hundred pieces, spec 0115).
  let first=0,hi=chain.pieces.length-1;while(first<hi){const mid=(first+hi+1)>>1;if(chain.pieces[mid].start+TAPER<=s)first=mid;else hi=mid-1;}
  for(const key of taperedFields)base[key]=chain.pieces[first].section[key];
  for(let i=first+1;i<chain.pieces.length;i++){
    const {start,section}=chain.pieces[i];
    const t=Math.min(1,(s-start+TAPER)/(2*TAPER));
    if(t<=0)break;
    const weight=t*t*(3-2*t),previous=chain.pieces[i-1].section;
    for(const key of taperedFields)base[key]+=(section[key]-previous[key])*weight;
  }
  base.osmId=piece.way.osmId;
  return base;
}

export function markingPlan(world){
  const roads=world.features.filter(isCarRoad);
  const crossings=world.features.filter(f=>f.kind==='path'&&f.tags?.footway==='crossing');
  const signalled=new Set(crossings.filter(c=>c.tags.crossing==='traffic_signals').map(c=>c.osmId));
  const [w,n,e,s]=world.bbox;
  const inBox=p=>p.x>=w&&p.x<=e&&p.z>=n&&p.z<=s;
  const lines=[],symbols=[],green=[],separators=[],posts=[],bars=[];
  const painted=road=>{const section=roadSection(road);return MAJOR.has(road.tags.highway)||section.left||section.right||section.shared;};
  for(const chain of roadChains(world,painted)){
    const {points,cum,length}=chain;
    // Spec 0018: sector clipping leaves stubs (half a metre of Dundas at a sector edge).
    if(points.length<2||length<1)continue;
    const half=chain.pieces[0].section.half;
    const others=roads.filter(o=>!chain.ways.includes(o)&&(o.tags.name??'')!==(chain.name));
    const ownCrossings=crossings.filter(c=>c.points.some(p=>project(points,cum,p).distance<half+1));
    // Spec 0018: indexed, with each road's half width computed once (1.5 km of Bloor St W).
    const otherHalf=others.map(o=>roadHalf(o)+.4),otherIndex=createGridIndex(others,(o,)=>pointsBounds(o.points,roadHalf(o)+.4));
    const inJunction=p=>otherIndex.near([p.x,p.z]).some(k=>{const o=others[k];return o.points.some((q,i)=>i&&nearSegment([p.x,p.z],o.points[i-1],q)<otherHalf[k]);});
    const onCrosswalk=p=>ownCrossings.some(c=>c.points.some((q,i)=>i&&nearSegment([p.x,p.z],c.points[i-1],q)<1.9));
    // Spec 0086: no lane paint on a streetcar track (`world.tracks`).
    const clear=p=>inBox(p)&&!inJunction(p)&&!onCrosswalk(p)&&!world.tracks?.near(p,PAINT_CLEAR);
    const sections=[];for(let d=0;d<=length;d+=.5)sections.push([d,sectionAt(chain,d)]);
    // Runs shorter than `minimum` metres (fragments at junction edges) are dropped.
    const line=(offsetOf,color,width,dash=null,minimum=1.5)=>{
      let run=[];
      const flush=()=>{if(run.length>1&&(run.length-1)*.5>=minimum||run.length>1&&run.joined)lines.push({osmId:run.osmId,color,width,dashed:Boolean(dash),points:run});run=[];};
      for(const [d,section] of sections){
        const offset=offsetOf(section);
        if(offset===null){flush();continue;}
        const p=at(points,cum,d,offset);
        const on=dash?(d%(dash[0]+dash[1]))<dash[0]:true;
        if(on&&clear(p)){
          // Split at a way boundary but keep the joint point, so the line stays continuous
          // while each run still names the OSM way it paints.
          if(run.length&&run.osmId!==section.osmId){const joint=run.at(-1),keep=run.length>1;flush();run=[joint];run.joined=keep;}
          if(run.length<=1)run.osmId=section.osmId;
          // Spec 0018: where the next way's section changes abruptly (Bloor at Dundas), the joint
          // would leave a step; start the new run clean instead.
          if(run.length===1&&run.joined&&Math.hypot(run[0][0]-p.x,run[0][1]-p.z)>=.8){run.length=0;run.joined=false;}
          run.push([p.x,p.z]);
        }else flush();
      }
      flush();
    };
    line(x=>x.centreLine?x.centre-.1:null,'yellow',.1);
    line(x=>x.centreLine?x.centre+.1:null,'yellow',.1);
    for(let k=1;k<3;k++){
      line(x=>k<x.forward?x.centre+k*x.laneWidth:null,'white',.1,[3,6]);
      line(x=>k<x.backward?x.centre-k*x.laneWidth:null,'white',.1,[3,6]);
    }
    for(const side of [-1,1]){
      const bikeOf=x=>side<0?x.left:x.right;
      line(x=>bikeOf(x)?side*(x.half-BIKE):null,'white',.15,null,3);
      line(x=>bikeOf(x)?.separated?(side<0?x.leftEdge:x.rightEdge):null,'white',.1,null,3);
      const laneMid=section=>side*(section.half-BIKE/2);
      let patch=[];
      let patchWay;
      const flushPatch=()=>{
        if(patch.length>=3)green.push({osmId:patchWay,width:BIKE-.16,points:patch});
        patch=[];
      };
      for(const [d,section] of sections){
        const p=at(points,cum,d,laneMid(section));
        if(!bikeOf(section)||!inBox(p)||!inJunction(p)||onCrosswalk(p)){flushPatch();continue;}
        if(!patch.length)patchWay=section.osmId;
        patch.push([p.x,p.z]);
      }
      flushPatch();
      for(let d=8;d<length-4;d+=24){
        const section=sectionAt(chain,d),offset=laneMid(section),p=at(points,cum,d,offset);
        if(bikeOf(section)&&clear(p)&&clear(at(points,cum,d+2,offset))&&clear(at(points,cum,d-2,offset)))
          symbols.push({kind:'bike',x:p.x,z:p.z,yaw:Math.atan2(side*p.dx,side*p.dz)});
      }
      const pieces=[];
      const separatorPoint=d=>{
        const section=sectionAt(chain,d);
        if(!bikeOf(section)?.separated)return null;
        const outer=side*(section.half-BIKE),inner=side<0?section.leftEdge:section.rightEdge;
        if((outer-inner)*side<.42)return null;
        return at(points,cum,d,(outer+inner)/2);
      };
      for(let d=1.5;d<length-1.5;d+=3.6){
        const a=separatorPoint(d-1.25),b=separatorPoint(d+1.25),c=separatorPoint(d);
        if(!a||!b||!c||!clear(a)||!clear(b)||!clear(c))continue;
        const dx=b.x-a.x,dz=b.z-a.z;
        pieces.push({d,x:(a.x+b.x)/2,z:(a.z+b.z)/2,yaw:Math.atan2(-dz,dx),length:Math.hypot(dx,dz)});
      }
      // A lone separator piece (no neighbour) is a leftover at a junction edge.
      for(const [i,piece] of pieces.entries())if(piece.d-(pieces[i-1]?.d??-Infinity)<4||(pieces[i+1]?.d??Infinity)-piece.d<4){
        separators.push({x:piece.x,z:piece.z,yaw:piece.yaw,length:piece.length});posts.push({x:piece.x,z:piece.z});
      }
    }
    for(let d=10;d<length-4;d+=28){
      const section=sectionAt(chain,d);
      if(!section.shared)continue;
      for(const side of [-1,1]){
        const p=at(points,cum,d,section.centre+side*section.laneWidth*.55);
        if(clear(p))symbols.push({kind:'sharrow',x:p.x,z:p.z,yaw:Math.atan2(side*p.dx,side*p.dz)});
      }
    }
    // Stop bars before signalised crosswalks, across the approaching half only.
    for(const crossing of ownCrossings.filter(c=>signalled.has(c.osmId))){
      const mid=crossing.points.reduce(([x,z],p)=>[x+p[0]/crossing.points.length,z+p[1]/crossing.points.length],[0,0]);
      const {s:sc,distance}=project(points,cum,mid);
      if(distance>half+2)continue;
      for(const [ds,fromOf,toOf] of [[-3.2,x=>x.centre+.25,x=>x.rightEdge],[3.2,x=>x.leftEdge,x=>x.centre-.25]]){
        if(sc+ds<0||sc+ds>length)continue;
        const section=sectionAt(chain,sc+ds);
        const a=at(points,cum,sc+ds,fromOf(section)),b=at(points,cum,sc+ds,toOf(section));
        if(inBox(a)&&inBox(b))bars.push({osmId:crossing.osmId,points:[[a.x,a.z],[b.x,b.z]],width:.45});
      }
    }
  }
  // Tactile warning pads where each mapped crossing meets the sidewalk: walk out from the
  // crossing's middle along its line until it leaves the carriageway.
  const pads=[];
  const onRoad=([x,z])=>roads.some(r=>r.points.some((q,i)=>i&&nearSegment([x,z],r.points[i-1],q)<roadHalf(r)));
  for(const crossing of crossings){
    const pts=crossing.points,cum=measure(pts),length=cum.at(-1);
    if(length<3)continue;
    for(const dir of [-1,1]){
      for(let d=length/2;d>=0&&d<=length;d+=dir*.25){
        const p=at(pts,cum,d);
        if(onRoad([p.x,p.z]))continue;
        const c=at(pts,cum,Math.max(0,Math.min(length,d+dir*.35)));
        if(inBox(c)&&!onRoad([c.x,c.z]))pads.push({osmId:crossing.osmId,x:c.x,z:c.z,yaw:Math.atan2(-p.dz,p.dx)});
        break;
      }
    }
  }
  return {lines,symbols,green,separators,posts,bars,pads};
}

// ---------- Surface geometry ----------
// Drop redundant samples before clipping to asphalt; the projection adds the
// actual surface breakpoints back. Keep spans short for the spatial query.
function simplifyPaint(points){
  const result=[points[0]];
  let start=0;
  while(start<points.length-1){
    let end=start+1;
    while(end+1<points.length&&end-start<10){
      const next=points[end+1];
      let straight=true;
      for(let i=start+1;i<=end;i++){
        if(nearSegment(points[i],points[start],next)>.008){straight=false;break;}
      }
      if(!straight)break;
      end++;
    }
    result.push(points[end]);start=end;
  }
  return result;
}

// Ribbon along a polyline with mitred joints; `uv` maps a vertex to texture space.
function ribbon(batch,points,half,y,color,uv){
  const cum=measure(points),left=[],right=[];
  for(let i=0;i<points.length;i++){
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    let scale=1;
    if(i>0&&i<points.length-1){
      const p=points[i-1],q=points[i],r=points[i+1];
      const d1=[q[0]-p[0],q[1]-p[1]],d2=[r[0]-q[0],r[1]-q[1]],l1=Math.hypot(...d1)||1,l2=Math.hypot(...d2)||1;
      const cos=(d1[0]*d2[0]+d1[1]*d2[1])/(l1*l2);
      scale=Math.min(2.2,1/Math.max(.45,Math.sqrt((1+cos)/2)));
    }
    const nx=-dz*half*scale,nz=dx*half*scale,p=points[i];
    left.push([p[0]-nx,y,p[1]-nz,cum[i],-half]);right.push([p[0]+nx,y,p[1]+nz,cum[i],half]);
  }
  for(let i=1;i<points.length;i++){
    const quad=[left[i-1],right[i-1],right[i],left[i]];
    batch.quad(...quad.map(v=>v.slice(0,3)),color,[0,1,0],quad.map(v=>uv(v)));
  }
}
function disc(batch,[x,z],radius,y,color,uv,segments=14){
  for(let i=0;i<segments;i++){
    const a=i/segments*Math.PI*2,b=(i+1)/segments*Math.PI*2;
    const p=[x,y,z],q=[x+Math.cos(a)*radius,y,z+Math.sin(a)*radius],r=[x+Math.cos(b)*radius,y,z+Math.sin(b)*radius];
    batch.tri(p,q,r,color,[0,1,0],[uv([...p,0,0]),uv([...q,0,radius]),uv([...r,0,radius])]);
  }
}
export function addCrosswalkPaint(batch,crossings,color=0xecebe3){
  for(const crossing of crossings){
    const points=crossing.samples.map(({point})=>point);
    const cumulative=measure(points),length=cumulative.at(-1);
    const ink=(p,offset)=>[p.x-p.dz*offset,Y.crosswalk,p.z+p.dx*offset];
    const segment=(a,b,offset,halfWidth)=>batch.quad(
      ink(a,offset-halfWidth),ink(a,offset+halfWidth),ink(b,offset+halfWidth),ink(b,offset-halfWidth),color,[0,1,0]);
    if(crossing.markings!=='zebra'){
      const rails=simplifyPaint(points);
      const frames=rails.map(([x,z],i)=>{
        const a=rails[Math.max(0,i-1)],b=rails[Math.min(i+1,rails.length-1)];
        const dx=b[0]-a[0],dz=b[1]-a[1],size=Math.hypot(dx,dz)||1;
        return {x,z,dx:dx/size,dz:dz/size};
      });
      for(let i=1;i<frames.length;i++){
        for(const side of [-1,1])segment(frames[i-1],frames[i],side*1.55,.11);
      }
    }
    if(['ladder','zebra'].includes(crossing.markings)){
      for(let t=.4;t+.21<length;t+=.9)segment(at(points,cumulative,t-.21),at(points,cumulative,t+.21),0,1.4);
    }
  }
}

function asphaltTexture(size){
  const [element,ctx]=canvas(size,size),rand=seeded(5151);
  ctx.fillStyle='#5b5d60';ctx.fillRect(0,0,size,size);
  // Irregular, low-contrast patches of newer and older asphalt.
  for(let k=0;k<9;k++){
    ctx.fillStyle=rand()<.5?'rgba(44,45,47,.08)':'rgba(140,140,136,.045)';
    ctx.beginPath();const cx=rand()*size,cy=rand()*size,r=size*(.05+rand()*.12);
    for(let a=0;a<6.28;a+=.5)ctx.lineTo(cx+Math.cos(a)*r*(.7+rand()*.5),cy+Math.sin(a)*r*(.5+rand()*.4));
    ctx.fill();
  }
  // Aggregate grain on top.
  const image=ctx.getImageData(0,0,size,size),data=image.data;
  for(let i=0;i<data.length;i+=4){const v=(rand()-.5)*26+(rand()<.025?24:0);data[i]+=v;data[i+1]+=v;data[i+2]+=v*1.02;}
  ctx.putImageData(image,0,0);
  // A few thin sealed cracks.
  ctx.strokeStyle='rgba(30,30,32,.23)';ctx.lineWidth=Math.max(1,size/700);
  for(let k=0;k<4;k++){
    let x=rand()*size,y=rand()*size;ctx.beginPath();ctx.moveTo(x,y);
    for(let j=0;j<7;j++){x+=(rand()-.5)*size*.07;y+=(rand()-.3)*size*.06;ctx.lineTo(x,y);}
    ctx.stroke();
  }
  return canvasTexture(element);
}
function concreteTexture(size){
  // One slab 1.5 m long x the walk's width: speckled concrete, dark saw-cut joint at the slab end.
  const [element,ctx]=canvas(size,size),rand=seeded(6161);
  ctx.fillStyle='#bdbab3';ctx.fillRect(0,0,size,size);
  const image=ctx.getImageData(0,0,size,size),data=image.data;
  for(let i=0;i<data.length;i+=4){const v=(rand()-.5)*20;data[i]+=v;data[i+1]+=v;data[i+2]+=v;}
  ctx.putImageData(image,0,0);
  for(let k=0;k<3;k++){ctx.fillStyle=`rgba(${rand()<.5?'90,88,84':'230,228,222'},.035)`;ctx.beginPath();ctx.arc(rand()*size,rand()*size,size*(.08+rand()*.15),0,7);ctx.fill();}
  ctx.fillStyle='#8a877f';ctx.fillRect(0,0,Math.max(2,size/110),size);
  ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(Math.max(2,size/110),0,Math.max(1,size/256),size);
  ctx.fillStyle='rgba(120,118,112,.5)';ctx.fillRect(0,0,size,Math.max(2,size/90));ctx.fillRect(0,size-Math.max(2,size/90),size,Math.max(2,size/90));
  return canvasTexture(element);
}
function symbolTexture(){
  // Two cells: bike lane pictogram with arrow, and the shared-lane "sharrow".
  const [element,ctx]=canvas(256,512);
  ctx.clearRect(0,0,256,512);ctx.strokeStyle=ctx.fillStyle='#f2f1ea';ctx.lineWidth=12;ctx.lineCap='round';ctx.lineJoin='round';
  for(const [cy,sharrow] of [[0,false],[256,true]]){
    // Rider and bicycle seen from above the lane, nose toward the top of the cell.
    ctx.beginPath();ctx.arc(128,cy+190,34,0,7);ctx.stroke();ctx.beginPath();ctx.arc(128,cy+92,34,0,7);ctx.stroke();
    ctx.beginPath();ctx.moveTo(128,cy+190);ctx.lineTo(110,cy+140);ctx.lineTo(150,cy+140);ctx.lineTo(128,cy+92);ctx.moveTo(110,cy+140);ctx.lineTo(128,cy+92);ctx.stroke();
    if(sharrow){for(const dy of [30,58]){ctx.beginPath();ctx.moveTo(84,cy+dy+26);ctx.lineTo(128,cy+dy-4);ctx.lineTo(172,cy+dy+26);ctx.stroke();}}
    else{ctx.beginPath();ctx.moveTo(128,cy+40);ctx.lineTo(128,cy+8);ctx.moveTo(108,cy+26);ctx.lineTo(128,cy+6);ctx.lineTo(148,cy+26);ctx.stroke();}
  }
  return canvasTexture(element,{repeat:false});
}

// Spec 0109 (revisão 3): the same asphalt and sidewalks as plain shapes, for her feet (street-footing.js).
export function streetFootprint(world,kerbs){
  const own=world.features.filter(f=>!f.edge),triangles=[];
  for(const corner of cornerPlan(world,{half:roadHalf}).corners)for(let i=1;i<corner.arc.length;i++)triangles.push({points:[corner.corner,corner.arc[i-1],corner.arc[i]],height:Y.asphalt});
  return {kerbs,triangles,strips:[...own.filter(isCarRoad).map(f=>({points:f.points,half:roadHalf(f),height:Y.asphalt})),...own.filter(isPavedWalk).map(f=>({points:f.points,half:walkHalf(f),height:Y.walk}))]};
}

export function buildStreetSurfaces(world,quality='high',crosswalks=[],{exact=false}={}){
  const drape=exact?g=>drapeOnGround(g,3,{exact:true}):drapeOnGround;
  const size=quality==='low'?256:quality==='balanced'?512:1024;
  const asphalt=new Batch(),walks=new Batch(),paint=new Batch(),symbols=new Batch(),pads=new Batch();
  const white=new THREE.Color(0xeeede6),yellow=new THREE.Color(0xe2b23a),green=new THREE.Color(0x4f8d5f),grey=new THREE.Color(0xffffff);
  const worldUV=v=>[v[0]/14,v[2]/14];
  // Spec 0018: round caps only at real dead ends. At junctions the corner fills close the
  // asphalt, and at a clip edge (box or sector) the street goes on in the next piece; a cap
  // there made a blob as wide as the road where it bends.
  // Spec 0019: `edge` features (a streamed sector's neighbourhood) shape corners and kerbs only.
  const cars=world.features.filter(f=>isCarRoad(f)&&!f.edge),clips=[world.bbox,...(world.clips??[])].filter(Boolean);
  const vertexKey=([x,z])=>`${Math.round(x*20)},${Math.round(z*20)}`,uses=new Map();
  for(const road of cars)road.points.forEach(p=>{const k=vertexKey(p);uses.set(k,(uses.get(k)??0)+1);});
  const onClip=([x,z])=>clips.some(([w,n,e,s])=>Math.min(Math.abs(x-w),Math.abs(x-e),Math.abs(z-n),Math.abs(z-s))<.05);
  const deadEnd=p=>uses.get(vertexKey(p))===1&&!onClip(p);
  for(const road of cars){
    const half=roadHalf(road);
    ribbon(asphalt,road.points,half,Y.asphalt,grey,worldUV);
    for(const end of [road.points[0],road.points.at(-1)])if(deadEnd(end))disc(asphalt,end,half,Y.asphalt,grey,worldUV);
    // Spec 0134: where two ways of one street meet at a slight bend (a bridge's end), the outer side of the joint opened as a wedge of bare ground.
    for(const [k,end] of [[0,road.points[0]],[1,road.points.at(-1)]])if(uses.get(vertexKey(end))===2&&!onClip(end)&&road.points.length>1){
      const q=k?road.points.at(-2):road.points[1],other=cars.find(r=>r!==road&&[r.points[0],r.points.at(-1)].some(e=>vertexKey(e)===vertexKey(end)));
      if(!other)continue;
      const oq=vertexKey(other.points[0])===vertexKey(end)?other.points[1]:other.points.at(-2),a=Math.atan2(q[1]-end[1],q[0]-end[0]),b=Math.atan2(oq[1]-end[1],oq[0]-end[0]);
      let turn=Math.abs(Math.abs(a-b)-Math.PI);turn=Math.min(turn,2*Math.PI-turn);
      if(turn>.02&&turn<.6)disc(asphalt,end,half,Y.asphalt,grey,worldUV);
    }
  }
  // Spec 0018: the asphalt fills each street corner up to its kerb return.
  for(const corner of cornerPlan(world,{half:roadHalf}).corners){
    const c=[corner.corner[0],Y.asphalt,corner.corner[1]];
    for(let i=1;i<corner.arc.length;i++){
      const a=corner.arc[i-1],b=corner.arc[i];
      asphalt.tri(c,[a[0],Y.asphalt,a[1]],[b[0],Y.asphalt,b[1]],grey,[0,1,0],[worldUV(c),worldUV([a[0],0,a[1]]),worldUV([b[0],0,b[1]])]);
    }
  }
  for(const walk of world.features.filter(f=>isPavedWalk(f)&&!f.edge)){
    const half=walkHalf(walk);
    ribbon(walks,walk.points,half,Y.walk,grey,v=>[v[3]/1.5,(v[4]+half)/(2*half)]);
    for(const end of [walk.points[0],walk.points.at(-1)])disc(walks,end,half,Y.walk-.002,grey,()=>[.4,.5],10);
  }
  // Spec 0080 (revisão 2): the neighbour's edge streets join the chains, so a lane taper that straddles a sector
  // border (Eglinton W at x 4600) is the same on both sides; paint is still clipped to this sector's box.
  const plan=markingPlan(world);
  for(const patch of plan.green)ribbon(paint,simplifyPaint(patch.points),patch.width/2,Y.green,green,worldUV);
  for(const line of plan.lines)ribbon(paint,simplifyPaint(line.points),line.width/2,Y.paint,line.color==='yellow'?yellow:white,worldUV);
  for(const bar of plan.bars)ribbon(paint,bar.points,bar.width/2,Y.paint,white,worldUV);
  addCrosswalkPaint(paint,crosswalks);
  // Tactile pads: 0.6 m deep across the 2.4 m crossing, raised a little over the walk.
  const tactile=new THREE.Color(0xc9a23c),border=new THREE.Color(0x8d8a82);
  for(const pad of plan.pads){
    const c=Math.cos(pad.yaw),sn=Math.sin(pad.yaw);
    const corner=(u,w,y)=>[pad.x+u*c+w*sn,y,pad.z-u*sn+w*c];
    pads.quad(corner(-.36,-1.3,Y.walk+.012),corner(.36,-1.3,Y.walk+.012),corner(.36,1.3,Y.walk+.012),corner(-.36,1.3,Y.walk+.012),border,[0,1,0]);
    pads.quad(corner(-.3,-1.2,Y.walk+.016),corner(.3,-1.2,Y.walk+.016),corner(.3,1.2,Y.walk+.016),corner(-.3,1.2,Y.walk+.016),tactile,[0,1,0]);
  }
  for(const symbol of plan.symbols){
    const v0=symbol.kind==='sharrow'?0:.5,v1=v0+.5,c=Math.cos(symbol.yaw),s=Math.sin(symbol.yaw);
    const corner=(u,w)=>[symbol.x+u*c+w*s,Y.symbol,symbol.z-u*s+w*c];
    // Local +w is the direction of travel.
    symbols.quad(corner(-.55,-1),corner(.55,-1),corner(.55,1),corner(-.55,1),white,[0,1,0],[[0,v0],[1,v0],[1,v1],[0,v1]]);
  }
  const root=new THREE.Group();root.name='toronto:street-surfaces';
  const owned=[],leases=[];
  // Spec 0018: the painted textures are shared by every sector's surfaces.
  const shared=(name,size,make)=>{const lease=acquireTexture(name,size,make);leases.push(lease);return lease.texture;};
  const add=(batch,material,name,shape=drape)=>{
    owned.push(material);
    if(batch.empty)return;
    const flat=batch.geometry(),geometry=shape(flat);
    if(shape!==drape)flat.dispose();
    owned.push(geometry);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.receiveShadow=true;root.add(mesh);
    return geometry;
  };
  const offset={polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
  const road=add(asphalt,new THREE.MeshStandardMaterial({map:shared('asphalt',size,asphaltTexture),vertexColors:true,roughness:.93,...offset}),'toronto:asphalt');
  add(walks,new THREE.MeshStandardMaterial({map:shared('concrete',Math.min(512,size),concreteTexture),vertexColors:true,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'toronto:sidewalks');
  const paintStyle={vertexColors:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3};
  if(road&&(!paint.empty||!symbols.empty)){
    const projectPaint=roadPaintProjector(road);
    add(paint,new THREE.MeshStandardMaterial(paintStyle),'toronto:road-paint',projectPaint);
    add(symbols,new THREE.MeshStandardMaterial({...paintStyle,map:shared('road-symbols',0,()=>symbolTexture()),alphaTest:.5}),'toronto:road-symbols',projectPaint);
  }
  add(pads,new THREE.MeshStandardMaterial(paintStyle),'toronto:tactile-pads');
  // Kerb-and-flex-post separators of the Bloor bike tracks (cycleway:separation=kerb;flex_post).
  let separators=null,posts=null;
  if(plan.separators.length){
    const kerb=new THREE.BoxGeometry(1,.16,.32).translate(0,.08,0);
    separators=new THREE.InstancedMesh(kerb,new THREE.MeshStandardMaterial({color:0xb9b6ae,roughness:.9}),plan.separators.length);
    plan.separators.forEach((item,i)=>separators.setMatrixAt(i,place(item.x,Y.asphalt+groundY(item.x,item.z),item.z,item.yaw,[item.length,1,1])));
    separators.name='toronto:bike-separators';separators.receiveShadow=true;root.add(separators);owned.push(kerb,separators.material);
    if(quality!=='low'){
      const post=new Batch();
      post.add(new THREE.CylinderGeometry(.045,.05,.9,8).translate(0,.61,0),new THREE.Matrix4(),0xf2f2ee);
      post.add(new THREE.CylinderGeometry(.048,.048,.1,8).translate(0,.92,0),new THREE.Matrix4(),0x9aa0a6);
      const geometry=post.geometry();
      posts=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}),plan.posts.length);
      plan.posts.forEach((item,i)=>posts.setMatrixAt(i,place(item.x,Y.asphalt+groundY(item.x,item.z),item.z)));
      posts.name='toronto:flex-posts';posts.castShadow=quality==='high';root.add(posts);owned.push(geometry,posts.material);
    }
  }
  return {root,plan,stats:{asphaltTriangles:asphalt.triangles,walkTriangles:walks.triangles,lines:plan.lines.length,symbols:plan.symbols.length,
    separators:plan.separators.length,posts:plan.posts.length,greenPatches:plan.green.length,stopBars:plan.bars.length,tactilePads:plan.pads.length},
  dispose(){root.removeFromParent();for(const item of owned)item.dispose();for(const lease of leases)lease.release();}};
}

// ---------- Furniture at mapped nodes ----------
const near=(world,type)=>(world.city?.points??[]).filter(p=>p.type===type&&p.x>=world.bbox[0]&&p.x<=world.bbox[2]&&p.z>=world.bbox[1]&&p.z<=world.bbox[3]);

// Nearest car road direction and the side of it the point is on.
function roadFrame(point,world){
  let best=Infinity,frame={dx:1,dz:0,toward:[0,0]};
  for(const road of world.features.filter(isCarRoad))for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz||1;
    const t=Math.max(0,Math.min(1,((point[0]-a[0])*vx+(point[1]-a[1])*vz)/n));
    const q=[a[0]+vx*t,a[1]+vz*t],d=Math.hypot(q[0]-point[0],q[1]-point[1]);
    if(d<best){best=d;const l=Math.sqrt(n);frame={dx:vx/l,dz:vz/l,toward:[(q[0]-point[0])/(d||1),(q[1]-point[1])/(d||1)],distance:d,road};}
  }
  return frame;
}


// Spec 0076 (V10): trees planted elsewhere (the islands) that a bench must also keep its back to.
let extraTrees=[];
// Spec 0115: benches whose direction OSM gives (node id → compass bearing): on the edge of Riverdale Park they face the city, not the sidewalk.
const benchBearings=new Map();
export const setBenchBearings=list=>{benchBearings.clear();for(const [id,bearing] of list)benchBearings.set(id,bearing);};
export const setBenchTrees=list=>{extraTrees=list;};
// A bench faces the nearest walk or street (within 14 m); if a tree stands in front of it (within 5 m, ahead) it turns round, and
// with no walk about it faces away from the nearest tree (within 4.5 m), so the seat never looks at a trunk. Otherwise the nearest road.
function benchYaw(p,world,trees,yawToward){
  const bearing=benchBearings.get(p.osmId);
  if(bearing!==undefined)return yawToward([Math.sin(bearing*Math.PI/180),-Math.cos(bearing*Math.PI/180)]);
  const walks=world.features.filter(f=>f.kind==='path'&&f.points?.length>1);
  let best=Infinity,toward=null;
  for(const w of walks)for(let i=1;i<w.points.length;i++){
    const a=w.points[i-1],b=w.points[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.z-a[1])*vz)/n));
    const qx=a[0]+vx*t,qz=a[1]+vz*t,d=Math.hypot(qx-p.x,qz-p.z);
    if(d<best&&d>.2){best=d;toward=[(qx-p.x)/d,(qz-p.z)/d];}
  }
  let near=null,nearD=Infinity;
  for(const t of trees){const d=Math.hypot(t.x-p.x,t.z-p.z);if(d<nearD&&d>.05){nearD=d;near=t;}}
  if(toward&&best<=14){
    let yaw=yawToward(toward);
    for(const t of trees){
      const dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz);
      if(d<5&&d>.05&&(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d>.5){yaw+=Math.PI;break;}
    }
    return yaw;
  }
  if(near&&nearD<=4.5)return yawToward([(p.x-near.x)/nearD,(p.z-near.z)/nearD]);
  return yawToward(roadFrame([p.x,p.z],world).toward);
}

const TIM_CLEAR=8;
const TIM_PEOPLE=new Map(TIM_HORTONS_RESIDENTS.map(r=>[r.id,[r.x,r.z]]));
const TIM_DOORS=TIM_HORTONS_STORES.flatMap(t=>[[t.x,t.z],[t.x+t.nx*2.2,t.z+t.nz*2.2]]);
// `keepClear`: the gate → station walk; a mapped shelter that would stand on it is left out.
export function furniturePlan(world,streetPlan,canopies=[],keepClear=null,portalZones=[]){
  const yawToward=([tx,tz])=>Math.atan2(tx,tz); // local +Z toward the vector
  const underCanopy=p=>canopies.some(ring=>{
    let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>p[1])!==(bz>p[1])&&p[0]<(bx-ax)*(p[1]-az)/(bz-az)+ax)hit=!hit;}return hit;});
  const crosswalks=world.features.filter(f=>f.kind==='path'&&f.tags?.footway==='crossing');
  const stops=near(world,'bus_stop').map(stop=>{
    const frame=roadFrame([stop.x,stop.z],world);
    const yaw=yawToward(frame.toward),back=[stop.x-Math.sin(yaw)*1.2,stop.z-Math.cos(yaw)*1.2];
    const blocks=keepClear&&keepClear.some((p,i)=>i&&nearSegment(back,keepClear[i-1],p)<2.5);
    // Spec 0116: a stop (pole and shelter) that stands in the clear ground of a subway portal slides along the street until it is out of it.
    const along=Math.atan2(-frame.dz,frame.dx),ux=Math.cos(along),uz=-Math.sin(along);
    const footprint=(x,z)=>{const bx=x-Math.sin(yaw)*1.2,bz=z-Math.cos(yaw)*1.2;
      return [[x,z],...[-1.9,-.95,0,.95,1.9].flatMap(s=>[-.75,0,.75].map(t=>[bx+ux*s+Math.sin(yaw)*t,bz+uz*s+Math.cos(yaw)*t]))];};
    // Spec 0198: a stop keeps TIM_CLEAR metres from the door of a Tim Hortons and from the spot where the coffee is bought.
    const doors=TIM_DOORS.filter(d=>Math.hypot(d[0]-stop.x,d[1]-stop.z)<TIM_CLEAR+18);
    const timFree=(x,z)=>!doors.some(d=>footprint(x,z).some(q=>Math.hypot(q[0]-d[0],q[1]-d[1])<TIM_CLEAR-2));
    // A slid stop stays on the sidewalk: the same road, the same kerb offset, and clear of every crosswalk.
    const kerb=(x,z)=>{const f=roadFrame([x,z],world);return f.road===frame.road&&Math.abs(f.distance-frame.distance)<.6&&
      !crosswalks.some(c=>c.points.some((q,i)=>i&&nearSegment([x,z],c.points[i-1],q)<3.2));};
    let shift=0;
    const portalHit=(x,z)=>portalZones.length&&zoneHitAny(portalZones,footprint(x,z),.15);
    if(portalHit(stop.x,stop.z)||!timFree(stop.x,stop.z)){
      // First toward the person who sits by the shop (the stop keeps 2.6 m from them), then the other way.
      const shop=TIM_HORTONS_STORES.filter(t=>Math.hypot(t.x-stop.x,t.z-stop.z)<TIM_CLEAR+18).sort((p,q)=>Math.hypot(p.x-stop.x,p.z-stop.z)-Math.hypot(q.x-stop.x,q.z-stop.z))[0];
      const who=shop&&TIM_PEOPLE.get(shop.id);
      const away=who?Math.sign((who[0]-shop.x)*ux+(who[1]-shop.z)*uz)||1:doors.length?Math.sign((stop.x-doors[0][0])*ux+(stop.z-doors[0][1])*uz)||1:1;
      const peopleFree=(x,z)=>!who||footprint(x,z).every(q=>Math.hypot(q[0]-who[0],q[1]-who[1])>2.6);
      shift=[3,4.5,6,8,10,12,14,16].flatMap(m=>[m*away,-m*away]).find(s=>!portalHit(stop.x+ux*s,stop.z+uz*s)&&timFree(stop.x+ux*s,stop.z+uz*s)&&peopleFree(stop.x+ux*s,stop.z+uz*s)&&kerb(stop.x+ux*s,stop.z+uz*s));
    }
    const moved=shift!==undefined,sx=stop.x+ux*(shift??0),sz=stop.z+uz*(shift??0);
    const shelter=stop.tags.shelter==='yes'&&!underCanopy([stop.x,stop.z])&&!blocks&&moved;
    return {shelterMapped:stop.tags.shelter==='yes',id:'city-ttc-stop:'+stop.osmId,osmId:stop.osmId,x:moved?sx:stop.x,z:moved?sz:stop.z,yaw:yawToward(frame.toward),along:Math.atan2(-frame.dz,frame.dx),
      routes:(stop.tags.route_ref??'').split(';').filter(r=>/^\d+$/.test(r)),shelter};
  });
  // Spec 0076: a rack is turned along the nearest walk or street, and one that would stand on the walk's surface is left out (a mapped row
  // of racks used to run across a path).
  const walkLines=world.features.filter(f=>f.kind==='path'&&f.points?.length>1);
  const racks=near(world,'bicycle_parking').flatMap(p=>{
    let best=Infinity,dir=[1,0];
    for(const w of walkLines){
      const half=isCarRoad(w)?roadHalf(w):walkHalf(w);
      for(let i=1;i<w.points.length;i++){
        const a=w.points[i-1],q=w.points[i],vx=q[0]-a[0],vz=q[1]-a[1],n=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.z-a[1])*vz)/n));
        const d=Math.hypot(a[0]+vx*t-p.x,a[1]+vz*t-p.z)-half;
        if(d<best){best=d;const l=Math.sqrt(n);dir=[vx/l,vz/l];}
      }
    }
    if(best<.7)return [];
    return [{id:'city-rack:'+p.osmId,osmId:p.osmId,x:p.x,z:p.z,yaw:Math.atan2(-dir[1],dir[0])}];
  });
  const benchTrees=[...near(world,'tree'),...woodTrees(world),...extraTrees];
  const benches=near(world,'bench').map(p=>({id:'city-bench:'+p.osmId,osmId:p.osmId,x:p.x,z:p.z,yaw:benchYaw(p,world,benchTrees,yawToward)}));
  const clear=({x,z},r)=>!portalZones.length||!zoneHit(portalZones,[x,z],r);
  const bins=near(world,'bin').map(p=>({id:'city-bin:'+p.osmId,osmId:p.osmId,x:p.x,z:p.z,yaw:yawToward(roadFrame([p.x,p.z],world).toward)}));
  const postBoxes=near(world,'post_box').map(p=>({id:'city-post-box:'+p.osmId,osmId:p.osmId,x:p.x,z:p.z,yaw:yawToward(roadFrame([p.x,p.z],world).toward)}));
  // Vehicle signal poles carry a mast arm over the road toward its centreline.
  const signals=streetPlan.poles.map(pole=>{
    const frame=roadFrame([pole.x,pole.z],world);
    return {...pole,armYaw:yawToward(frame.toward),arm:pole.vehicle?Math.min(6,Math.max(3,frame.distance)):0,roadYaw:Math.atan2(frame.dx,frame.dz)};
  });
  return {stops,racks:racks.filter(p=>clear(p,.4)),benches:benches.filter(p=>clear(p,1)),bins:bins.filter(p=>clear(p,.5)),postBoxes:postBoxes.filter(p=>clear(p,.5)),signals};
}

// Solid parts, never wider than the drawn object.
export function furnitureObstacles(plan){
  return [
    ...plan.stops.map(s=>({id:s.id,sector:'city-streets',kind:'pole',x:s.x,z:s.z,radius:.07,height:3})),
    ...plan.stops.filter(s=>s.shelter).map(s=>({id:s.id+':shelter',sector:'city-streets',kind:'shelter',x:s.x+Math.sin(s.yaw)*-1.2,z:s.z+Math.cos(s.yaw)*-1.2,yaw:s.along,halfX:1.9,halfZ:.75,height:2.5})),
    ...plan.racks.map(r=>({id:r.id,sector:'city-streets',kind:'pole',x:r.x,z:r.z,radius:.06,height:1})),
    ...plan.postBoxes.map(p=>({id:p.id,sector:'city-streets',kind:'post-box',x:p.x,z:p.z,radius:.3,height:1.3})),
    ...plan.bins.map(b=>({id:b.id,sector:'city-streets',kind:'bin',x:b.x,z:b.z,radius:.3,height:1.1})),
  ];
}

function signAtlas(stops){
  const rows=Math.max(1,stops.length),[element,ctx]=canvas(256,256*rows);
  stops.forEach((stop,i)=>{
    const y=i*256;
    ctx.fillStyle='#f4f2ec';ctx.fillRect(0,y,256,256);
    ctx.fillStyle='#d5242b';ctx.fillRect(10,y+10,236,120);
    ctx.fillStyle='#fff';ctx.font='bold 74px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TTC',128,y+72);
    ctx.fillStyle='#1d1d1f';ctx.font='bold 40px Arial, sans-serif';ctx.fillText(stop.routes.slice(0,3).join('  ')||'STOP',128,y+170);
    ctx.font='22px Arial, sans-serif';ctx.fillText('BUS STOP',128,y+222);
  });
  return canvasTexture(element,{repeat:false});
}

export function buildStreetFurniture(world,plan,quality='high'){
  const body=new Batch(),glow=new Batch(),signs=new Batch(),glass=new Batch(),lens=new LensBatch(),halos=[];
  const crossings=signalRegistry(); // spec 0196: the heads read the crossing they stand at
  const box=new THREE.BoxGeometry(1,1,1),seg=quality==='low'?6:10,disc=new THREE.CircleGeometry(1,8),plane=new THREE.PlaneGeometry(1,1);
  const cyl=new THREE.CylinderGeometry(1,1,1,seg).translate(0,.5,0);
  const taper=new THREE.CylinderGeometry(.6,1,1,seg).translate(0,.5,0);
  const ring=new THREE.TorusGeometry(.26,.025,6,18);
  const YELLOW=0xe7b928,BLACK=0x1d1e1f,GREY=0x8f8f8a,STEEL=0x9ea3a5,CONCRETE=0xa9a69e;
  const at=(group,lx,ly,lz)=>{
    const c=Math.cos(group.yaw),s=Math.sin(group.yaw);
    return [group.x+lx*c+lz*s,ly,group.z-lx*s+lz*c];
  };
  const piece=(group,geometry,[lx,ly,lz],scale,color,batch=body,yaw=0,pitch=0,roll=0)=>{
    const [x,y,z]=at(group,lx,ly,lz);batch.add(geometry,place(x,y+groundY(group.x,group.z),z,group.yaw+yaw,scale,pitch,roll),color);
  };
  // Toronto signals: yellow housings, black backplates with a yellow border, on grey steel poles.
  // A lit lens of a crossing (spec 0196): its own disc, a hair in front of the dark one, shown by the shader while its group has that colour.
  const lensPiece=(group,geometry,[lx,ly,lz],scale,kind,crossing,grp,yaw=0)=>{
    const [x,y,z]=at(group,lx,ly,lz);lens.addLens(geometry,place(x,y+groundY(group.x,group.z),z,group.yaw+yaw,scale),kind,crossing,grp);
  };
  const head=(group,[lx,ly,lz],yaw=0,crossing=null,grp=0)=>{
    piece(group,box,[lx,ly,lz],[.62,1.32,.06],YELLOW,body,yaw);
    piece(group,box,[lx,ly,lz+.01],[.52,1.22,.07],BLACK,body,yaw);
    piece(group,box,[lx,ly,lz+.14],[.34,1.02,.26],YELLOW,body,yaw);
    const c=Math.cos(yaw),s=Math.sin(yaw);
    [['red',.34],['amber',0],['green',-.34]].forEach(([name,dy])=>{
      // A head outside every mapped crossing keeps its old green lens.
      const lit=!crossing&&name==='green';
      piece(group,cyl,[lx+.29*s,ly+dy,lz+.29*c],[.12,.05,.12],lit?0x39e07c:0x2a2a28,lit?glow:body,yaw,Math.PI/2);
      if(crossing)lensPiece(group,disc,[lx+.345*s,ly+dy,lz+.345*c],[.115,.115,1],name,crossing,grp,yaw);
    });
  };
  for(const signal of plan.signals){
    const height=signal.vehicle?6.4:3.4,g={x:signal.x,z:signal.z,yaw:signal.yaw};
    piece(g,taper,[0,0,0],[.12,height,.12],GREY);
    piece(g,cyl,[0,0,0],[.2,.25,.2],GREY);
    // Pedestrian head across the crosswalk: the orange hand above, the white walker below. At a mapped crossing they follow its cycle (walk while the traffic
    // that runs the way she walks has green, the hand flashes on amber, solid after); elsewhere the hand stays lit.
    const crossing=crossings.near(signal.x,signal.z,45);
    piece(g,box,[0,2.6,.2],[.42,.78,.3],YELLOW);
    if(crossing){
      const walk=crossings.groupOf(crossing,Math.sin(signal.yaw),Math.cos(signal.yaw));
      piece(g,box,[0,2.78,.36],[.3,.3,.02],0x2b2b2b);piece(g,box,[0,2.42,.36],[.3,.3,.02],0x2b2b2b);
      lensPiece(g,plane,[0,2.78,.375],[.26,.26,1],'hand',crossing,walk);
      lensPiece(g,plane,[0,2.42,.375],[.26,.26,1],'walk',crossing,walk);
    }else{
      piece(g,box,[0,2.78,.36],[.3,.3,.02],0xff7a1a,glow);
      piece(g,box,[0,2.42,.36],[.3,.3,.02],0x2b2b2b);
    }
    piece(g,box,[0,3.0,.08],[.06,.06,.25],GREY);
    if(signal.vehicle){
      // Mast arm over the road, two heads facing oncoming traffic.
      const arm={x:signal.x,z:signal.z,yaw:signal.armYaw};
      piece(arm,box,[0,6.1,signal.arm/2],[.14,.14,signal.arm],GREY);
      piece(arm,box,[0,5.6,signal.arm*.25],[.05,1,.05],GREY,body,0,0,0);
      const face=signal.roadYaw-signal.armYaw,grp=crossing?crossings.groupOf(crossing,Math.sin(signal.roadYaw),Math.cos(signal.roadYaw)):0;
      // Spec 0203: a head faces one way of the street, so each one has another at its back for the traffic coming the other way (the same light:
      // both ways of a street are one group), a little behind so the two backplates never share a plane.
      const both=(parent,[lx,ly,lz])=>{
        head(parent,[lx,ly,lz],face,crossing,grp);
        head(parent,[lx-.08*Math.sin(face),ly,lz-.08*Math.cos(face)],face+Math.PI,crossing,grp);
      };
      for(const t of [.55,.92])both(arm,[0,5.35,signal.arm*t]);
      both(g,[0,4.3,-.25]);
    }
  }
  for(const p of plan.lamps??[]){
    // Concrete davit pole with a cobra-head luminaire over the street.
    const g={x:p.x,z:p.z,yaw:p.yaw};
    piece(g,taper,[0,0,0],[.15,8.2,.15],CONCRETE);
    piece(g,box,[0,8.05,-.55],[.09,.09,1.3],CONCRETE,body,0,-.25);
    piece(g,box,[0,8.25,-1.6],[.09,.09,1.1],CONCRETE,body,0,.05);
    piece(g,box,[0,8.2,-2.35],[.36,.16,.78],0x8b8e8f);
    piece(g,box,[0,8.1,-2.35],[.26,.03,.56],0xfff1cf,glow);
    halos.push(...at(g,0,8.0,-2.35).map((v,i)=>i===1?v+groundY(g.x,g.z):v)); // spec 0153
  }
  for(const dock of plan.docks??[]){
    const g={x:dock.x,z:dock.z,yaw:dock.yaw},span=dock.count*.72;
    piece(g,box,[0,.04,0],[span+.6,.08,.7],0x6f726f);
    piece(g,box,[span/2+.35,.95,0],[.42,1.9,.36],0x2f3533);
    piece(g,box,[span/2+.35,1.45,.19],[.32,.5,.02],0x9ad2ff,glow);
    for(let i=0;i<dock.count;i++){
      const x=-span/2+.36+i*.72;
      piece(g,box,[x,.45,-.25],[.1,.8,.12],0x2f3533);
      if(quality==='low'||i%5===3)continue;
      // Bike: two wheels and a frame, Bike Share Toronto green-and-black.
      for(const dz of [-.45,.5])piece(g,ring,[x,.34,dz+.2],[1.3,1.3,1.3],0x1b1c1c,body,Math.PI/2);
      piece(g,box,[x,.62,.22],[.05,.05,.9],0x3d8b4a,body,0,.25);
      piece(g,box,[x,.92,-.18],[.42,.04,.05],0x202020);
    }
  }
  const stopAtlas=plan.stops.length?signAtlas(plan.stops):null;
  plan.stops.forEach((stop,i)=>{
    const g={x:stop.x,z:stop.z,yaw:stop.yaw};
    piece(g,cyl,[0,0,0],[.045,3,.045],GREY);
    // Double-sided flag sign facing along the road.
    const v0=1-(i+1)/plan.stops.length,v1=1-i/plan.stops.length;
    for(const side of [1,-1]){
      const c=Math.cos(stop.along),s=Math.sin(stop.along),[px,,pz]=at(g,0,0,0),o=.03*side;
      const corner=(u,v)=>[px+u*c+o*s,v+groundY(stop.x,stop.z),pz-u*s+o*c];
      const a=corner(.05,2.35),b=corner(.55,2.35),cc=corner(.55,2.95),d=corner(.05,2.95);
      signs.quad(side>0?a:b,side>0?b:a,side>0?cc:d,side>0?d:cc,0xffffff,[s*side,0,c*side],[[0,v0],[1,v0],[1,v1],[0,v1]]);
    }
    if(stop.shelter){
      // Glass shelter set back from the kerb, with an advertising light box at one end.
      const back={x:stop.x+Math.sin(stop.yaw)*-1.2,z:stop.z+Math.cos(stop.yaw)*-1.2,yaw:stop.along};
      for(const [lx,lz] of [[-1.8,-.7],[1.8,-.7],[-1.8,.7],[1.8,.7]])piece(back,box,[lx,1.2,lz],[.07,2.4,.07],0x3a3d3f);
      piece(back,box,[0,2.45,0],[3.9,.1,1.7],0x3a3d3f);
      piece(back,box,[0,1.3,-.7],[3.5,1.9,.03],0xb9d3dc,glass);
      piece(back,box,[-1.8,1.3,0],[.03,1.9,1.3],0xb9d3dc,glass);
      piece(back,box,[1.8,1.3,0],[.12,1.9,1.3],0xf1ead8,glow);
      piece(back,box,[0,.45,-.45],[2.2,.06,.4],0x5a4a3a);
    }
  });
  for(const r of plan.racks){
    const g={x:r.x,z:r.z,yaw:r.yaw};
    piece(g,cyl,[0,0,0],[.04,.95,.04],STEEL);piece(g,ring,[0,.72,0],[1,1,1],STEEL);
  }
  for(const b of plan.benches){
    const g={x:b.x,z:b.z,yaw:b.yaw};
    for(const lx of [-.75,.75])piece(g,box,[lx,.22,0],[.06,.44,.5],0x2c2f30);
    for(let k=0;k<3;k++)piece(g,box,[0,.46,-.16+k*.16],[1.8,.04,.12],0x8a6a46);
    for(let k=0;k<2;k++)piece(g,box,[0,.65+k*.16,-.27],[1.8,.11,.04],0x8a6a46);
  }
  for(const b of plan.bins){
    // Toronto street bin: dark body with litter, recycling and organics openings.
    const g={x:b.x,z:b.z,yaw:b.yaw};
    piece(g,box,[0,.5,0],[.74,1.0,.46],0x5e6568);
    piece(g,box,[0,1.03,0],[.78,.06,.5],0x6d7476);
    [0xbfc2c0,0x2d6bb0,0x3e8a4a].forEach((c,k)=>piece(g,box,[-.23+k*.23,.82,.235],[.18,.09,.02],c));
  }
  for(const p of plan.postBoxes){
    const g={x:p.x,z:p.z,yaw:p.yaw};
    piece(g,box,[0,.6,0],[.5,1.2,.45],0xc8202a);piece(g,cyl,[0,1.2,0],[.25,.04,.25],0xc8202a);
    piece(g,box,[0,1.0,.23],[.3,.04,.02],0x1d1d1d);
  }
  for(const g of [box,cyl,taper,ring,disc,plane])g.dispose();
  const root=new THREE.Group();root.name='toronto:street-furniture';
  const owned=[];
  const add=(batch,material,name,shadow)=>{
    owned.push(material);if(material.map)owned.push(material.map);
    if(batch.empty)return;
    const geometry=batch.geometry();owned.push(geometry);
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.castShadow=shadow&&quality==='high';mesh.receiveShadow=true;root.add(mesh);
  };
  add(body,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.15}),'toronto:furniture',true);
  // Lenses and light boxes glow in their own vertex colour.
  const glowMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.4});
  glowMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance+=vColor.rgb*(.85+facadeNightBoost*1.5);').replace('void main()','uniform float facadeNightBoost;\nvoid main()');
    shader.uniforms.facadeNightBoost=night.amount; // spec 0153: street lights burn brighter after dark
  };
  glowMaterial.customProgramCacheKey=()=>'toronto-glow-night';
  add(glow,glowMaterial,'toronto:lights',false);
  const lampGlow=lampHalos(halos,{size:1.9,name:'toronto:lamp-halos'}); // spec 0153: a soft halo at every street lamp, only visible after dark
  if(lampGlow){root.add(lampGlow);owned.push(lampGlow.geometry);}
  // Spec 0196: every lit lens of the sector in one mesh and one shared material; the shader reads the game clock (src/signal-lenses.js).
  if(!lens.empty){const geometry=lens.geometry();owned.push(geometry);const mesh=new THREE.Mesh(geometry,lensMaterial());mesh.name='toronto:signal-lenses';mesh.frustumCulled=true;root.add(mesh);}
  if(stopAtlas)add(signs,new THREE.MeshStandardMaterial({map:stopAtlas,roughness:.5,vertexColors:true}),'toronto:ttc-signs',false);
  add(glass,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.32,roughness:.1,metalness:.1,depthWrite:false}),'toronto:shelter-glass',false);
  return {root,dispose(){root.removeFromParent();for(const item of owned)item.dispose();},
    stats:{signals:plan.signals.length,lenses:lens.triangles,lamps:(plan.lamps??[]).length,stops:plan.stops.length,shelters:plan.stops.filter(s=>s.shelter).length,
      racks:plan.racks.length,benches:plan.benches.length,bins:plan.bins.length,postBoxes:plan.postBoxes.length,drawCalls:root.children.length}};
}

// Mapped trees outside the park models: conifers where OSM says needleleaved.
// Trees inside areas OSM maps as natural=wood (iteration 2): a jittered grid inside the
// outline, clear of paths and roads. Placement inside the wood is illustrative; the wood is not.
export function woodTrees(world,quality='high'){
  const spacing=quality==='low'?10:7,trees=[];
  const ways=world.features.filter(f=>f.kind==='path');
  const inside=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,zi]=ring[i],[xj,zj]=ring[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)hit=!hit;}return hit;};
  for(const wood of world.features.filter(f=>f.kind==='green'&&f.tags?.natural==='wood')){
    const rand=seeded(Number(wood.osmId)%100000+11),xs=wood.points.map(p=>p[0]),zs=wood.points.map(p=>p[1]);
    for(let x=Math.min(...xs)+spacing/2;x<Math.max(...xs);x+=spacing)for(let z=Math.min(...zs)+spacing/2;z<Math.max(...zs);z+=spacing){
      const p=[x+(rand()-.5)*spacing*.7,z+(rand()-.5)*spacing*.7];
      if(!inside(p,wood.points))continue;
      if(ways.some(w=>w.points.some((q,i)=>i&&nearSegment(p,w.points[i-1],q)<(isCarRoad(w)?roadHalf(w):walkHalf(w))+1.8)))continue;
      const [w,n,e,s]=world.bbox;if(p[0]<w+1||p[0]>e-1||p[1]<n+1||p[1]>s-1)continue;
      trees.push({osmId:Number(wood.osmId)*1000+trees.length,wood:wood.osmId,x:p[0],z:p[1],tags:{leaf_type:rand()<.15?'needleleaved':'broadleaved'}});
    }
  }
  return trees;
}

export function buildMappedTrees(trees,quality='high'){
  const batch=new Batch(),seg=quality==='low'?6:9;
  const cone=new THREE.ConeGeometry(1,1,seg).translate(0,.5,0),trunk=new THREE.CylinderGeometry(.7,1,1,6).translate(0,.5,0);
  const crown=new THREE.IcosahedronGeometry(1,1);
  for(const tree of trees){
    const rand=seeded(Number(tree.osmId)%100000+3),h=7+rand()*3;
    batch.add(trunk,place(tree.x,0,tree.z,0,[.2,h*.3,.2]),0x5b4634);
    if(tree.tags?.leaf_type==='needleleaved'){
      for(let k=0;k<4;k++){const r=(1.9-k*.4)*(.9+rand()*.2);batch.add(cone,place(tree.x,h*.18+k*h*.18,tree.z,rand()*6,[r,h*.34,r]),new THREE.Color(0x2e4a32).multiplyScalar(.9+k*.06));}
    }else{
      for(let k=0;k<3;k++)batch.add(crown,place(tree.x+(rand()-.5)*1.6,h*.62+rand()*1.2,tree.z+(rand()-.5)*1.6,rand()*6,[2.2+rand(),1.8+rand()*.6,2.2+rand()]),new THREE.Color(0x5d7a3c).multiplyScalar(.85+rand()*.25));
    }
  }
  for(const g of [cone,trunk,crown])g.dispose();
  const geometry=batch.geometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,flatShading:true});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='toronto:mapped-trees';mesh.castShadow=quality==='high';mesh.receiveShadow=true;
  return {root:mesh,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
