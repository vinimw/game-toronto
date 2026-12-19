// Spec 0074 (V8): Centre Island's ferry dock and park dressing, as a plan (pure, no rendering)
// that the registry (ferry.js), the surfaces (waterfront-geo.js) and the builders share.
// Everything is computed from the OSM data of the island (data.island, data.islands): the dock
// node, the island outline (relation 11005098), woods, tree rows and lawns. What OSM does not map
// (the pier's length, the berth, the viewing platform, the trees' exact places) is ESTIMATED.
import {nearSegment,pointInPolygon} from './geo.js';

export const ISLAND_PIER_LENGTH=30,ISLAND_PIER_HALF=2.6,FERRY_BEAM=9.2,FERRY_LENGTH=32;
const mulberry=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const open=ring=>ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
const add=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k];

// Nearest point of a closed ring to p, with the outward normal (away from the island) there.
export function shoreAt(p,ring){
  let best=null;
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i],vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz;
    if(n<1e-6)continue;
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/n)),q=[a[0]+vx*t,a[1]+vz*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(!best||d<best.d){const l=Math.sqrt(n);let normal=[-vz/l,vx/l];if(pointInPolygon(add(q,normal,3),ring))normal=[-normal[0],-normal[1]];best={d,point:q,normal};}
  }
  return best;
}

// A ferry dock: a timber pier along `normal` from `back` metres inland of `shore` out to LENGTH, the
// boat alongside on the open-water side, a gangway between them. Shared by the island and the mainland.
export function dockPlan(shore,normal,{contains=()=>false,back=4,id='dock',name='Ferry dock'}={}){
  const n=normal,t=[-n[1],n[0]],q=shore;
  const corner=(along,across)=>add(add(q,n,along),t,across);
  const pier={id,osmId:id+'-pier',name,closed:true,floating:false,walkable:true,root:add(q,n,-back),
    points:[corner(-back,-ISLAND_PIER_HALF),corner(ISLAND_PIER_LENGTH,-ISLAND_PIER_HALF),corner(ISLAND_PIER_LENGTH,ISLAND_PIER_HALF),corner(-back,ISLAND_PIER_HALF),corner(-back,-ISLAND_PIER_HALF)]};
  const midAlong=ISLAND_PIER_LENGTH-13,lateral=ISLAND_PIER_HALF+.8+FERRY_BEAM/2;
  const free=s=>[-FERRY_LENGTH/2,0,FERRY_LENGTH/2].every(k=>contains(...add(add(q,n,midAlong+k),t,s*lateral))&&contains(...add(add(q,n,midAlong+k),t,s*(lateral+FERRY_BEAM/2))));
  const side=free(1)||!free(-1)?1:-1;
  const centre=add(add(q,n,midAlong),t,side*lateral),heading=[-n[0],-n[1]];
  const berth={id:'berth-1',centre,heading,length:FERRY_LENGTH,beam:FERRY_BEAM,side,
    gangway:{from:add(add(q,n,midAlong),t,side*ISLAND_PIER_HALF),to:add(add(q,n,midAlong),t,side*(lateral-FERRY_BEAM/2+.3))},
    // Where the boat waits, 70 m off the berth on the axis, before it comes in.
    approach:add(centre,n,70)};
  const anchor=add(q,n,7);
  return {shore:q,normal:n,tangent:t,pier,berth,anchor,
    aura:{center:anchor,yaw:Math.atan2(-n[0],n[1])+Math.PI/2,halfAlong:ISLAND_PIER_HALF-.5,halfAcross:1.1,height:2.6}};
}

// The mainland berth, east of the Jack Layton terminal's last stop: along the route's first leg, to the open water.
export function mainlandDock(route,contains,id='jack-layton'){
  const a=route[0],b=route[1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[0]-a[0])/l,(b[1]-a[1])/l];
  let d=0;while(d<120&&!contains(...add(a,n,d)))d+=1;
  return {...dockPlan(add(a,n,d),n,{contains,back:Math.min(d,60)+1,id,name:'Jack Layton Ferry Terminal berth'}),from:a};
}

// A landing in a far corner of the playable island: the westernmost ('west') or easternmost ('east') land
// well inside the shore, with a handful of fall-back points around it, facing the middle of the island.
const cornerCache=new WeakMap();
export function cornerArrival(island,ring,side,{contains=()=>false}={}){
  const key=cornerCache.get(ring)??{};cornerCache.set(ring,key);
  return key[side]??=computeCorner(island,ring,side,contains);
}
function computeCorner(island,ring,side,contains){
  const outline=open(ring),[w,n,e,s]=island.box,dist=p=>Math.min(...outline.map((q,i)=>nearSegment(p,outline[(i+outline.length-1)%outline.length],q)));
  let best=null;
  for(let x=w+30;x<=e-30;x+=5)for(let z=n+30;z<=s-30;z+=5){
    const p=[x,z];if(!pointInPolygon(p,outline)||contains(x,z)||dist(p)<12)continue;
    const better=!best||(side==='west'?x<best[0]:x>best[0]);if(better)best=p;
  }
  if(!best)return null;
  const mid=[(w+e)/2,(n+s)/2],yaw=Math.atan2(-(mid[0]-best[0]),-(mid[1]-best[1]));
  const around=[[0,0],[3,0],[-3,0],[0,3],[0,-3],[3,3],[-3,-3],[6,0],[-6,0],[0,6],[0,-6]].map(([dx,dz])=>[best[0]+dx,best[1]+dz]);
  return {spawn:best,candidates:around.filter(p=>pointInPolygon(p,outline)&&!contains(...p)),yaw};
}

// Spec 0076 (V10): the mapped docks of Hanlan's Point and Ward's Island stand among finger piers that the OSM outline holds as
// land (a comb a few metres wide). The berth is not the nearest bit of that comb: the open water is found from the dock point
// (the mean direction of the water around it, then the first stretch of clear water along it). Not used for Centre Island,
// whose dock is on the plain shore.
export function openWater(point,contains,{reach=50,clear=26,limit=140}={}){
  let vx=0,vz=0;
  for(let k=0;k<32;k++){const a=k*Math.PI/16,dx=Math.cos(a),dz=Math.sin(a);if(contains(point[0]+dx*reach,point[1]+dz*reach)&&contains(point[0]+dx*reach*1.6,point[1]+dz*reach*1.6)){vx+=dx;vz+=dz;}}
  const l=Math.hypot(vx,vz);if(l<1e-6)return null;
  const n=[vx/l,vz/l],t=[-n[1],n[0]];
  for(let d=0;d<=limit;d+=1){
    let ok=true;
    for(let e=0;e<=clear&&ok;e+=3)for(const s of [-4,0,4])if(!contains(point[0]+n[0]*(d+e)+t[0]*s,point[1]+n[1]*(d+e)+t[1]*s))ok=false;
    if(ok)return {point:add(point,n,d),normal:n,distance:d};
  }
  return null;
}

export function planIsland(island,ring,{contains=()=>false}={}){
  if(!island||!ring?.length)return null;
  const outline=open(ring),centre=!island.id||island.id==='centre-island';
  let shore,back=4;
  if(centre)shore=shoreAt(island.dock.point,ring);
  else{
    const found=openWater(island.dock.point,contains);
    if(!found)return null;
    shore={point:found.point,normal:found.normal};back=4+found.distance;
  }
  const dock=dockPlan(shore.point,shore.normal,{contains,back,id:island.id??'centre-island',name:island.dock.name??'Centre Island Ferry Dock'});
  const {normal:n,tangent:t,shore:q}=dock;
  // Landings: on land or on the pier (V10: the docks of Hanlan's Point and Ward's Island stand over water, so wide offsets fall off the pier).
  const arrival={candidates:[-5,-7,-9,-11].flatMap(a=>[0,-2,2,-4,4].map(s=>add(add(q,n,a),t,s))).filter(p=>!contains(...p)||pointInPolygon(p,dock.pier.points)),yaw:Math.atan2(-n[0],-n[1])};
  // A viewing platform on the north shore 36 m along the shore, looking at the skyline.
  const view=shoreAt(add(add(q,t,36),n,-2),ring);
  const viewpoint=view?{centre:add(view.point,view.normal,-3),normal:view.normal,half:[4,2.6]}:null;
  return {id:island.id,name:island.name,...dock,root:dock.pier.root,tip:add(q,n,ISLAND_PIER_LENGTH),arrival,viewpoint,deckClearance:1.05,
    trees:plantIsland(island,outline,{contains,pier:dock.pier,box:island.box,spacing:centre?1:2.3}),
    corners:{get west(){return cornerArrival(island,ring,'west',{contains});},get east(){return cornerArrival(island,ring,'east',{contains});}}};
}

// Trees where OSM maps woods and tree rows, and a light scatter on the lawns: seeded, so the island is the same every visit.
export function plantIsland(island,ring,{contains,pier,box,spacing=1}){
  const trees=[],random=mulberry(74),[w,n,e,s]=box,inBox=([x,z])=>x>=w&&x<=e&&z>=n&&z<=s;
  const ok=p=>inBox(p)&&pointInPolygon(p,ring)&&!contains(...p)&&!(pier&&pointInPolygon(p,open(pier.points)));
  const kinds=['broadleaf','broadleaf','birch','conifer'];
  const bounds=r=>r.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
  for(const wood of island.woods??[]){
    const r=open(wood.points),[x0,z0,x1,z1]=bounds(r);
    for(let x=x0;x<x1;x+=7*spacing)for(let z=z0;z<z1;z+=7*spacing){const p=[x+random()*6-3,z+random()*6-3];if(pointInPolygon(p,r)&&ok(p))trees.push({kind:kinds[Math.floor(random()*kinds.length)],x:p[0],z:p[1],scale:.85+random()*.5});}
  }
  for(const row of island.treeRows??[])for(let i=1;i<row.points.length;i++){
    const a=row.points[i-1],b=row.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let d=0;d<l;d+=9){const p=[a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l];if(ok(p))trees.push({kind:'broadleaf',x:p[0],z:p[1],scale:1+random()*.3});}
  }
  for(const lawn of island.lawns??[]){
    const r=open(lawn.points),[x0,z0,x1,z1]=bounds(r);
    if((x1-x0)*(z1-z0)<2500)continue; // big lawns only: the park's open green keeps its shade trees
    for(let x=x0+6;x<x1-6;x+=22*spacing)for(let z=z0+6;z<z1-6;z+=22*spacing){const p=[x+random()*10-5,z+random()*10-5];if(pointInPolygon(p,r)&&ok(p)&&random()<.55)trees.push({kind:random()<.2?'conifer':'broadleaf',x:p[0],z:p[1],scale:1.05+random()*.4});}
  }
  return trees;
}


// The docks' piers, as walkable surfaces for waterfront-geo (the three island docks and the mainland berth).
export function dockPiers(data,contains){
  if(!data?.island||!data.islands?.[0])return [];
  const island=planIsland(data.island,data.islands[0],{contains}),route=data.island.route?.points;
  const piers=[island.pier];
  for(const dest of Object.values(data.destinations??{}))if(data.islands[1]){const plan=planIsland(dest,data.islands[1],{contains});if(plan)piers.push(plan.pier);}
  if(route?.length>1)piers.push(mainlandDock(route,contains).pier);
  return piers;
}
