// Spec 0085 (revisão 1): the dressing of a park or garden landmark, from its OSM extras and nodes. Shared by the landmark
// generator (tools/landmarks/park-dressing.mjs), the runtime obstacles and the tests, so the model and what blocks her
// come from the same numbers. World metres (x east, z south).
// - tennis courts (`leisure=pitch` + `sport=tennis`): the court's rectangle, its long axis and the net across the middle;
// - fences (`barrier=fence`), stone walls (`barrier=wall`, `height`), retaining walls and hedges (`barrier=hedge`): lines,
//   opened (a 1.6 m gap) wherever a mapped path crosses them;
// - planted beds (`leisure=garden`, `landuse=flowerbed`), scrub (`natural=scrub`), playgrounds, off-leash areas, fountains;
// - floodlight masts (`man_made=mast`) and the playground's swing and play structures (nodes);
// - trees on the `refs` lawns: neither OSM nor the City's street-tree inventory maps park trees, so they are ESTIMATED: a
//   jittered 9 m grid, kept 3 m off the mapped paths and 2.5 m off beds, courts and the lawn's edge.
import {PLAZA_ID,SAPLINGS} from './tower-hill-plaza.js';
import {polygonObstacle} from './world-obstacles.js';

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const centre=r=>{const o=open(r);return o.reduce((a,q)=>[a[0]+q[0]/o.length,a[1]+q[1]/o.length],[0,0]);};
export const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
export function segDist(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz)||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);}
const lineDist=(p,line)=>{let d=Infinity;for(let i=1;i<line.length;i++)d=Math.min(d,segDist(p,line[i-1],line[i]));return d;};
const ringDist=(p,ring)=>lineDist(p,[...ring,ring[0]]);
const hash=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
// Where segment a→b crosses segment c→d: the parameter along a→b, or null.
function cross(a,b,c,d){
  const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)<1e-9)return null;
  const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;
  return t>=0&&t<=1&&u>=0&&u<=1?t:null;
}
export const GAP=1.6;
// Landmarks whose planted beds are raised in stone walls (0.5 m, ESTIMATED): Montclair Avenue Parkette's planters.
export const RAISED_BEDS={'montclair-parkette':.5};
// Spec 0179: Casa Loma's grounds are dressed with shrubs and low (0.5 m) kerb walls she cannot step through: its beds and every
// wall, whatever the height, block. The mapped paths still cut the walls (gaps) and none of the beds lies on a path.
export const SOLID_GARDENS=new Set(['casa-loma']);
// A barrier line cut into runs: each run [a, b] stops GAP/2 short of every mapped path that crosses it.
export function barrierRuns(points,paths){
  const runs=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
    const cuts=[];
    for(const path of paths)for(let j=1;j<path.length;j++){const t=cross(a,b,path[j-1],path[j]);if(t!==null)cuts.push(t*len);}
    cuts.sort((x,y)=>x-y);
    const d=[(b[0]-a[0])/len,(b[1]-a[1])/len],at=s=>[a[0]+d[0]*s,a[1]+d[1]*s],push=(s0,s1)=>runs.push({a:at(s0),b:at(s1)});
    let from=0;
    for(const c of cuts){if(c-GAP/2>from+.05)push(from,c-GAP/2);from=Math.max(from,c+GAP/2);}
    if(len>from+.05)push(from,len);
  }
  return runs;
}
function court(ring){
  const r=open(ring),c=centre(r);
  // The longest side gives the court's axis (OSM courts are drawn as rectangles).
  let best=null;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!best||l>best.l)best={l,d:[(b[0]-a[0])/l,(b[1]-a[1])/l]};}
  const n=[-best.d[1],best.d[0]],proj=(v,p)=>(p[0]-c[0])*v[0]+(p[1]-c[1])*v[1];
  const length=Math.max(...r.map(p=>proj(best.d,p)))-Math.min(...r.map(p=>proj(best.d,p))),width=Math.max(...r.map(p=>proj(n,p)))-Math.min(...r.map(p=>proj(n,p)));
  return {ring:r,centre:c,axis:best.d,across:n,length,width};
}
export function dressingLayout(l){
  const ex=l?.extras??[],ft=l?.features??[],paths=(l?.paths??[]).map(p=>p.points),t=e=>e.tags??{};
  const lines=pred=>ex.filter(e=>pred(t(e))).map(e=>({osmId:e.osmId,points:e.points,height:Number(t(e).height)||null}));
  const rings=pred=>ex.filter(e=>pred(t(e))).map(e=>({osmId:e.osmId,ring:open(e.points),centre:centre(e.points)}));
  const out={
    courts:ex.filter(e=>t(e).leisure==='pitch'&&t(e).sport==='tennis').map(e=>({osmId:e.osmId,...court(e.points)})),
    fences:lines(x=>x.barrier==='fence'),
    walls:lines(x=>x.barrier==='wall'||x.barrier==='retaining_wall').map(w=>({...w,retaining:t(ex.find(e=>e.osmId===w.osmId)).barrier==='retaining_wall'})),
    hedges:lines(x=>x.barrier==='hedge'),
    beds:rings(x=>x.leisure==='garden'||x.landuse==='flowerbed'),
    scrub:rings(x=>x.natural==='scrub'),
    playgrounds:rings(x=>x.leisure==='playground'),
    dogParks:rings(x=>x.leisure==='dog_park'),
    fountains:rings(x=>x.amenity==='fountain'),
    masts:ft.filter(f=>f.tags?.man_made==='mast').map(f=>f.point),
    swings:ft.filter(f=>f.tags?.playground==='swing').map(f=>f.point),
    structures:ft.filter(f=>f.tags?.playground==='structure').map(f=>f.point),
    paths,trees:[],
  };
  for(const w of [...out.fences,...out.walls,...out.hedges])w.runs=barrierRuns(w.points,paths);
  // ESTIMATED trees on the reference lawns (see the header).
  const keepOut=[...out.beds,...out.scrub,...out.playgrounds,...out.dogParks,...out.fountains].map(b=>b.ring).concat(out.courts.map(c=>c.ring));
  for(const ref of l?.refs??[]){
    const ring=open(ref.points),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    for(let x=Math.floor(Math.min(...xs)/9)*9;x<Math.max(...xs);x+=9)for(let z=Math.floor(Math.min(...zs)/9)*9;z<Math.max(...zs);z+=9){
      const k=ref.osmId%9973+x*31+z*17;if(hash(k)>.62)continue;
      const p=[x+(hash(k+1)-.5)*5,z+(hash(k+2)-.5)*5];
      if(!inPoly(p,ring)||ringDist(p,ring)<2.5||paths.some(line=>lineDist(p,line)<3))continue;
      if(keepOut.some(r=>inPoly(p,r)||ringDist(p,r)<2.5)||out.masts.some(m=>Math.hypot(m[0]-p[0],m[1]-p[1])<3))continue;
      out.trees.push({point:p.map(v=>Math.round(v*100)/100),height:9+hash(k+3)*7,kind:hash(k+4)<.7?'shade':'conifer'});
    }
  }
  return out;
}
// Spec 0099: the trees of the dressed lawns on St Clair Ave (Churchill Park's estimated ones and Tower Hill Plaza's saplings), drawn by the
// sectors with the same species models as the street trees.
export function dressingTrees(landmarks){
  const park=landmarks?.find(l=>l.id==='churchill-park'),plaza=landmarks?.some(l=>l.id===PLAZA_ID),species={shade:['maple','oak','honey locust','elm'],conifer:['spruce','white pine']};
  return [...(park?dressingLayout(park).trees:[]).map((t,i)=>({id:'park-tree:'+i,x:t.point[0],z:t.point[1],species:species[t.kind][i%species[t.kind].length],
    leaf:t.kind==='conifer'?'needleleaved':'broadleaved',dbh:Math.round((t.height-4.5)*5),source:'park'})),
    ...(plaza?SAPLINGS:[]).map(([x,z],i)=>({id:'plaza-tree:'+i,x,z,species:'serviceberry',leaf:'broadleaved',dbh:9,source:'park'}))];
}
// What blocks her: fences, walls of 0.9 m or more and hedges (their runs), masts, trunks, fountain basins, play structures
// and the swing frame. Courts, beds and lawns are ground (except Casa Loma's beds and low walls, spec 0179).
export function dressingObstacles(l,layout=dressingLayout(l)){
  const out=[],id=`landmark:${l.id}`;
  const slab=(a,b,half)=>{const len=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/len*half,(b[0]-a[0])/len*half];return [[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]];};
  const square=(c,h)=>[[c[0]-h,c[1]-h],[c[0]+h,c[1]-h],[c[0]+h,c[1]+h],[c[0]-h,c[1]+h]];
  const runs=(list,kind,half,keep=()=>true)=>list.filter(keep).forEach(w=>w.runs.forEach((r,i)=>out.push(polygonObstacle(`${id}:${kind}:${w.osmId}:${i}`,slab(r.a,r.b,half),{kind:'furniture',landmark:l.id}))));
  runs(layout.fences,'fence',.08);
  runs(layout.walls,'wall',.25,w=>w.retaining||(w.height??1)>=.9||SOLID_GARDENS.has(l.id));
  runs(layout.hedges,'hedge',.5);
  layout.masts.forEach((m,i)=>out.push(polygonObstacle(`${id}:mast:${i}`,square(m,.25),{kind:'furniture',landmark:l.id})));
  layout.trees.forEach((t,i)=>out.push(polygonObstacle(`${id}:tree:${i}`,square(t.point,.3),{kind:'furniture',landmark:l.id})));
  layout.fountains.forEach(f=>out.push(polygonObstacle(`${id}:fountain:${f.osmId}`,f.ring,{kind:'furniture',landmark:l.id})));
  if(RAISED_BEDS[l.id]||SOLID_GARDENS.has(l.id))layout.beds.forEach(b=>out.push(polygonObstacle(`${id}:planter:${b.osmId}`,b.ring,{kind:'furniture',landmark:l.id})));
  layout.structures.forEach((c,i)=>out.push(polygonObstacle(`${id}:play:${i}`,square(c,1.6),{kind:'furniture',landmark:l.id})));
  layout.swings.forEach((c,i)=>out.push(polygonObstacle(`${id}:swing:${i}`,square(c,1.4),{kind:'furniture',landmark:l.id})));
  return out;
}
// Sir Winston Churchill Park's stable ids (content pending): the St Clair lawn by the planted beds, the tennis courts from
// the paved path on their east, and the playground. Safe standing points, clear of every obstacle (tests/casa-loma.test.js).
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1]));
// Montclair Avenue Parkette (Forest Hill Village, Spadina Rd at Montclair Ave): one spot on its path between the planters.
export const MONTCLAIR_SPOT={id:'montclair-parkette:planters',label:'Montclair Avenue Parkette · Forest Hill Village',point:[4247,-3946.3],look:[4248,-3952]};
export const CHURCHILL_SPOTS={
  'churchill-park:st-clair':{label:'Sir Winston Churchill Park · St Clair Ave W lawn',point:[4490,-3620],look:[4490,-3500]},
  'churchill-park:tennis':{label:'Sir Winston Churchill Park · tennis courts',point:[4575,-3497],look:[4530,-3490]},
  'churchill-park:playground':{label:'Sir Winston Churchill Park · playground',point:[4521,-3566],look:[4521,-3540]},
};
export function churchillAnchors(landmarks){
  const spots=[...(landmarks?.some(l=>l.id==='churchill-park')?Object.entries(CHURCHILL_SPOTS):[]),
    ...(landmarks?.some(l=>l.id==='montclair-parkette')?[[MONTCLAIR_SPOT.id,MONTCLAIR_SPOT]]:[])];
  return spots.map(([id,s])=>({id,label:s.label,landmark:id.split(':')[0],position:s.point,yaw:Math.round(yawTo(s.point,s.look)*1000)/1000,content:'pending'}));
}
