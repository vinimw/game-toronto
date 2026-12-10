// Sector streaming of the Toronto scene (docs/specs/0018). The city is cut into a fixed 200 m
// grid in the shared local frame, so a sector id (`toronto:<col>:<row>`) never changes when the
// box grows. Each sector's art (buildings, trees, its surroundings file) is built when the
// character comes within `loadRadius` (looking ahead along her motion), kept until she is beyond
// `retainRadius`, and disposed then. Builds run one at a time, so a frame never pays for two.

export const SECTOR_SIZE=200;
export const sectorId=(x,z,size=SECTOR_SIZE)=>`toronto:${Math.floor(x/size)}:${Math.floor(z/size)}`;
export function sectorBounds(id,size=SECTOR_SIZE){
  const [,col,row]=id.split(':').map(Number);
  return [col*size,row*size,(col+1)*size,(row+1)*size];
}
// Distance from a point to a sector's rectangle (0 inside).
export function sectorDistance([x,z],[w,n,e,s]){
  return Math.hypot(Math.max(w-x,0,x-e),Math.max(n-z,0,z-s));
}

// `sectors`: the manifest entries ({id,bounds,status,context}); `build(sector)` returns a handle
// ({dispose}) or a promise of one. Stats keep a log of activations for the review tools.
export function createSectorStreaming(sectors,build,{loadRadius=260,retainRadius=340,lookAhead=12}={}){
  const active=new Map(),pending=new Map(),failed=new Map(),log=[];
  let queue=Promise.resolve(),position=null,lastPosition=null,lastTime=0,disposed=false;
  const counts={loads:0,unloads:0,failures:0};
  const load=(sector,reason)=>{
    if(active.has(sector.id)||pending.has(sector.id))return pending.get(sector.id)??Promise.resolve(active.get(sector.id));
    // A failed sector waits before the next attempt (no retry storm from the frame loop).
    if(reason!=='prime'&&performance.now()<(failed.get(sector.id)??0))return Promise.resolve(null);
    const started=performance.now();
    const task=queue.then(async()=>{
      if(disposed)return null;
      const begun=performance.now();
      try{
        const handle=await build(sector);
        if(disposed){handle?.dispose?.();return null;}
        active.set(sector.id,handle);counts.loads++;
        log.push({id:sector.id,event:'load',reason,ms:Math.round(performance.now()-started),buildMs:Math.round(performance.now()-begun),...(handle?.timing?{timing:handle.timing}:{}),at:performance.now()});
        return handle;
      }catch(error){
        failed.set(sector.id,performance.now()+5000);counts.failures++;log.push({id:sector.id,event:'error',reason:String(error?.message??error),at:performance.now()});
        console.warn('Toronto: setor indisponível',sector.id,error);return null;
      }finally{pending.delete(sector.id);}
    });
    queue=task.then(()=>{},()=>{});
    pending.set(sector.id,task);
    return task;
  };
  const unload=id=>{
    const handle=active.get(id);if(!handle)return;
    active.delete(id);handle.dispose?.();counts.unloads++;log.push({id,event:'unload',at:performance.now()});
  };
  // Sectors to have around `point`, nearest first; the look-ahead point counts as near too.
  const wanted=(point,ahead)=>sectors.map(sector=>({sector,distance:Math.min(sectorDistance(point,sector.bounds),ahead?sectorDistance(ahead,sector.bounds):Infinity)}))
    .filter(item=>item.distance<=loadRadius).sort((a,b)=>a.distance-b.distance);
  return {
    // Load (and wait for) everything within reach of a point: arrival, spawn, quality change.
    async prime(point){
      position=point;
      await Promise.all(wanted(point,null).map(({sector})=>load(sector,'prime')));
    },
    // `velocity` (m/s, optional): the frame loop's; without it, it is estimated from the last call.
    update(point,velocity=null){
      if(!point||disposed)return;
      const now=performance.now(),dt=(now-lastTime)/1000;
      let v=velocity;
      if(!v&&lastPosition&&dt>0&&dt<1)v=[(point[0]-lastPosition[0])/dt,(point[1]-lastPosition[1])/dt];
      const ahead=v&&Math.hypot(v[0],v[1])>.3?[point[0]+v[0]*lookAhead,point[1]+v[1]*lookAhead]:null;
      lastPosition=point;lastTime=now;position=point;
      for(const {sector} of wanted(point,ahead))
        load(sector,sectorDistance(point,sector.bounds)<=loadRadius?'near':'prefetch');
      for(const id of [...active.keys()]){
        const sector=sectors.find(s=>s.id===id);
        if(sectorDistance(point,sector.bounds)>retainRadius&&!(ahead&&sectorDistance(ahead,sector.bounds)<=loadRadius))unload(id);
      }
    },
    // Rebuild what is loaded (quality change) in place.
    async rebuild(){
      const ids=[...active.keys()];for(const id of ids)unload(id);
      await Promise.all(ids.map(id=>load(sectors.find(s=>s.id===id),'rebuild')));
    },
    load:(sector,reason='near')=>load(sector,reason),
    isActive:id=>active.has(id),
    handleAt:(x,z)=>active.get(sectorId(x,z))??null,
    has:id=>active.has(id),
    handles:()=>[...active.values()],
    stats:()=>({active:[...active.keys()].sort(),pending:[...pending.keys()],...counts,log:log.slice(-60),
      sectors:sectors.map(s=>({id:s.id,status:s.status,state:active.has(s.id)?'active':pending.has(s.id)?'loading':'idle',
        distance:position?Math.round(sectorDistance(position,s.bounds)):null}))}),
    dispose(){disposed=true;for(const id of [...active.keys()])unload(id);},
  };
}
