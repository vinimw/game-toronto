// Kerb returns at street corners (docs/specs/0018, iteration "esquinas e calçadas").
// Where car roads meet, OSM gives only centrelines: the asphalt ribbons overlap at the
// junction and leave a square grass wedge between each pair of neighbouring arms, and the
// kerbs simply stop. Each corner gets a circular kerb return tangent to both road edges;
// the asphalt fills the corner up to that curve. Radii are illustrative (Toronto corners
// are roughly 3–5 m on local streets, larger on arterials); OSM does not map them.
import {nearSegment} from './geo.js';
import {createGridIndex} from './spatial-index.js';

const CAR=new Set(['primary','secondary','tertiary','residential','unclassified','service']);
const MAJOR=new Set(['primary','secondary','tertiary']);
const key=([x,z])=>`${Math.round(x*20)},${Math.round(z*20)}`;

function cornerRadius(a,b){
  const kinds=[a.tags?.highway,b.tags?.highway];
  if(kinds.includes('service'))return 2.5;
  return kinds.every(kind=>MAJOR.has(kind))?6:4;
}

// Unit direction leaving the vertex along the polyline, sampled 3 m out so a tiny first
// segment does not decide it; `room` is how far the polyline runs (up to 30 m), and the
// tangent fit below shrinks a curve that would leave the road edge where it bends.
function arm(points,index,step){
  const start=points[index];let length=0,end=start,u=null;
  for(let i=index+step;i>=0&&i<points.length;i+=step){
    const p=points[i];length+=Math.hypot(p[0]-end[0],p[1]-end[1]);end=p;
    if(!u&&length>=3){const dx=end[0]-start[0],dz=end[1]-start[1],l=Math.hypot(dx,dz);if(l>=.5)u=[dx/l,dz/l];}
    if(length>=30)break;
  }
  if(!u){const dx=end[0]-start[0],dz=end[1]-start[1],l=Math.hypot(dx,dz);if(l<.5)return null;u=[dx/l,dz/l];}
  return {u,room:length};
}

const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];

export function cornerPlan(world,{half,accept=()=>true}={}){
  const roads=world.features.filter(f=>f.kind==='path'&&CAR.has(f.tags?.highway)&&f.tags?.service!=='parking_aisle'&&
    f.tags?.area!=='yes'&&accept(f));
  const vertices=new Map();
  for(const road of roads)road.points.forEach((point,index)=>{
    const k=key(point);if(!vertices.has(k))vertices.set(k,{point,arms:[]});
    const entry=vertices.get(k);
    for(const step of [-1,1]){
      const a=arm(road.points,index,step);
      if(a)entry.arms.push({road,half:half(road),...a,angle:Math.atan2(a.u[1],a.u[0])});
    }
  });
  const corners=[];
  for(const {point:apex,arms} of vertices.values()){
    if(arms.length<3)continue;
    arms.sort((a,b)=>a.angle-b.angle);
    for(let i=0;i<arms.length;i++){
      const a=arms[i],b=arms[(i+1)%arms.length];
      // Counter-clockwise (in x/z) sweep from a to b: the corner wedge between them.
      let sweep=b.angle-a.angle;if(sweep<=0)sweep+=Math.PI*2;
      if(sweep<Math.PI*.2||sweep>Math.PI*.85)continue;
      // Road edges facing the wedge: a's edge is on b's side, b's edge on a's side.
      const na=[-a.u[1],a.u[0]],nb=[b.u[1],-b.u[0]];
      const pa=[apex[0]+na[0]*a.half,apex[1]+na[1]*a.half],pb=[apex[0]+nb[0]*b.half,apex[1]+nb[1]*b.half];
      const denom=cross(a.u,b.u);if(Math.abs(denom)<1e-3)continue;
      const d=[pb[0]-pa[0],pb[1]-pa[1]],s=cross(d,b.u)/denom;
      const corner=[pa[0]+a.u[0]*s,pa[1]+a.u[1]*s];
      let radius=cornerRadius(a.road,b.road);
      const tangent=r=>r/Math.tan(sweep/2);
      // The curve must end on each arm before it bends away or reaches its far end.
      const along=t=>Math.hypot(corner[0]+a.u[0]*t-apex[0],corner[1]+a.u[1]*t-apex[1]);
      while(radius>1&&(along(tangent(radius))>a.room-.5||along(tangent(radius))>b.room-.5))radius-=.5;
      if(radius<=1)continue;
      // Where the arm bends right after the junction the curve would not meet its edge: shrink it.
      const gap=(point,item)=>Math.abs(Math.min(...item.road.points.slice(1).map((q,k)=>nearSegment(point,item.road.points[k],q)))-item.half);
      const fits=r=>{const t=tangent(r);return gap([corner[0]+a.u[0]*t,corner[1]+a.u[1]*t],a)<.3&&gap([corner[0]+b.u[0]*t,corner[1]+b.u[1]*t],b)<.3;};
      while(radius>1&&!fits(radius))radius-=.5;
      if(radius<=1)continue;
      const t=tangent(radius);
      const ta=[corner[0]+a.u[0]*t,corner[1]+a.u[1]*t],tb=[corner[0]+b.u[0]*t,corner[1]+b.u[1]*t];
      const bis=[a.u[0]+b.u[0],a.u[1]+b.u[1]],bl=Math.hypot(...bis);
      const far=radius/Math.sin(sweep/2);
      const center=[corner[0]+bis[0]/bl*far,corner[1]+bis[1]/bl*far];
      const from=Math.atan2(ta[1]-center[1],ta[0]-center[0]),to=Math.atan2(tb[1]-center[1],tb[0]-center[0]);
      let span=to-from;while(span>Math.PI)span-=Math.PI*2;while(span<-Math.PI)span+=Math.PI*2;
      const steps=Math.max(3,Math.ceil(Math.abs(span)*radius/.6)),arc=[];
      for(let k=0;k<=steps;k++){const angle=from+span*k/steps;arc.push([center[0]+Math.cos(angle)*radius,center[1]+Math.sin(angle)*radius]);}
      corners.push({id:`corner:${a.road.osmId}:${b.road.osmId}:${key(apex)}`,apex,corner,center,radius,ta,tb,arc,
        roads:[a.road.osmId,b.road.osmId]});
    }
  }
  // A driveway or another street inside the curve: leave that corner as mapped.
  const halves=new Map(roads.map(r=>[r,half(r)]));
  const roadIndex=createGridIndex(roads,r=>{const xs=r.points.map(p=>p[0]),zs=r.points.map(p=>p[1]),h=halves.get(r)+.5;
    return [Math.min(...xs)-h,Math.min(...zs)-h,Math.max(...xs)+h,Math.max(...zs)+h];});
  const crossed=c=>c.arc.slice(1,-1).some(p=>roadIndex.near(p).some(i=>{const r=roads[i];
    return r.points.some((q,k)=>k&&nearSegment(p,r.points[k-1],q)<halves.get(r)-.3);}));
  for(let i=corners.length-1;i>=0;i--)if(crossed(corners[i]))corners.splice(i,1);
  const index=createGridIndex(corners,c=>{const xs=[c.corner[0],c.ta[0],c.tb[0],c.center[0]],zs=[c.corner[1],c.ta[1],c.tb[1],c.center[1]];
    return [Math.min(...xs)-.5,Math.min(...zs)-.5,Math.max(...xs)+.5,Math.max(...zs)+.5];});
  // Spec 0019: a streamed sector sees the streets 30 m around it, so a corner can be found by two
  // sectors. It is drawn only by the one holding its apex (`world.cornerArea`); all of them still
  // trim the straight kerbs.
  const area=world.cornerArea;
  const drawn=area?corners.filter(c=>c.apex[0]>=area[0]&&c.apex[0]<area[2]&&c.apex[1]>=area[1]&&c.apex[1]<area[3]):corners;
  return {
    corners:drawn,
    // A road-edge point between a corner's apex and its tangent point: the curve replaces it.
    trims(point){return index.near(point,.5).some(i=>{const c=corners[i];
      return nearSegment(point,c.corner,c.ta)<.35||nearSegment(point,c.corner,c.tb)<.35;});},
  };
}
