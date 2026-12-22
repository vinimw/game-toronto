import {assetUrl} from './asset-url.js';

// Single entry point for downloading game files. It reports real bytes, keeps
// finished files in the Cache Storage under a content-versioned key (no service
// worker), retries stalled or broken downloads and fails with a clear message.
// Build-time sizes and versions are injected by vite.config.js.
export const assetManifest=typeof __ASSET_MANIFEST__==='undefined'?{}:__ASSET_MANIFEST__;

const CACHE_NAME='toronto-live-assets-v1';
const RETRY_DELAYS=[0,600,1800];
const STALL_MS=15000;
// Small files (JSON, GLB trees, textures) stay in RAM for the session so a
// second use never depends on the browser cache. The 9.7 MB avatar does not.
const MEMORY_FILE_LIMIT=1024*1024;
const MEMORY_BUDGET=4*1024*1024;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export class AssetLoadError extends Error{
  constructor(path,{status=null,cause=null,attempts=1}={}){
    const reason=status?'the server answered '+status:'no network response';
    super('Could not download '+path.split('/').pop()+' ('+reason+').');
    Object.assign(this,{name:'AssetLoadError',path,status,attempts,cause});
  }
}

const abortError=signal=>signal?.reason??new DOMException('Aborted','AbortError');
const retryable=status=>status===null||status===408||status===425||status===429||status>=500;

export function createAssetFetcher({
  fetchFn=globalThis.fetch?.bind(globalThis),
  cacheStorage=globalThis.caches,
  manifest=assetManifest,
  resolveUrl=assetUrl,
  cacheName=CACHE_NAME,
  retryDelays=RETRY_DELAYS,
  stallMs=STALL_MS,
  wait=sleep,
}={}){
  const listeners=new Set();
  const inFlight=new Map();
  const memory=new Map();
  let memoryBytes=0;
  const stats={networkBytes:0,cachedBytes:0,downloads:0,cacheHits:0,retries:0,cacheErrors:0};
  let cachePromise;

  const emit=event=>{for(const listener of listeners)listener(event);};
  const versionedUrl=path=>{
    const url=resolveUrl(path),entry=manifest[path];
    return entry?url+(url.includes('?')?'&':'?')+'v='+entry.v:url;
  };
  const openCache=()=>cachePromise??=(async()=>{
    try{return cacheStorage?await cacheStorage.open(cacheName):null;}
    catch{stats.cacheErrors++;return null;}
  })();

  function remember(key,buffer){
    if(buffer.byteLength>MEMORY_FILE_LIMIT||memory.has(key))return;
    memory.set(key,buffer);memoryBytes+=buffer.byteLength;
    while(memoryBytes>MEMORY_BUDGET){
      const [oldest,value]=memory.entries().next().value;
      memory.delete(oldest);memoryBytes-=value.byteLength;
    }
  }

  async function fromCache(path,key){
    if(memory.has(key))return memory.get(key).slice(0);
    const cache=await openCache();
    if(!cache)return null;
    try{
      const response=await cache.match(key);
      if(!response)return null;
      const buffer=await response.arrayBuffer();
      const expected=manifest[path]?.bytes;
      if(expected!==undefined&&buffer.byteLength!==expected){await cache.delete(key);return null;}
      return buffer;
    }catch{stats.cacheErrors++;return null;}
  }

  async function store(key,buffer){
    const cache=await openCache();
    if(!cache)return;
    try{await cache.put(key,new Response(buffer.slice(0)));}
    catch{stats.cacheErrors++;} // Quota or private mode: the HTTP cache still helps.
  }

  async function attempt(path,url,report){
    const controller=new AbortController();
    let timer;
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(new Error('stalled')),stallMs);};
    let received=0;
    try{
      arm();
      const response=await fetchFn(url,{signal:controller.signal});
      if(!response.ok)throw Object.assign(new Error('HTTP '+response.status),{status:response.status});
      const expected=manifest[path]?.bytes;
      let buffer;
      if(response.body?.getReader){
        const reader=response.body.getReader(),chunks=[];
        for(;;){
          const {done,value}=await reader.read();
          if(done)break;
          arm();
          chunks.push(value);received+=value.byteLength;report(value.byteLength);
        }
        const merged=new Uint8Array(received);
        let offset=0;
        for(const chunk of chunks){merged.set(chunk,offset);offset+=chunk.byteLength;}
        buffer=merged.buffer;
      }else{
        buffer=await response.arrayBuffer();received=buffer.byteLength;report(received);
      }
      if(expected===undefined||received===expected)return {buffer,current:true};
      // Spec 0101: the server sent all the bytes it announced, so the file is whole and only newer than the manifest (the
      // dev server embeds the manifest when it starts, and the map data changes under it).
      const announced=response.headers?.get('content-encoding')?null:response.headers?.get('content-length');
      if(announced&&Number(announced)===received)return {buffer,current:false};
      throw new Error('Incomplete file: '+received+' of '+expected+' bytes');
    }catch(error){
      if(received)report(-received); // The next attempt counts these bytes again.
      throw error;
    }finally{clearTimeout(timer);}
  }

  async function download(path,key,report){
    let last;
    for(let index=0;index<retryDelays.length;index++){
      if(retryDelays[index])await wait(retryDelays[index]);
      try{
        stats.downloads++;
        return await attempt(path,key,report);
      }catch(error){
        last=error;
        if(!retryable(error.status??null))break;
        stats.retries++;
        emit({type:'retry',path,attempt:index+1,error});
      }
    }
    throw new AssetLoadError(path,{status:last?.status??null,cause:last,attempts:retryDelays.length});
  }

  function load(path,{signal,onBytes}={}){
    signal?.throwIfAborted();
    const key=versionedUrl(path);
    let entry=inFlight.get(key);
    const first=!entry;
    if(first){
      const subscribers=new Set();
      entry={subscribers,promise:null};
      const report=(bytes,cached=false)=>{
        entry.received=Math.max(0,(entry.received??0)+bytes);
        entry.cached=cached;
        if(cached)stats.cachedBytes+=bytes;else stats.networkBytes+=bytes;
        emit({type:'bytes',path,bytes,cached});
        for(const subscriber of subscribers)subscriber(bytes,cached);
      };
      entry.promise=(async()=>{
        try{
          const cached=await fromCache(path,key);
          if(cached){stats.cacheHits++;remember(key,cached);report(cached.byteLength,true);return cached;}
          const {buffer,current}=await download(path,key,report);
          // A newer file does not belong under the key of the version this build knows.
          if(current){remember(key,buffer);await store(key,buffer);}
          return buffer;
        }finally{inFlight.delete(key);}
      })();
      inFlight.set(key,entry);
    }
    // A follower joins mid-flight and is credited with bytes already received.
    if(onBytes){
      if(!first&&entry.received)onBytes(entry.received,entry.cached);
      entry.subscribers.add(onBytes);
    }
    const promise=first?entry.promise:entry.promise.then(buffer=>buffer.slice(0));
    if(!signal)return promise;
    return new Promise((resolve,reject)=>{
      const abort=()=>reject(abortError(signal));
      signal.addEventListener('abort',abort,{once:true});
      promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
    });
  }

  // Removes cached files whose version is no longer part of this build.
  async function prune(){
    const cache=await openCache();
    if(!cache)return 0;
    try{
      const keep=new Set(Object.keys(manifest).map(versionedUrl));
      let removed=0;
      for(const request of await cache.keys()){
        const url=new URL(request.url,globalThis.location?.href??'http://localhost/');
        const relative=url.pathname+url.search;
        const matches=[...keep].some(item=>{
          const kept=new URL(item,url.href);
          return kept.pathname+kept.search===relative;
        });
        if(!matches&&await cache.delete(request))removed++;
      }
      return removed;
    }catch{stats.cacheErrors++;return 0;}
  }

  return {
    load,prune,versionedUrl,stats,
    expectedBytes:path=>manifest[path]?.bytes??0,
    isCached:async path=>Boolean(await (await openCache())?.match(versionedUrl(path)).catch(()=>null)),
    subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
  };
}

// Development-only network simulation for manual checks:
//   ?throttle=400  limits downloads to 400 KiB/s
//   ?fail=north-gate  answers 503 to every URL containing that text
//   ?flaky=north-gate  fails the first two attempts for matching URLs
// Vite removes this branch from production builds.
function developmentFetch(){
  const flags=new URLSearchParams(globalThis.location?.search??'');
  const throttle=Number(flags.get('throttle')),fail=flags.get('fail'),flaky=flags.get('flaky');
  if(!throttle&&!fail&&!flaky)return undefined;
  const attempts=new Map();
  return async(url,init)=>{
    const text=String(url);
    if(fail&&text.includes(fail))return new Response('simulated failure',{status:503});
    if(flaky&&text.includes(flaky)&&(attempts.set(text,(attempts.get(text)??0)+1).get(text)<=2))return new Response('simulated failure',{status:503});
    const response=await fetch(url,init);
    if(!throttle||!response.body)return response;
    const reader=response.body.getReader(),slice=16*1024;
    return new Response(new ReadableStream({
      async pull(controller){
        const {done,value}=await reader.read();
        if(done)return controller.close();
        for(let offset=0;offset<value.length;offset+=slice){
          const part=value.subarray(offset,offset+slice);
          await new Promise(resolve=>setTimeout(resolve,part.length/(throttle*1024)*1000));
          controller.enqueue(part);
        }
      },
    }),{status:response.status,headers:response.headers});
  };
}

export const assets=createAssetFetcher(import.meta.env?.DEV?{fetchFn:developmentFetch()}:{});
