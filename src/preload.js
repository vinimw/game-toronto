// Downloads a list of files with aggregated, measured progress.
export function totalBytes(paths,expectedBytes){
  return paths.reduce((sum,path)=>sum+expectedBytes(path),0);
}

export async function preloadAssets(paths,{assets,progress,signal,concurrency=3,phase='download'}){
  const queue=[...new Set(paths)];
  progress?.begin(phase,{total:0});
  progress?.addTotal(phase,totalBytes(queue,assets.expectedBytes));
  let next=0;
  const worker=async()=>{
    while(next<queue.length){
      signal?.throwIfAborted();
      const path=queue[next++];
      await assets.load(path,{signal,onBytes:(bytes,cached)=>progress?.advance(phase,bytes,{network:!cached&&bytes>0})});
    }
  };
  await Promise.all(Array.from({length:Math.min(concurrency,queue.length)},worker));
}

// Low-priority warm-up while the player explores: one file at a time, only
// when the browser is idle, and silent about failures (the later blocking
// download shows any real error with a retry).
export function prefetchAssets(paths,{assets,idle=callback=>setTimeout(callback,250),signal}){
  return new Promise(resolve=>{
    const queue=[...new Set(paths)];
    const step=()=>{
      if(signal?.aborted||!queue.length)return resolve();
      assets.load(queue.shift(),{signal}).catch(()=>{}).finally(()=>idle(step));
    };
    idle(step);
  });
}
