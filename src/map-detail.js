const pending=new WeakMap();

// Map-only geometry: never instantiates world meshes or requests scene sectors.
export function ensureMapDetail(world,onReady=()=>{}){
  if(!world.city?.overview||world.city.mapDetail||pending.has(world))return;
  const worker=new Worker(new URL('./map-detail-worker.js',import.meta.url),{type:'module'});
  pending.set(world,worker);
  const detail={tiles:[]};
  const fail=message=>{worker.terminate();console.warn('Detailed map unavailable:',message);};
  worker.onerror=event=>fail(event.message);
  worker.onmessage=({data})=>{
    if(data.type==='header')Object.assign(detail,data);
    else if(data.type==='tiles')detail.tiles.push(...data.tiles);
    else if(data.type==='error')fail(data.message);
    else if(data.type==='done'){
      worker.terminate();
      if(detail.version!==1||detail.origin?.lat!==world.origin.lat||detail.origin?.lon!==world.origin.lon){
        fail('Map origin mismatch');return;
      }
      world.city.mapDetail=detail;onReady();
    }
  };
  worker.postMessage({type:'load'});
}
