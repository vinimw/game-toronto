// Spec 0206: the island inside Spadina Crescent (Daniels Building, the old Knox College, and its lawns) is levelled.
// The HRDEM there holds 2 to 3 m of humps and pits (steps, retaining walls, trees' leftovers) that an 8 m grid turns into a hill:
// the stone building sat half buried and its paths ran up the slope and stopped. The ground inside the loop takes one plane, fitted to the
// ring road itself (already regraded), so building, lawns and paths meet the street at its own height.
// Local metres: x east, z south (negative z is north).
export const CRESCENT_RING=[
  [5177,-748],[5167,-749],[5151,-753],[5137,-762],[5124,-774],[5115,-788],[5111,-800],[5109,-812],[5109,-828],[5113,-843],[5121,-857],[5131,-870],[5137,-875],
  [5145,-879],[5158,-885],[5167,-887],[5181,-887],[5195,-885],[5210,-878],[5224,-868],[5235,-856],[5242,-841],[5246,-826],[5246,-806],[5241,-791],[5233,-777],[5223,-766],[5217,-761]];
// Keep the carriageway, its parking lane and the walks alone, then ease into the plane over `margin` metres.
export const CRESCENT_INSET=11,CRESCENT_MARGIN=10;

const segmentDistance=([x,z],[ax,az],[bx,bz])=>{const vx=bx-ax,vz=bz-az,L2=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/L2));return Math.hypot(ax+vx*t-x,az+vz*t-z);};
const inside=([x,z],ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,zi]=ring[i],[xj,zj]=ring[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
const edgeDistance=(p,ring)=>{let d=Infinity;for(let i=0;i<ring.length;i++)d=Math.min(d,segmentDistance(p,ring[i],ring[(i+1)%ring.length]));return d;};

// Least-squares plane h = a + b*x + c*z through the ground on the ring (centred on its mean, so the system stays well conditioned).
export function crescentPlane(at,ring=CRESCENT_RING){
  const samples=[];
  for(let i=0;i<ring.length;i++){const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length],n=Math.max(1,Math.round(Math.hypot(bx-ax,bz-az)/4));
    if(i===ring.length-1)continue; // the closing edge is not a street
    for(let k=0;k<n;k++){const x=ax+(bx-ax)*k/n,z=az+(bz-az)*k/n;samples.push([x,z,at(x,z)]);}}
  const n=samples.length,mx=samples.reduce((s,p)=>s+p[0],0)/n,mz=samples.reduce((s,p)=>s+p[1],0)/n,mh=samples.reduce((s,p)=>s+p[2],0)/n;
  let sxx=0,sxz=0,szz=0,sxh=0,szh=0;
  for(const [x,z,h] of samples){const u=x-mx,v=z-mz,w=h-mh;sxx+=u*u;sxz+=u*v;szz+=v*v;sxh+=u*w;szh+=v*w;}
  const det=sxx*szz-sxz*sxz||1,b=(sxh*szz-szh*sxz)/det,c=(szh*sxx-sxh*sxz)/det;
  return {x0:mx,z0:mz,h0:mh,sx:b,sz:c,at:(x,z)=>mh+b*(x-mx)+c*(z-mz)};
}

export function levelCrescent(terrain,data,{ring=CRESCENT_RING,inset=CRESCENT_INSET,margin=CRESCENT_MARGIN}={}){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0,plane=crescentPlane(terrain.at,ring);
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),dx=xAt(1)-xAt(0),dz=zAt(1)-zAt(0);
  const col0=Math.max(0,Math.floor((Math.min(...xs)-xAt(0))/dx)),col1=Math.min(width-1,Math.ceil((Math.max(...xs)-xAt(0))/dx));
  const row0=Math.max(0,Math.floor((Math.min(...zs)-zAt(0))/dz)),row1=Math.min(height-1,Math.ceil((Math.max(...zs)-zAt(0))/dz));
  for(let row=row0;row<=row1;row++)for(let col=col0;col<=col1;col++){
    const p=[xAt(col),zAt(row)];if(!inside(p,ring))continue;
    const t=Math.max(0,Math.min(1,(edgeDistance(p,ring)-inset)/margin));if(t<=0)continue;
    const w=t*t*(3-2*t),k=row*width+col,target=(plane.at(...p)+zero)*100;
    data.heightsCm[k]=Math.round(data.heightsCm[k]+(target-data.heightsCm[k])*w);
  }
  return plane;
}
