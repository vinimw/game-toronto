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

// Spec 0208: how much of her pace she keeps, walking towards `heading` ([dx, dz], any length), when a street block that is still being built
// (`unbuilt(sectorId)`) lies ahead. A point every 8 m up to PACE_REACH; the first unbuilt one decides: the nearer, the slower, never below PACE_MIN.
export const PACE_REACH=70,PACE_MIN=.12;
export function paceTowardsUnbuilt(position,heading,unbuilt){
  const length=heading?Math.hypot(heading[0],heading[1]):0;
  if(!position||!(length>0))return 1;
  const ux=heading[0]/length,uz=heading[1]/length;
  for(let d=0;d<=PACE_REACH;d+=8)
    if(unbuilt(sectorId(position[0]+ux*d,position[1]+uz*d)))return Math.max(PACE_MIN,Math.min(1,d/PACE_REACH));
  return 1;
}

// Spec 0101: where she is and will be: her position, then a point every sector along the look-ahead, each with the metres
// she runs to get there. At running speeds the look-ahead is several sectors long, and all of them are on her way.
const lookAheadPoints=(point,v,seconds)=>{
  const speed=v?Math.hypot(v[0],v[1]):0;if(speed<=.3)return [{point,run:0}];
  const run=speed*seconds,steps=Math.ceil(run/SECTOR_SIZE);
  return Array.from({length:steps+1},(_,i)=>({point:[point[0]+v[0]*seconds*i/steps,point[1]+v[1]*seconds*i/steps],run:run*i/steps}));
};

// `sectors`: the manifest entries ({id,bounds,status,context}); `build(sector,data)` returns a handle
// ({dispose}) or a promise of one. Stats keep a log of activations for the review tools.
// Spec 0101: `prepare(sector)` (the download) runs for a few sectors at a time, outside the build queue, so a slow or
// failing file never holds the others. Builds still run one at a time, the sector she reaches first before the rest, and a
// waiting sector she has left behind is dropped.
export function createSectorStreaming(sectors,build,{prepare=null,loadRadius=260,retainRadius=340,lookAhead=12,downloads=4,retryMs=5000,maxRetryMs=30000}={}){
  const byId=new Map(sectors.map(s=>[s.id,s]));
  const active=new Map(),pending=new Map(),failed=new Map(),log=[];
  let building=false,preparing=0,position=null,lastPosition=null,lastTime=0,disposed=false;
  const counts={loads:0,unloads:0,failures:0,dropped:0};
  const settle=(entry,handle)=>{if(pending.get(entry.sector.id)===entry)pending.delete(entry.sector.id);entry.resolve(handle);};
  const fail=(entry,error)=>{
    const {id}=entry.sector,tries=(failed.get(id)?.tries??0)+1;
    failed.set(id,{tries,until:performance.now()+Math.min(maxRetryMs,retryMs*2**(tries-1))});
    counts.failures++;log.push({id,event:'error',reason:String(error?.message??error),at:performance.now()});
    console.warn('Toronto: sector unavailable',id,error);settle(entry,null);
  };
  const waiting=state=>[...pending.values()].filter(e=>e.state===state).sort((a,b)=>a.priority-b.priority);
  const startPrepare=async entry=>{
    entry.state='preparing';preparing++;
    try{entry.data=await prepare(entry.sector);entry.state='ready';}
    catch(error){entry.state='failed';if(pending.get(entry.sector.id)===entry)fail(entry,error);}
    finally{preparing--;pump();}
  };
  const startBuild=async entry=>{
    entry.state='building';building=true;
    const {sector,reason,started}=entry,begun=performance.now();
    try{
      const handle=await build(sector,entry.data);
      if(disposed){handle?.dispose?.();settle(entry,null);return;}
      active.set(sector.id,handle);failed.delete(sector.id);counts.loads++;
      log.push({id:sector.id,event:'load',reason,ms:Math.round(performance.now()-started),buildMs:Math.round(performance.now()-begun),...(handle?.timing?{timing:handle.timing}:{}),at:performance.now()});
      settle(entry,handle);
    }catch(error){fail(entry,error);}
    finally{building=false;pump();}
  };
  function pump(){
    if(disposed)return;
    if(prepare)for(const entry of waiting('queued')){if(preparing>=downloads)break;startPrepare(entry);}
    if(!building){const next=waiting(prepare?'ready':'queued')[0];if(next)startBuild(next);}
  }
  // `pinned`: someone waits for it (arrival, spawn, quality change), so it is never dropped.
  const request=(sector,reason,priority)=>{
    const {id}=sector,pinned=reason==='prime'||reason==='rebuild';
    if(active.has(id))return Promise.resolve(active.get(id));
    let entry=pending.get(id);
    if(entry){entry.pinned||=pinned;entry.priority=priority;return entry.promise;}
    // A failed sector waits before the next attempt (no retry storm from the frame loop).
    if(reason!=='prime'&&performance.now()<(failed.get(id)?.until??0))return Promise.resolve(null);
    entry={sector,reason,priority,pinned,state:'queued',data:undefined,started:performance.now()};
    entry.promise=new Promise(resolve=>{entry.resolve=resolve;});
    pending.set(id,entry);
    return entry.promise;
  };
  const load=(sector,reason)=>{
    const promise=request(sector,reason,position?sectorDistance(position,sector.bounds):0);pump();return promise;
  };
  const unload=id=>{
    const handle=active.get(id);if(!active.has(id))return;
    active.delete(id);handle?.dispose?.();counts.unloads++;log.push({id,event:'unload',at:performance.now()});
  };
  // Sectors to have around her and along her way, the first she reaches first.
  const wanted=points=>{
    const out=[];
    for(const sector of sectors){
      let priority=Infinity;
      for(const {point,run} of points){const d=sectorDistance(point,sector.bounds);if(d<=loadRadius)priority=Math.min(priority,run+d);}
      if(priority<Infinity)out.push({sector,priority});
    }
    return out.sort((a,b)=>a.priority-b.priority);
  };
  return {
    // Load (and wait for) everything within reach of a point: arrival, spawn, quality change.
    async prime(point){
      position=point;
      await Promise.all(wanted([{point,run:0}]).map(({sector})=>load(sector,'prime')));
    },
    // `velocity` (m/s, optional): the frame loop's; without it, it is estimated from the last call.
    update(point,velocity=null){
      if(!point||disposed)return;
      const now=performance.now(),dt=(now-lastTime)/1000;
      let v=velocity;
      if(!v&&lastPosition&&dt>0&&dt<1)v=[(point[0]-lastPosition[0])/dt,(point[1]-lastPosition[1])/dt];
      lastPosition=point;lastTime=now;position=point;
      const near=wanted(lookAheadPoints(point,v,lookAhead)),keep=new Set(near.map(({sector})=>sector.id));
      for(const [id,entry] of [...pending])
        if(!entry.pinned&&entry.state!=='building'&&!keep.has(id)&&sectorDistance(point,entry.sector.bounds)>retainRadius){counts.dropped++;settle(entry,null);}
      for(const {sector,priority} of near)
        request(sector,sectorDistance(point,sector.bounds)<=loadRadius?'near':'prefetch',priority);
      for(const id of [...active.keys()])
        if(!keep.has(id)&&sectorDistance(point,byId.get(id).bounds)>retainRadius)unload(id);
      pump();
    },
    // Rebuild what is loaded (quality change) in place.
    async rebuild(){
      const ids=[...active.keys()];for(const id of ids)unload(id);
      await Promise.all(ids.map(id=>load(byId.get(id),'rebuild')));
    },
    load:(sector,reason='near')=>load(sector,reason),
    isActive:id=>active.has(id),
    handleAt:(x,z)=>active.get(sectorId(x,z))??null,
    has:id=>active.has(id),
    // Part of the city, but not built yet (still loading, or its download failed and will be tried again).
    isLoading:id=>byId.has(id)&&!active.has(id),
    handles:()=>[...active.values()],
    stats:()=>({active:[...active.keys()].sort(),pending:[...pending.keys()],...counts,log:log.slice(-60),
      sectors:sectors.map(s=>({id:s.id,status:s.status,state:active.has(s.id)?'active':pending.has(s.id)?'loading':'idle',
        distance:position?Math.round(sectorDistance(position,s.bounds)):null}))}),
    dispose(){disposed=true;for(const entry of [...pending.values()])if(entry.state!=='building')settle(entry,null);for(const id of [...active.keys()])unload(id);},
  };
}
