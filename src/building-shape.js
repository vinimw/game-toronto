// Footprint analysis used to infer roof shapes for generic OSM buildings.
// Everything here is an illustrative inference: OSM rarely tags roof shape.
// Points are local metres: x east, z south. Pure functions, no THREE import.

export function signedArea(ring){
  let sum=0;
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    sum+=x*v-u*z;
  }
  return sum/2;
}

// Drops a duplicated closing vertex and repeated points, and returns the ring
// with positive signed area (so the outward wall normal is (dz,-dx)).
export function normalizeRing(points){
  const ring=[];
  for(const point of points){
    const last=ring[ring.length-1];
    if(!last||Math.hypot(point[0]-last[0],point[1]-last[1])>1e-6)ring.push([point[0],point[1]]);
  }
  if(ring.length>1&&Math.hypot(ring[0][0]-ring[ring.length-1][0],ring[0][1]-ring[ring.length-1][1])<=1e-6)ring.pop();
  if(ring.length<3)return null;
  return signedArea(ring)<0?ring.reverse():ring;
}

export function centroid(ring){
  let area=0,cx=0,cz=0;
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length],cross=x*v-u*z;
    area+=cross;cx+=(x+u)*cross;cz+=(z+v)*cross;
  }
  if(Math.abs(area)<1e-9){
    return [ring.reduce((n,p)=>n+p[0],0)/ring.length,ring.reduce((n,p)=>n+p[1],0)/ring.length];
  }
  return [cx/(3*area),cz/(3*area)];
}

// Minimum-area oriented rectangle: the best fit among the footprint's edge
// directions. `u` is the long axis. `fill` is footprint area / rectangle area.
export function orientedRect(ring){
  const area=Math.abs(signedArea(ring));
  let best=null;
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[nx,nz]=ring[(i+1)%ring.length];
    const length=Math.hypot(nx-x,nz-z);
    if(length<1e-6)continue;
    const ux=(nx-x)/length,uz=(nz-z)/length,vx=-uz,vz=ux;
    let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
    for(const [px,pz] of ring){
      const a=px*ux+pz*uz,b=px*vx+pz*vz;
      if(a<minU)minU=a;if(a>maxU)maxU=a;if(b<minV)minV=b;if(b>maxV)maxV=b;
    }
    const rectArea=(maxU-minU)*(maxV-minV);
    if(!best||rectArea<best.rectArea)best={rectArea,ux,uz,vx,vz,minU,maxU,minV,maxV};
  }
  if(!best||best.rectArea<1e-6)return null;
  let {ux,uz,vx,vz}=best;
  let halfU=(best.maxU-best.minU)/2,halfV=(best.maxV-best.minV)/2;
  const midU=(best.maxU+best.minU)/2,midV=(best.maxV+best.minV)/2;
  // The centre is expressed in world coordinates, so swapping axes below does not move it.
  const cx=midU*ux+midV*vx,cz=midU*uz+midV*vz;
  if(halfV>halfU){
    [ux,uz,vx,vz]=[vx,vz,-ux,-uz];
    [halfU,halfV]=[halfV,halfU];
  }
  return {cx,cz,ux,uz,vx,vz,a:halfU,b:halfV,area:best.rectArea,fill:area/best.rectArea};
}

// True when every edge is visible from `point` (point lies in the kernel).
export function isStarShaped(ring,point){
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    if((u-x)*(point[1]-z)-(v-z)*(point[0]-x)<-1e-6)return false;
  }
  return true;
}

const houseLike=new Set(['house','detached','semidetached_house','terrace','bungalow','residential','cabin','yes']);
const flatTypes=new Set(['apartments','retail','commercial','industrial','office','hospital','school','university','garage','garages','carport','shed','service','greenhouse','warehouse','public','civic']);
const roofShapes={gabled:'gable',hipped:'hip',pyramidal:'pyramid',flat:'flat',skillion:'flat',half_hipped:'hip',gambrel:'gable',mansard:'hip'};
// A roof laid over the oriented rectangle must not hang far over a missing corner.
export const roofFillThreshold=.92;
export const roofMaxMissingArea=6;

// Deterministic roof choice. `rand` is a seeded generator in [0,1).
export function chooseRoof(tags={},ring,rect,rand){
  const mapped=roofShapes[tags['roof:shape']];
  const type=tags.building??'yes';
  const area=Math.abs(signedArea(ring));
  const rectangular=Boolean(rect)&&rect.fill>=roofFillThreshold&&rect.area*(1-rect.fill)<=roofMaxMissingArea&&rect.b>=1.2&&rect.a<=45;
  const c=centroid(ring);
  const star=isStarShaped(ring,c);
  let kind;
  if(mapped==='flat')kind='flat';
  else if(mapped&&(mapped==='pyramid'?star:rectangular))kind=mapped;
  else if(flatTypes.has(type)||(type==='yes'&&area>260)||area>420)kind='flat';
  else if(houseLike.has(type)||area<=420){
    if(rectangular)kind=rand()<.62?'gable':'hip';
    else if(star&&area<=260)kind='pyramid';
    else kind='flat';
  }else kind='flat';
  return {kind,rectangular,star,centroid:c};
}
