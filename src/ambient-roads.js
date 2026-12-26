// Spec 0185: the street network of the ambient cars (src/ambient-traffic.js), built from the overview file's car roads.
// Pure geometry, no three.js: the overview roads are cut into edges wherever two of them share a vertex, each edge knows its class (how busy),
// whether it is one-way, and the nodes at both ends, and `legFor` turns "this edge, then that one" into a smooth path with rounded corners.
import {measure,at} from './toronto-street-art.js';

// Per class: the lane centre's distance from the street's axis, the cruising speed (m/s), the cars per km of street (both ways) that the
// quiet flow aims at, the clearance cars keep short of a junction with this street, and how likely a car picks it at a junction.
export const AMBIENT_CLASSES=Object.freeze({
  primary:{lane:2.3,speed:12,density:3.6,clear:12,pull:1.2},
  secondary:{lane:2.1,speed:11,density:3.2,clear:10,pull:1.1},
  tertiary:{lane:1.8,speed:10,density:2,clear:8,pull:1},
  residential:{lane:1.5,speed:8,density:.9,clear:6.5,pull:.8},
  unclassified:{lane:1.5,speed:8,density:.7,clear:6,pull:.6},
});
export const AMBIENT_ORDER=Object.freeze(Object.keys(AMBIENT_CLASSES));
const key=p=>p[0]+','+p[1];
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const CELL=100;
const cellKey=(cx,cz)=>(cx+1024)*4096+(cz+1024);
export const cellOf=(x,z)=>cellKey(Math.floor(x/CELL),Math.floor(z/CELL));

// `roads`: [{name, highway, points, oneway?, elevated?}]. `reject(edge)` drops an edge from the network but still marks the nodes it touches as
// blocked (a street that ends against it has to stop short and turn round). Edges are never joined across a vertex they do not share.
export function buildRoadNet(roads,{reject=()=>false,bad=null}={}){
  const usable=roads.filter(r=>AMBIENT_CLASSES[r.highway]&&!r.walk&&!r.elevated&&r.points?.length>=2);
  const counts=new Map();
  for(const r of usable)for(const p of r.points)counts.set(key(p),(counts.get(key(p))??0)+1);
  const nodes=new Map(),edges=[];
  const node=p=>{const k=key(p);let n=nodes.get(k);if(!n){n={key:k,x:p[0],z:p[1],edges:[],blocked:false,clear:0};nodes.set(k,n);}return n;};
  for(const r of usable){
    const pts=[r.points[0]];
    for(let i=1;i<r.points.length;i++)if(!same(r.points[i],pts.at(-1)))pts.push(r.points[i]);
    if(pts.length<2)continue;
    let from=0;
    for(let i=1;i<pts.length;i++){
      if(i<pts.length-1&&counts.get(key(pts[i]))<2)continue;
      const part=pts.slice(from,i+1);from=i;
      const cum=measure(part),len=cum.at(-1);
      if(len<.5)continue;
      const edge={id:edges.length,name:r.name||'',cls:r.highway,oneway:Boolean(r.oneway),pts:part,cum,len,a:node(part[0]),b:node(part.at(-1)),rejected:false,bad:false,key:''};
      edge.key=edge.a.key+'|'+edge.b.key;edge.bad=Boolean(bad?.has(edge.key));
      edge.rejected=Boolean(reject(edge));
      edges.push(edge);
      for(const n of [edge.a,edge.b]){
        const c=AMBIENT_CLASSES[edge.cls].clear;
        if(c>n.clear)n.clear=c;
        if(edge.rejected)n.blocked=true;else n.edges.push(edge);
      }
    }
  }
  // Where a rejected street (an avenue with its own cars, a streetcar track) meets this one, stop well short of it.
  for(const n of nodes.values())if(n.blocked)n.clear=Math.max(n.clear,16);
  const live=edges.filter(e=>!e.rejected),grid=new Map();
  for(const e of live){
    const seen=new Set();
    for(let s=0;s<=e.len+25;s+=25){
      const p=at(e.pts,e.cum,Math.min(s,e.len)),k=cellOf(p.x,p.z);
      if(!seen.has(k)){seen.add(k);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e);}
    }
  }
  return {edges:live,nodes,grid,bad};
}

// Edges with a point within `radius` of (x, z), through the grid.
export function edgesNear(net,x,z,radius){
  const out=new Set(),r=Math.ceil(radius/CELL),cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const e of net.grid.get(cellKey(cx+i,cz+j))??[])out.add(e);
  return [...out];
}

// How far from a node the lane stops: the widest street that meets there, but never more than 45% of the edge.
export const trimOf=(edge,node)=>Math.min(node.clear,edge.len*.45);

// The edge's own lane in the direction of travel `dir` (+1 from a to b, -1 from b to a): points and cumulative lengths of its axis, travelled
// that way. The lane offset is applied by `at`.
function axis(edge,dir){
  if(dir>0)return {pts:edge.pts,cum:edge.cum};
  if(!edge.rev){const pts=[...edge.pts].reverse();edge.rev={pts,cum:measure(pts)};}
  return edge.rev;
}
export const startNode=(edge,dir)=>dir>0?edge.a:edge.b;
export const endNode=(edge,dir)=>dir>0?edge.b:edge.a;
const STEP=1;
// A car may leave `node` along `edge` (going from that end).
export const canLeave=(edge,node)=>!edge.oneway||edge.a===node;
// Next edge for a car that reaches the end of `edge` (direction `dir`): [edge, dir] or null at a dead end. `random()` picks among the others.
export function chooseNext(edge,dir,random,{usable=()=>true}={}){
  const node=endNode(edge,dir);
  const options=node.edges.filter(e=>e!==edge&&!e.bad&&canLeave(e,node)&&usable(e,node));
  if(!options.length)return null;
  const weights=options.map(e=>AMBIENT_CLASSES[e.cls].pull*Math.min(1.5,.6+e.len/80));
  let pick=random()*weights.reduce((a,b)=>a+b,0),i=0;
  while(i<options.length-1&&pick>weights[i]){pick-=weights[i];i++;}
  const next=options[i];
  return [next,next.a===node?1:-1];
}
const turnAround=(edge,dir)=>edge.oneway?null:[edge,-dir];

// The path a car drives while it is on `edge` going `dir`: from where the previous corner left it, along the lane, then round the corner
// onto `next` ([edge, dir], or null for a dead end, where it turns round on the same street when that is allowed). Returns
// {points, cum, length, run, cornerSpeed, next}: `run` is the distance at which the corner starts.
export function legFor(edge,dir,next,{start=null}={}){
  const cls=AMBIENT_CLASSES[edge.cls],ax=axis(edge,dir),from=startNode(edge,dir),to=endNode(edge,dir);
  const s0=start??trimOf(edge,from),s1=Math.max(s0+.5,edge.len-trimOf(edge,to));
  const points=[];
  for(let s=s0;s<s1;s+=STEP){const p=at(ax.pts,ax.cum,s,cls.lane);points.push([p.x,p.z]);}
  const end=at(ax.pts,ax.cum,s1,cls.lane);points.push([end.x,end.z]);
  const run=measure(points).at(-1);
  const target=next??turnAround(edge,dir);
  let cornerSpeed=cls.speed;
  if(target){
    const [ne,nd]=target,nax=axis(ne,nd),ncls=AMBIENT_CLASSES[ne.cls];
    const n0=trimOf(ne,startNode(ne,nd)),q=at(nax.pts,nax.cum,n0,ncls.lane);
    const p0=points.at(-1),before=points[Math.max(0,points.length-3)],d0=[p0[0]-before[0],p0[1]-before[1]],l0=Math.hypot(...d0)||1;
    const p3=[q.x,q.z],d3=[q.dx,q.dz],gap=Math.hypot(p3[0]-p0[0],p3[1]-p0[1]),reach=Math.max(2.2,gap*.55);
    const p1=[p0[0]+d0[0]/l0*reach,p0[1]+d0[1]/l0*reach],p2=[p3[0]-d3[0]*reach,p3[1]-d3[1]*reach];
    for(let i=1;i<=10;i++){
      const t=i/10,u=1-t;
      points.push([0,1].map(k=>u*u*u*p0[k]+3*u*u*t*p1[k]+3*u*t*t*p2[k]+t*t*t*p3[k]));
    }
    const turn=Math.abs(d0[0]/l0*d3[1]-d0[1]/l0*d3[0]),back=(d0[0]*d3[0]+d0[1]*d3[1])/l0<-.3;
    cornerSpeed=back?3.2:turn>.5?4.5:6.5;
  }
  const cum=measure(points);
  return {points,cum,length:cum.at(-1),run,cornerSpeed,next:target,edge,dir};
}

// ---------- A window of the whole map ----------
// The network is built only for the streets around her (a square of `2 * half` m): the whole map is some 57 000 edges, tens of megabytes.
const ROAD_CELL=250;
const roadKey=(cx,cz)=>(cx+256)*1024+(cz+256);
export function indexRoads(roads){
  const usable=roads.filter(r=>AMBIENT_CLASSES[r.highway]&&!r.walk&&!r.elevated&&r.points?.length>=2),cells=new Map();
  usable.forEach((r,i)=>{
    const seen=new Set();
    for(let k=0;k<r.points.length;k++){
      const p=r.points[k],q=r.points[Math.max(0,k-1)];
      // Both ends of every segment, and the points a long one passes over, so no cell it crosses is missed.
      const steps=Math.max(1,Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/ROAD_CELL));
      for(let t=k?1:0;t<=(k?steps:0);t++){
        const x=k?q[0]+(p[0]-q[0])*t/steps:p[0],z=k?q[1]+(p[1]-q[1])*t/steps:p[1],c=roadKey(Math.floor(x/ROAD_CELL),Math.floor(z/ROAD_CELL));
        if(!seen.has(c)){seen.add(c);if(!cells.has(c))cells.set(c,[]);cells.get(c).push(i);}
      }
    }
  });
  return {roads:usable,cells};
}
export function roadsAround(index,x,z,half){
  const out=new Set(),a=Math.floor((x-half)/ROAD_CELL),b=Math.floor((x+half)/ROAD_CELL),c=Math.floor((z-half)/ROAD_CELL),d=Math.floor((z+half)/ROAD_CELL);
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)for(const r of index.cells.get(roadKey(i,j))??[])out.add(r);
  return [...out].map(i=>index.roads[i]);
}
