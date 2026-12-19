// Spec 0078 (revisão 4): Redpath Ave & Roehampton Ave. Shared by the landmark generator
// (tools/landmarks/redpath-roehampton.mjs) and the runtime, so the model, its obstacles and the
// anchors come from the same numbers. World metres (x east, z south), from the landmark record in
// toronto-landmarks.json: the building site's OSM outline (landuse=construction 1422571402) and the
// reference ways it carries (`refs`), which stay drawn by the sectors.
//   site      the fenced site: hoarding along the outline, a gate on Roehampton Ave, the tower going up
//             (concrete core, finished floors, the top floors as bare frame with safety screens), a
//             tower crane, the site office. Sizes and the design are illustrative.
//   frontage  the plaza under 150 Redpath's two east wings (parts 1024100993/4, raised to 7 m by the
//             importer): columns, paving to the sidewalk, planters, a mural wall and two sculptures,
//             original stand-ins for the public art seen there (Street View 2026, looked at, not copied).
//   corner    the paved corner of 177 Redpath (north-east of the intersection): a planting bed in the
//             curve of the sidewalk, stepped stone seats, two trees.
import {polygonObstacle} from './world-obstacles.js';
import {edges} from './the-parker.js';

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const unit=([x,z])=>{const l=Math.hypot(x,z)||1;return [x/l,z/l];};
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const ref=(l,id)=>open(l.refs?.find(r=>r.osmId===id)?.points??[]);
const segDist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
const nearestOn=(p,line)=>{let best=null;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1))),q=[a[0]+dx*t,a[1]+dz*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(!best||d<best.d)best={d,q,dir:unit([dx,dz])};}return best;};
export const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// The site: frame along its Roehampton Ave edge (u east along the street, v north into the site).
export function siteLayout(l){
  const ring=open(l.points),south=edges(l.points).filter(e=>e.length>20).reduce((b,e)=>e.normal[1]>b.normal[1]?e:b); // the street edge faces south (+z)
  const u=south.d[0]>0?south.d:[-south.d[0],-south.d[1]],v=[-south.normal[0],-south.normal[1]];
  const o=south.d[0]>0?south.a:south.b,at=(s,t)=>[o[0]+u[0]*s+v[0]*t,o[1]+u[1]*s+v[1]*t];
  // The tower: 32 × 20 m, 7 m in from the street; a 7 × 6 m core; 9 finished floors, 3 of frame above.
  const tower={corners:[at(7,6),at(39,6),at(39,26),at(7,26)],core:[at(19,12),at(26,12),at(26,18),at(19,18)],floor:3.1,finished:9,frame:3,s0:7,s1:39,t0:6,t1:26};
  const base=at(44,20),centre=at(23,16);
  const crane={base,height:58,jib:46,counter:14,dir:unit([centre[0]-base[0]+v[0]*18,centre[1]-base[1]+v[1]*18])}; // the jib swung over the tower, toward the back
  const office=[at(3,40),at(11,40),at(11,43),at(3,43)]; // two stacked site offices behind the tower
  // The gate: a 7 m opening in the hoarding on Roehampton Ave, opposite the tower's west end.
  const gate={from:2,to:9,edge:south};
  return {ring,u,v,at,south,tower,crane,office,gate,length:south.length};
}

// 150 Redpath: the open ground under the east wings, the plaza to the sidewalk, columns, planters,
// the mural wall and the sculptures.
export function frontageLayout(l){
  const wings=[ref(l,1024100993),ref(l,1024100994)].filter(r=>r.length),tower=ref(l,1024100992),walk=ref(l,1464993564);
  if(!wings.length||!tower.length||walk.length<2)return null;
  const onTower=p=>tower.some((a,i)=>segDist(p,a,tower[(i+1)%tower.length])<.3);
  // Outer corners of the wings (not on the tower's face) carry the columns, with one more every ≤ 7 m.
  const columns=[];
  for(const w of wings)for(let i=0;i<w.length;i++){const a=w[i],b=w[(i+1)%w.length];if(onTower(a)&&onTower(b))continue;
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/7));for(let k=0;k<n;k++)if(!(k===0&&onTower(a)))columns.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
  // The plaza: from the tower's east face (the recessed ground floor) to 1.2 m short of the sidewalk.
  const face=tower.filter(p=>nearestOn(p,walk).d<16).sort((p,q)=>p[1]-q[1]);
  const kerb=[...face].reverse().map(p=>{const n=nearestOn(p,walk);return add(n.q,unit([p[0]-n.q[0],p[1]-n.q[1]]),1.2);});
  const plaza=[...face,...kerb];
  const at=(f,depth)=>{ // along the face (0 north … 1 south), `depth` m out from it toward the street
    const L=face.length-1,s=Math.min(L-1e-6,f*L),i=Math.floor(s),t=s-i,p=[face[i][0]+(face[i+1][0]-face[i][0])*t,face[i][1]+(face[i+1][1]-face[i][1])*t];
    const n=nearestOn(p,walk);return add(p,unit([n.q[0]-p[0],n.q[1]-p[1]]),depth);};
  const width=p=>nearestOn(p,walk).d-1.2;
  const planters=[[.06,.3],[.62,.92]].map(([a,b])=>({from:at(a,width(at(a,0))-.9),to:at(b,width(at(b,0))-.9)}));
  const sculptures=[{kind:'walker',at:at(.38,4.2)},{kind:'creature',at:at(.53,3.4)}];
  // The mural on the tower face between the wings, from 0.3 to 5.2 m.
  const mural={a:at(.42,.12),b:at(.62,.12),y0:.3,y1:5.2};
  return {plaza,face,columns,planters,sculptures,mural};
}

// 177 Redpath's corner (north-east of the intersection): u along Roehampton (east), w along Redpath (north).
export function cornerLayout(l){
  const east=ref(l,1464993560),north=ref(l,1179807418),court=ref(l,56495110);
  if(east.length<2||north.length<2)return null;
  const c=north.at(-1),eastEnd=east.find(p=>Math.hypot(p[0]-c[0],p[1]-c[1])>12)??east.at(-1),northEnd=[...north].reverse().find(p=>Math.hypot(p[0]-c[0],p[1]-c[1])>12)??north[0];
  const u=unit([eastEnd[0]-c[0],eastEnd[1]-c[1]]),w=unit([northEnd[0]-c[0],northEnd[1]-c[1]]),at=(a,b)=>[c[0]+u[0]*a+w[0]*b,c[1]+u[1]*a+w[1]*b];
  // The paved corner: 2 m in from both sidewalks to 15 m back, clear of 177 Redpath's walls.
  const plaza=[at(1.8,1.8),at(15,1.8),at(15,9),at(9,15),at(1.8,15)];
  const arc=(r)=>Array.from({length:9},(_,i)=>{const t=i/8*Math.PI/2;return at(2.3+Math.cos(t)*r,2.3+Math.sin(t)*r);});
  const planting=[at(2.3,2.3),...arc(6.2)];
  const steps=[0,1,2].map(k=>({a:at(6.5,7.2+k*.95),b:at(13.5,7.2+k*.95),h:.42*(k+1),depth:.95}));
  const sideSteps=[0,1,2].map(k=>({a:at(5.6+k*.95,8.2),b:at(5.6+k*.95,13.6),h:.42*(k+1),depth:.95}));
  // Revisão 5: the corner's two trees are estimated trees of the sector layer (the game's own 3D trees).
  return {plaza,planting,steps:[...steps,...sideSteps],corner:c,u,w,court};
}

// Spec 0078 (revisão 5): stalls and parked cars on the parking behind 150 Redpath and on the Eglinton lot
// (OSM 122453377), along the parking aisle 208295496 (world coordinates; satellite looked at for where
// cars stand). `d` points into the stall from the aisle; the cars are illustrative.
const AISLE_COURT=[[5732,-6239],[5790,-6254]],AISLE_LOT=[[5726,-6207],[5693,-6198]];
export function parkingLayout(){
  const stalls=[],lines=[],W=2.7,L=5.2,gap=3;
  const row=([a,b],side,from,to,seed)=>{
    const d=unit([b[0]-a[0],b[1]-a[1]]),n=[-d[1]*side,d[0]*side];
    for(let s=from,k=0;s+W<=to+.01;s+=W,k++){
      const mid=s+W/2,c=[a[0]+d[0]*mid+n[0]*(gap+L/2),a[1]+d[1]*mid+n[1]*(gap+L/2)];
      const r=Math.abs(Math.sin((k+1)*12.9898+seed*78.233)*43758.5453)%1;
      stalls.push({c,d:n,across:d,w:W,len:L,car:r<.72?{shape:Math.floor(r*97)%3,tone:Math.floor(r*1013)%6,flip:r*7%1<.3}:null});
    }
    for(let s=from;s<=to+.01;s+=W){const p=[a[0]+d[0]*s+n[0]*gap,a[1]+d[1]*s+n[1]*gap];lines.push([p,[p[0]+n[0]*L,p[1]+n[1]*L]]);}
  };
  row(AISLE_COURT,1,2,2+7*W,1);      // south of the court's aisle, west of 60 Redpath's annex
  row(AISLE_LOT,-1,3,3+10*W,2);      // the Eglinton lot, north of its aisle
  row(AISLE_LOT,1,3,3+10*W,3);       // and south of it
  return {stalls,lines};
}
// The parked cars for src/toronto-traffic.js parkedCarGroup: tone indexes the traffic paints.
export const parkedCars=()=>parkingLayout().stalls.filter(s=>s.car).map(s=>{const d=s.car.flip?[-s.d[0],-s.d[1]]:s.d;
  return {x:s.c[0],z:s.c[1],heading:Math.atan2(d[0],d[1]),model:s.car.shape,tone:[0,1,2,3,5,4][s.car.tone]};});

// Solid parts: the hoarding (the whole outline: nobody walks into the site), the plaza columns, the
// sculptures' footprints, the planters, the seat steps and (revisão 5) the parked cars.
export function redpathRoehamptonObstacles(l){
  const out=[],hex=(c,r,n=6)=>Array.from({length:n},(_,k)=>[c[0]+Math.cos(k*Math.PI*2/n)*r,c[1]+Math.sin(k*Math.PI*2/n)*r]);
  const box=(a,b,depth)=>{const d=unit([b[0]-a[0],b[1]-a[1]]),n=[-d[1]*depth/2,d[0]*depth/2];return [add(a,n),add(b,n),add(b,n,-1),add(a,n,-1)];};
  out.push(polygonObstacle(`landmark:${l.id}`,open(l.points),{kind:'building',osmId:l.osmId,landmark:l.id}));
  const f=frontageLayout(l);
  if(f){
    f.columns.forEach((c,i)=>out.push(polygonObstacle(`landmark:${l.id}:column-${i}`,hex(c,.4),{kind:'building',landmark:l.id})));
    f.planters.forEach((p,i)=>out.push(polygonObstacle(`landmark:${l.id}:planter-${i}`,box(p.from,p.to,1.3),{kind:'planter',landmark:l.id})));
    f.sculptures.forEach((s,i)=>out.push(polygonObstacle(`landmark:${l.id}:sculpture-${i}`,hex(s.at,s.kind==='walker'?.9:1.1),{kind:'furniture',landmark:l.id})));
  }
  const c=cornerLayout(l);
  if(c){
    c.steps.forEach((s,i)=>out.push(polygonObstacle(`landmark:${l.id}:seat-step-${i}`,box(s.a,s.b,s.depth),{kind:'furniture',landmark:l.id,height:s.h})));
  }
  // Revisão 5: parked cars are solid.
  parkingLayout().stalls.forEach((s,i)=>{if(!s.car)return;const h=[s.d[0]*2.3,s.d[1]*2.3],w=[s.across[0]*.95,s.across[1]*.95];
    out.push(polygonObstacle(`landmark:${l.id}:parked-car-${i}`,[[s.c[0]+h[0]+w[0],s.c[1]+h[1]+w[1]],[s.c[0]+h[0]-w[0],s.c[1]+h[1]-w[1]],[s.c[0]-h[0]-w[0],s.c[1]-h[1]-w[1]],[s.c[0]-h[0]+w[0],s.c[1]-h[1]+w[1]]],{kind:'car',landmark:l.id,height:1.5}));});
  return out;
}

// Spec 0078 (revisão 4): pending interaction anchors, safe standing points outside every obstacle.
export function redpathRoehamptonAnchors(l){
  if(!l)return [];
  const out=[],yaw=(from,to)=>Math.round(Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]))*1000)/1000;
  const anchor=(id,label,p,look)=>out.push({id:`redpath-roehampton:${id}`,label,landmark:'redpath-roehampton',position:p.map(v=>Math.round(v*100)/100),yaw:yaw(p,look),content:'pending'});
  const s=siteLayout(l),gate=s.at((s.gate.from+s.gate.to)/2,-3.2);anchor('site-gate','Building site on Roehampton Ave',gate,s.at(23,16));
  const f=frontageLayout(l);if(f){const p=add(f.sculptures[0].at,unit([f.mural.a[0]-f.sculptures[0].at[0],f.mural.a[1]-f.sculptures[0].at[1]]),-2.4);anchor('150-redpath-plaza','150 Redpath Ave · plaza',p,f.sculptures[0].at);}
  const c=cornerLayout(l);if(c){const p=[c.corner[0]+c.u[0]*9+c.w[0]*4.6,c.corner[1]+c.u[1]*9+c.w[1]*4.6];anchor('177-redpath-corner','177 Redpath Ave · corner',p,c.steps[0].a);}
  return out;
}
