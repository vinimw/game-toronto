import test from 'node:test';
import assert from 'node:assert/strict';
import {LoadingProgress,formatBytes,formatEta,connectionHint} from '../src/loading-progress.js';
import {AssetLoadError,createAssetFetcher} from '../src/asset-fetch.js';

const clock=()=>{let time=0;const now=()=>time;now.advance=ms=>{time+=ms;};return now;};

test('progress is the weighted sum of measured phases and never goes backwards',()=>{
  const now=clock(),progress=new LoadingProgress({now,hint:()=>({})});
  progress.begin('download',{total:1000});
  progress.advance('download',500);
  const half=progress.snapshot().fraction;
  assert.ok(half>.2&&half<.25,'half of the download phase is half of its weight: '+half);
  // Discovering more work must not move the bar back.
  progress.addTotal('download',3000);
  assert.ok(progress.snapshot().fraction>=half);
  progress.complete('download');
  progress.complete('build');
  const afterBuild=progress.snapshot().fraction;
  assert.ok(Math.abs(afterBuild-.6)<.001);
  assert.equal(progress.snapshot().phaseId,'arrival');
  progress.advance('arrival',-5); // negative adjustments clamp at zero
  assert.equal(progress.snapshot().bytesDone,4000);
  progress.complete('arrival');progress.complete('compile');progress.complete('frame');
  assert.ok(progress.snapshot().fraction<=.995,'full only after finish()');
  progress.finish();
  assert.equal(progress.snapshot().fraction,1);
  assert.equal(progress.snapshot().percent,100);
});

test('a failed attempt can take its bytes back without breaking the total',()=>{
  const progress=new LoadingProgress({now:clock(),hint:()=>({})});
  progress.begin('download',{total:100});
  progress.advance('download',60,{network:true});
  progress.advance('download',-60);
  assert.equal(progress.snapshot().bytesDone,0);
  progress.advance('download',100,{network:true});
  assert.equal(progress.snapshot().bytesDone,100);
});

test('speed and ETA come from measured network bytes, and cache bytes do not count as speed',()=>{
  const now=clock(),progress=new LoadingProgress({now,hint:()=>({})});
  progress.begin('download',{total:10*1024*1024});
  progress.advance('download',2*1024*1024); // cache hit: no network flag
  assert.equal(progress.snapshot().speed,0);
  assert.equal(progress.snapshot().etaSeconds,null);
  for(let i=0;i<8;i++){now.advance(250);progress.advance('download',256*1024,{network:true});}
  const snapshot=progress.snapshot();
  assert.ok(snapshot.speed>900*1024&&snapshot.speed<1100*1024,'about 1 MiB/s: '+snapshot.speed);
  assert.ok(snapshot.etaSeconds>5&&snapshot.etaSeconds<8,'6 MiB left at 1 MiB/s: '+snapshot.etaSeconds);
  assert.equal(snapshot.slow,false);
  assert.equal(snapshot.networkBytes,2*1024*1024);
});

test('slow connection is reported from the API hint or from measured throughput',()=>{
  const now=clock(),progress=new LoadingProgress({now,hint:()=>({slow:false})});
  progress.begin('download',{total:9*1024*1024});
  for(let i=0;i<16;i++){now.advance(250);progress.advance('download',20*1024,{network:true});}
  assert.equal(progress.snapshot().slow,true,'80 KiB/s with 8 MiB left after 4 s');
  assert.equal(new LoadingProgress({hint:()=>connectionHint({effectiveType:'3g'})}).snapshot().slow,true);
  assert.equal(connectionHint({effectiveType:'4g',saveData:true}).saveData,true);
  assert.deepEqual(connectionHint(undefined),{saveData:false,slow:false,verySlow:false,type:null});
  assert.equal(connectionHint({effectiveType:'2g'}).verySlow,true);
  assert.equal(connectionHint({effectiveType:'3g'}).verySlow,false);
});

test('errors are surfaced in the snapshot and cleared when the phase restarts',()=>{
  const progress=new LoadingProgress({now:clock(),hint:()=>({})});
  progress.fail(new Error('rede'));
  assert.equal(progress.snapshot().error.message,'rede');
  progress.begin('download',{total:1});
  assert.equal(progress.snapshot().error,null);
  assert.throws(()=>progress.begin('nope'),/Unknown loading phase/);
});

test('byte and time formatting use English units',()=>{
  assert.equal(formatBytes(0),'0 KiB');
  assert.equal(formatBytes(2048),'2 KiB');
  assert.equal(formatBytes(9710896),'9.3 MiB');
  assert.equal(formatEta(0.4),'almost ready');
  assert.equal(formatEta(12.2),'about 12 s');
  assert.equal(formatEta(125),'about 2 min 5 s');
  assert.equal(formatEta(Infinity),'');
});

// ---- asset fetcher ------------------------------------------------------------
const bytesOf=(length,seed=1)=>Uint8Array.from({length},(_,i)=>(i*seed)%251);
const streamOf=(array,size=100)=>new ReadableStream({start(controller){
  for(let i=0;i<array.length;i+=size)controller.enqueue(array.slice(i,i+size));
  controller.close();
}});
function memoryCaches(){
  const stores=new Map();
  return {stores,async open(name){
    if(!stores.has(name))stores.set(name,new Map());
    const map=stores.get(name);
    return {
      async match(key){const item=map.get(key);return item?new Response(item.slice(0)):undefined;},
      async put(key,response){map.set(key,await response.arrayBuffer());},
      async delete(key){const request=typeof key==='string'?key:key.url;return map.delete(request);},
      async keys(){return [...map.keys()].map(url=>({url}));},
    };
  }};
}
const manifestFor=(path,array,v='abc')=>({[path]:{bytes:array.length,v}});
const resolveUrl=path=>'/base/'+path;
const quick={retryDelays:[0,1,1],wait:async()=>{},stallMs:40};

test('downloads stream real bytes, check the manifest size and cache by versioned key',async()=>{
  const data=bytesOf(1050),caches=memoryCaches(),calls=[];
  const assets=createAssetFetcher({manifest:manifestFor('a.bin',data),cacheStorage:caches,resolveUrl,...quick,
    fetchFn:async url=>{calls.push(url);return new Response(streamOf(data));}});
  const reports=[];
  const buffer=await assets.load('a.bin',{onBytes:(bytes,cached)=>reports.push([bytes,cached])});
  assert.deepEqual(new Uint8Array(buffer),data);
  assert.deepEqual(calls,['/base/a.bin?v=abc']);
  assert.equal(reports.length,11);
  assert.equal(reports.reduce((sum,[bytes])=>sum+bytes,0),1050);
  assert.ok(reports.every(([,cached])=>!cached));
  assert.deepEqual([...caches.stores.get('toronto-live-assets-v1').keys()],['/base/a.bin?v=abc']);
  // Second visit: served from the cache, full size reported at once, no network.
  const second=[];
  await assets.load('a.bin',{onBytes:(bytes,cached)=>second.push([bytes,cached])});
  assert.deepEqual(second,[[1050,true]]);
  assert.equal(calls.length,1);
  assert.equal(assets.stats.cacheHits,1);
  assert.equal(assets.stats.networkBytes,1050);
});

test('a truncated download is retried and counted once',async()=>{
  const data=bytesOf(500);
  let attempts=0;
  const assets=createAssetFetcher({manifest:manifestFor('b.bin',data),cacheStorage:null,resolveUrl,...quick,
    fetchFn:async()=>++attempts===1?new Response(streamOf(data.slice(0,300))):new Response(streamOf(data))});
  let counted=0;
  const buffer=await assets.load('b.bin',{onBytes:bytes=>{counted+=bytes;}});
  assert.equal(attempts,2);
  assert.equal(buffer.byteLength,500);
  assert.equal(counted,500,'bytes of the failed attempt were taken back');
  assert.equal(assets.stats.retries,1);
});

test('server errors are retried, client errors are not, and the final error is clear',async()=>{
  let calls=0;
  const flaky=createAssetFetcher({manifest:{},cacheStorage:null,resolveUrl,...quick,
    fetchFn:async()=>++calls<3?new Response('x',{status:503}):new Response(streamOf(bytesOf(10)))});
  assert.equal((await flaky.load('c.bin')).byteLength,10);
  assert.equal(calls,3);

  let missing=0;
  const gone=createAssetFetcher({manifest:{},cacheStorage:null,resolveUrl,...quick,
    fetchFn:async()=>{missing++;return new Response('no',{status:404});}});
  await assert.rejects(gone.load('d.bin'),error=>{
    assert.ok(error instanceof AssetLoadError);
    assert.equal(error.status,404);
    assert.equal(error.path,'d.bin');
    assert.match(error.message,/download d\.bin.*404/);
    return true;
  });
  assert.equal(missing,1);

  const offline=createAssetFetcher({manifest:{},cacheStorage:null,resolveUrl,...quick,
    fetchFn:async()=>{throw new TypeError('Failed to fetch');}});
  await assert.rejects(offline.load('e.bin'),error=>error.status===null&&/no network response/.test(error.message)&&error.attempts===3);
});

test('a download that stops sending bytes is cancelled and retried',async()=>{
  let calls=0;
  const assets=createAssetFetcher({manifest:{},cacheStorage:null,resolveUrl,...quick,
    fetchFn:async(url,{signal})=>{
      if(++calls===1){
        return new Response(new ReadableStream({start(controller){
          controller.enqueue(new Uint8Array(5));
          signal.addEventListener('abort',()=>controller.error(signal.reason));
        }}));
      }
      return new Response(streamOf(bytesOf(20)));
    }});
  let counted=0;
  const buffer=await assets.load('f.bin',{onBytes:bytes=>{counted+=bytes;}});
  assert.equal(calls,2);
  assert.equal(buffer.byteLength,20);
  assert.equal(counted,20);
});

test('simultaneous requests share one download and callers can abort independently',async()=>{
  const data=bytesOf(300);
  let calls=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const assets=createAssetFetcher({manifest:manifestFor('g.bin',data),cacheStorage:null,resolveUrl,...quick,
    fetchFn:async()=>{calls++;await gate;return new Response(streamOf(data));}});
  const controller=new AbortController();
  const a=assets.load('g.bin');
  const b=assets.load('g.bin');
  const cancelled=assets.load('g.bin',{signal:controller.signal});
  controller.abort();
  release();
  const [first,second]=await Promise.all([a,b]);
  await assert.rejects(cancelled,error=>error.name==='AbortError');
  assert.equal(calls,1);
  assert.deepEqual(new Uint8Array(first),new Uint8Array(second));
  assert.notEqual(first,second,'followers get their own copy');
});

test('a cached copy with the wrong size is discarded and downloaded again',async()=>{
  const data=bytesOf(64),caches=memoryCaches();
  const cache=await caches.open('toronto-live-assets-v1');
  await cache.put('/base/h.bin?v=abc',new Response(new Uint8Array(10)));
  let calls=0;
  const assets=createAssetFetcher({manifest:manifestFor('h.bin',data),cacheStorage:caches,resolveUrl,...quick,
    fetchFn:async()=>{calls++;return new Response(streamOf(data));}});
  assert.equal((await assets.load('h.bin')).byteLength,64);
  assert.equal(calls,1);
});

test('without Cache Storage or with a broken one the game still downloads',async()=>{
  const data=bytesOf(40);
  const broken={open:async()=>{throw new Error('SecurityError');}};
  for(const cacheStorage of [undefined,null,broken]){
    const assets=createAssetFetcher({manifest:manifestFor('i.bin',data),cacheStorage,resolveUrl,...quick,
      fetchFn:async()=>new Response(streamOf(data))});
    assert.equal((await assets.load('i.bin')).byteLength,40);
  }
});

test('prune removes cached files that are not part of the current build',async()=>{
  const caches=memoryCaches(),cache=await caches.open('toronto-live-assets-v1');
  for(const key of ['/base/a.bin?v=old','/base/a.bin?v=new','/base/gone.bin?v=1'])await cache.put(key,new Response('x'));
  const assets=createAssetFetcher({manifest:{'a.bin':{bytes:1,v:'new'}},cacheStorage:caches,resolveUrl,...quick});
  assert.equal(await assets.prune(),2);
  assert.deepEqual([...caches.stores.get('toronto-live-assets-v1').keys()],['/base/a.bin?v=new']);
});

test('a request that joins a download in progress is credited with the bytes already received',async()=>{
  const data=bytesOf(300);
  let controller;
  const assets=createAssetFetcher({manifest:manifestFor('j.bin',data),cacheStorage:null,resolveUrl,...quick,stallMs:5000,
    fetchFn:async()=>new Response(new ReadableStream({start(c){controller=c;c.enqueue(data.slice(0,100));}}))});
  const background=assets.load('j.bin');
  await new Promise(resolve=>setTimeout(resolve,5));
  const reports=[];
  const joined=assets.load('j.bin',{onBytes:(bytes,cached)=>reports.push([bytes,cached])});
  controller.enqueue(data.slice(100));controller.close();
  await Promise.all([background,joined]);
  assert.deepEqual(reports,[[100,false],[200,false]]);
});

// Spec 0101: map data regenerated while the dev server runs (its manifest is from when it started).
test('a whole file newer than the manifest is used but not cached; a short one is still refused',async()=>{
  const data=bytesOf(90),caches=memoryCaches(),manifest={'m.json':{bytes:64,v:'old'}};let calls=0;
  const serve=headers=>async()=>{calls++;return new Response(streamOf(data),{headers});};
  const newer=createAssetFetcher({manifest,cacheStorage:caches,resolveUrl,...quick,fetchFn:serve({'content-length':'90'})});
  assert.deepEqual(new Uint8Array(await newer.load('m.json')),data);
  assert.equal(calls,1,'no retries');
  assert.equal(await newer.isCached('m.json'),false,'not kept under the old version');
  for(const headers of [{'content-length':'120'},{},{'content-length':'90','content-encoding':'gzip'}]){
    const short=createAssetFetcher({manifest,cacheStorage:memoryCaches(),resolveUrl,...quick,fetchFn:serve(headers)});
    await assert.rejects(short.load('m.json'),/Could not download/);
  }
});
