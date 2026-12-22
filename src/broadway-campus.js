// Spec 0100: local projected OSM geometry only; no runtime geographic projection.
import {polygonObstacle} from './world-obstacles.js';

export const BROADWAY_IDS=['north-toronto-collegiate','ntci-athletics','st-monicas-church'];
// Pitch OSM 141532976: use the imported ring at runtime/generation, not inferred geolocation.
export function athleticsFrame(landmark){
  const [a,b,,d]=landmark.points;
  const width=Math.hypot(b[0]-a[0],b[1]-a[1]),length=Math.hypot(d[0]-a[0],d[1]-a[1]);
  const u=[(b[0]-a[0])/width,(b[1]-a[1])/width],v=[(d[0]-a[0])/length,(d[1]-a[1])/length];
  const center=[a[0]+u[0]*width/2+v[0]*length/2,a[1]+u[1]*width/2+v[1]*length/2];
  return {center,width,length,u,v,at:(x,z)=>[center[0]+x*u[0]+z*v[0],center[1]+x*u[1]+z*v[1]]};
}
// Estimated track and rail outside the mapped pitch; the playing-field outline is unchanged.
export const TRACK={halfStraight:35,innerRadius:30,lanes:6,laneWidth:1.0};
export function stadiumRing(frame,radius=TRACK.innerRadius+TRACK.lanes*TRACK.laneWidth){
  const ring=[];
  for(const side of [1,-1])for(let i=0;i<=24;i++){
    const angle=(side===1?0:Math.PI)+i*Math.PI/24;
    ring.push(frame.at(radius*Math.cos(angle),side*TRACK.halfStraight+radius*Math.sin(angle)));
  }
  return [...ring,ring[0]];
}
export function athleticsInside(point,landmark,margin=1){
  const F=athleticsFrame(landmark),dx=point[0]-F.center[0],dz=point[1]-F.center[1];
  const x=dx*F.u[0]+dz*F.u[1],z=dx*F.v[0]+dz*F.v[1];
  return Math.hypot(x,Math.max(0,Math.abs(z)-TRACK.halfStraight))<TRACK.innerRadius+TRACK.lanes*TRACK.laneWidth+margin;
}
// Gates face Broadway and Roehampton. A continuous fence would seal off the field.
export function athleticsFence(landmark){
  const F=athleticsFrame(landmark),ring=stadiumRing(F,37);
  return ring.slice(1).map((b,i)=>({a:ring[i],b})).filter(({a,b})=>{
    const p=[(a[0]+b[0])/2,(a[1]+b[1])/2],x=(p[0]-F.center[0])*F.u[0]+(p[1]-F.center[1])*F.u[1];
    const z=(p[0]-F.center[0])*F.v[0]+(p[1]-F.center[1])*F.v[1];
    return !(Math.abs(x)<5&&Math.abs(z)>65);
  });
}
export function athleticsObstacles(landmark){
  return athleticsFence(landmark).map(({a,b},i)=>{
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/length*.07,nz=(b[0]-a[0])/length*.07;
    return {...polygonObstacle('landmark:ntci-athletics:fence:'+i,[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],{kind:'furniture',landmark:landmark.id}),height:1.6};
  });
}
// Front trim extends past the stepped OSM outline, so collision includes that shallow projection.
export function churchFrontObstacles(l){
  const a=l.points[0],b=l.points[19],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
  const at=(p,k)=>[p[0]+n[0]*k,p[1]+n[1]*k];
  return [{...polygonObstacle('landmark:st-monicas-church:front',[a,b,at(b,1.3),at(a,1.3)],{kind:'building',landmark:l.id}),height:5.2}];
}
export function broadwayAnchors(landmarks){
  const ids=new Set(landmarks?.map(l=>l.id));
  return [
    {id:'broadway-campus',label:'Broadway · school, athletics field and church',landmark:'ntci-athletics',position:[5419,-6398],look:[5480,-6350]},
    {id:'north-toronto-collegiate:entrance',label:'North Toronto Collegiate Institute',landmark:'north-toronto-collegiate',position:[5520,-6410],look:[5530,-6400]},
    {id:'ntci-athletics:entrance',label:'North Toronto Collegiate Field · Broadway gate',landmark:'ntci-athletics',position:[5450,-6399],look:[5475,-6320]},
    {id:'st-monicas-church:broadway-view',label:"St. Monica's Church from Broadway",landmark:'st-monicas-church',position:[5505,-6433],look:[5497,-6484]},
    {id:'st-monicas-church:entrance',label:"St. Monica's Catholic Church · 44 Broadway Ave",landmark:'st-monicas-church',position:[5492,-6464],look:[5497,-6484]},
  ].filter(a=>ids.has(a.landmark)).map(({look,...a})=>({...a,yaw:Math.atan2(-(look[0]-a.position[0]),-(look[1]-a.position[1])),content:'pending'}));
}
