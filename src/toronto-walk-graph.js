// Pedestrian graph of the Toronto box from OSM (docs/specs/0018): sidewalks, footways, crossings,
// pedestrian ways and steps, joined where they share a mapped node. Used by the tests and the
// review walks to route between the stations along real walks (never across a road mid-block).
const WALK=new Set(['footway','path','pedestrian','steps','living_street']);
const key=([x,z])=>`${x.toFixed(2)},${z.toFixed(2)}`;
export const walkable=f=>f.kind==='path'&&WALK.has(f.tags?.highway)&&!['private','no'].includes(f.tags?.access)&&f.tags?.layer!=='1'&&f.tags?.layer!=='2'&&
  f.tags?.indoor!=='yes'&&f.tags?.tunnel!=='yes';

export function walkGraph(world,{avoid=()=>false}={}){
  const nodes=new Map(),edges=new Map();
  const node=p=>{const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,[]);}return k;};
  for(const f of world.features.filter(walkable))for(let i=1;i<f.points.length;i++){
    const a=f.points[i-1],b=f.points[i];
    if(avoid(a,b,f))continue;
    const ka=node(a),kb=node(b),length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    edges.get(ka).push({to:kb,length,osmId:f.osmId});edges.get(kb).push({to:ka,length,osmId:f.osmId});
  }
  const nearest=(p,canJoin)=>{
    const ranked=[...nodes].filter(([k])=>edges.get(k).length).map(([k,q])=>({key:k,distance:Math.hypot(q[0]-p[0],q[1]-p[1]),q})).sort((a,b)=>a.distance-b.distance);
    // With no free join (an end point off the walk), the nearest node: better a short step than no route.
    return ranked.find(item=>!canJoin||canJoin(p,item.q))??ranked[0]??{key:null,distance:Infinity};
  };
  // Shortest walk between two points (each joined to its nearest graph node).
  // `canJoin(point,node)`: whether the straight step from an end point to a graph node is free
  // (not through a door or a wall).
  function route(from,to,{canJoin=null,maxJoin=Infinity}={}){
    const start=nearest(from,canJoin),goal=nearest(to,canJoin);
    if(!start.key||!goal.key||start.distance>maxJoin||goal.distance>maxJoin)return null;
    const dist=new Map([[start.key,0]]),prev=new Map(),open=new Set([start.key]),done=new Set();
    while(open.size){
      let current=null,best=Infinity;for(const k of open){const d=dist.get(k);if(d<best){best=d;current=k;}}
      open.delete(current);done.add(current);
      if(current===goal.key)break;
      for(const edge of edges.get(current)){
        if(done.has(edge.to))continue;
        const d=best+edge.length;
        if(d<(dist.get(edge.to)??Infinity)){dist.set(edge.to,d);prev.set(edge.to,{from:current,osmId:edge.osmId});open.add(edge.to);}
      }
    }
    if(!dist.has(goal.key))return null;
    const points=[],ways=[];let k=goal.key;
    while(k){points.unshift(nodes.get(k));const p=prev.get(k);if(p&&ways[0]!==p.osmId)ways.unshift(p.osmId);k=p?.from;}
    return {points:[from,...points,to],ways,length:dist.get(goal.key)+start.distance+goal.distance,joins:[start.distance,goal.distance]};
  }
  return {nodes:nodes.size,route};
}

// The route resampled every `step` metres and pushed sideways where a bin, a pole or a trunk stands
// on the walk's centreline: the line a person walks. A detour starts `ease` metres before the thing
// and ends as far after it. Returns null when some sample has no free spot within `reach`.
// `roomy(x,z)` (optional): a stricter test (a wider body) the detour prefers where it fits, so a
// person steering loosely still clears the thing; `canWalk` is the hard limit.
export function clearRoute(points,canWalk,{step=.25,reach=2,ease=2,roomy=null}={}){
  const samples=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[-u[1],u[0]],count=Math.max(1,Math.ceil(l/step));
    for(let j=samples.length?1:0;j<=count;j++)samples.push({p:[a[0]+u[0]*l*j/count,a[1]+u[1]*l*j/count],n});
  }
  const at=(s,o)=>[s.p[0]+s.n[0]*o,s.p[1]+s.n[1]*o];
  const ok=roomy??canWalk;
  const search=(s,side,test)=>{for(let k=0;k<=reach/.2;k++)if(test(...at(s,side*k*.2)))return k*.2;return Infinity;};
  const need=(s,side)=>{const wide=search(s,side,ok);return Number.isFinite(wide)?wide:search(s,side,canWalk);};
  const blocked=samples.map(s=>!ok(...s.p));
  const out=samples.map(s=>s.p);
  const window=Math.round(ease/step);
  // Each blocked run (grown by the easing window) takes one side: the one needing the smaller shift.
  for(let i=0;i<samples.length;i++){
    if(!blocked[i])continue;
    let j=i;while(j+1<samples.length&&blocked[j+1])j++;
    const lo=Math.max(0,i-window),hi=Math.min(samples.length-1,j+window);
    let best=null;
    for(const side of [1,-1]){
      let shift=0;for(let k=i;k<=j;k++)shift=Math.max(shift,need(samples[k],side));
      if(Number.isFinite(shift)&&(!best||shift<best.shift))best={side,shift};
    }
    if(!best)return null;
    for(let k=lo;k<=hi;k++){
      const q=at(samples[k],best.side*best.shift);
      if(ok(...q)||!blocked[k]&&canWalk(...q))out[k]=q;
      else if(blocked[k]){const own=need(samples[k],best.side);if(!Number.isFinite(own))return null;out[k]=at(samples[k],best.side*own);}
    }
    i=j;
  }
  return out;
}

// Spec 0019: the corridor's walks come from the overview file (each clipped to its sector, and the
// 0018 box clipped apart), so a walk's loose end may stop a few centimetres to metres short of the
// next one. Join each loose end to the nearest point of another walk within `reach` metres.
export function stitchWalks(features,reach=3){
  const cell=reach,grid=new Map(),k=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
  for(const f of features)for(const p of f.points){const key=k(...p);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(p);}
  const links=[];
  for(const f of features)for(const e of [f.points[0],f.points.at(-1)]){
    let best=null;const cx=Math.floor(e[0]/cell),cz=Math.floor(e[1]/cell);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of grid.get((cx+i)+':'+(cz+j))??[]){
      const d=Math.hypot(q[0]-e[0],q[1]-e[1]);if(d>.01&&d<reach&&(!best||d<best.d))best={d,q};
    }
    if(best)links.push({kind:'path',tags:{highway:'footway'},points:[e,best.q],osmId:'stitch'});
  }
  return links;
}
