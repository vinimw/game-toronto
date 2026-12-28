// Spec 0234: a bounded local search for the two coyotes, through the same collision test as the player.
// No geographic imports or city-wide graph are built for this short encounter.
export function coyoteLineClear(a,b,canWalk){
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.4));
  for(let i=1;i<=n;i++)if(!canWalk(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,.22))return false;
  return true;
}
export function findCoyotePath(from,to,canWalk,{limit=7000}={}){
  if(coyoteLineClear(from,to,canWalk))return [from.slice(),to.slice()];
  const heap=[],points=new Map([['0,0',from.slice()]]),cost=new Map([['0,0',0]]),previous=new Map(),done=new Set();
  const push=(rank,id)=>{heap.push([rank,id]);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=rank)break;[heap[i],heap[p]]=[heap[p],heap[i]];i=p;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let m=i;for(const j of [i*2+1,i*2+2])if(j<heap.length&&heap[j][0]<heap[m][0])m=j;if(m===i)break;[heap[i],heap[m]]=[heap[m],heap[i]];i=m;}}return top[1];};
  const distance=p=>Math.hypot(p[0]-to[0],p[1]-to[1]);
  const span=Math.min(150,Math.hypot(to[0]-from[0],to[1]-from[1])+25);
  push(distance(from),'0,0');
  while(heap.length&&done.size<limit){
    const id=pop();if(done.has(id))continue;done.add(id);
    const p=points.get(id);
    if(distance(p)<2&&coyoteLineClear(p,to,canWalk)){
      const result=[to.slice()];let cursor=id;while(cursor){result.unshift(points.get(cursor));cursor=previous.get(cursor);}
      // Skip clear intermediate grid points, retaining every collision detour.
      const out=[result[0]];let i=0;
      while(i<result.length-1){let j=result.length-1;while(j>i+1&&!coyoteLineClear(result[i],result[j],canWalk))j--;out.push(result[j]);i=j;}
      return out;
    }
    const [ix,iz]=id.split(',').map(Number);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const nx=ix+dx,nz=iz+dz,key=nx+','+nz;if(done.has(key)||Math.abs(nx)>span||Math.abs(nz)>span)continue;
      const q=[from[0]+nx,from[1]+nz],next=cost.get(id)+Math.hypot(dx,dz);
      if(next>=(cost.get(key)??Infinity)||!coyoteLineClear(p,q,canWalk))continue;
      points.set(key,q);cost.set(key,next);previous.set(key,id);push(next+distance(q),key);
    }
  }
  return null;
}
