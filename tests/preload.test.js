import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {buildAssetManifest} from '../tools/asset-manifest.mjs';
import {avatarAsset,parkAssets,regionAssets,shouldPrefetch} from '../src/preload-plan.js';
import {preloadAssets,prefetchAssets,totalBytes} from '../src/preload.js';
import {LoadingProgress} from '../src/loading-progress.js';
import {SceneManager} from '../src/scene-manager.js';
import {WorldStreaming} from '../src/world-streaming.js';
import {regionManifest} from '../src/regions.js';
import {makeTorontoWorld} from '../src/scenes/toronto.js';
import {buildWorld} from '../src/world.js';
import {createCharacter} from '../src/character.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('the build manifest lists every public file with its real size and a stable version',async()=>{
  const manifest=await buildAssetManifest('public');
  const files=async directory=>(await Promise.all((await readdir(directory,{withFileTypes:true})).map(async entry=>
    entry.isDirectory()?(await files(directory+'/'+entry.name)).map(file=>entry.name+'/'+file):[entry.name]))).flat();
  assert.deepEqual(Object.keys(manifest).sort(),(await files('public')).sort());
  for(const [path,{bytes,v}] of Object.entries(manifest)){
    assert.equal((await readFile('public/'+path)).length,bytes);
    assert.match(v,/^[0-9a-f]{10}$/);
  }
  assert.deepEqual(await buildAssetManifest('public'),manifest);
});

test('every file the park preload plan needs is in the manifest, and the plan follows quality',async()=>{
  const manifest=await buildAssetManifest('public');
  for(const quality of ['low','balanced','high']){
    const paths=parkAssets({expanded:true,quality});
    assert.equal(new Set(paths).size,paths.length,'no duplicates');
    for(const path of paths)assert.ok(manifest[path],'missing from public/: '+path);
  }
  assert.ok(manifest[avatarAsset]);
  const high=parkAssets({expanded:true,quality:'high'}),low=parkAssets({expanded:true,quality:'low'});
  assert.ok(high.includes('assets/north-entrance/sakura-19-high.glb'));
  assert.ok(low.includes('assets/north-entrance/sakura-19-low.glb'));
  assert.ok(!low.includes('assets/north-entrance/sakura-19-high.glb'));
  assert.ok(high.includes('data/high-park-terrain.json')&&high.includes('assets/north-entrance/north-gate.glb'));
  assert.deepEqual(parkAssets({expanded:false}),['data/high-park.osm.json']);
  assert.deepEqual(regionAssets('toronto',{expanded:true}),[]);
  const bytes=totalBytes(high,path=>manifest[path].bytes);
  assert.ok(bytes>3*1024*1024&&bytes<5*1024*1024,'park download is a few MiB: '+bytes);
});

test('prefetch is skipped for data saver, 2G and the DEMO map',()=>{
  assert.equal(shouldPrefetch({}),true);
  assert.equal(shouldPrefetch({saveData:true}),false);
  assert.equal(shouldPrefetch({verySlow:true}),false);
  assert.equal(shouldPrefetch({demo:true}),false);
});

test('preload aggregates expected bytes up front and counts real and cached bytes',async()=>{
  const sizes={'a':300,'b':500,'c':200};
  const loads=[];
  const assets={expectedBytes:path=>sizes[path],async load(path,{onBytes}){
    loads.push(path);
    onBytes(sizes[path]/2,path==='c');
    await settle();
    onBytes(sizes[path]/2,path==='c');
    return new ArrayBuffer(sizes[path]);
  }};
  const progress=new LoadingProgress({now:()=>0,hint:()=>({})});
  await preloadAssets(['a','b','c','a'],{assets,progress,concurrency:2});
  const snapshot=progress.snapshot();
  assert.deepEqual(loads.sort(),['a','b','c']);
  assert.equal(snapshot.bytesTotal,1000);
  assert.equal(snapshot.bytesDone,1000);
  assert.equal(snapshot.networkBytes,800,'cached bytes do not count as network');
});

test('a failed preload surfaces the error and a retry can start from the same totals',async()=>{
  let fail=true;
  const assets={expectedBytes:()=>10,async load(path,{onBytes}){if(fail)throw new Error('503');onBytes(10,false);return new ArrayBuffer(10);}};
  const progress=new LoadingProgress({now:()=>0,hint:()=>({})});
  await assert.rejects(preloadAssets(['x'],{assets,progress}),/503/);
  fail=false;
  progress.reset();
  await preloadAssets(['x'],{assets,progress});
  assert.equal(progress.snapshot().bytesDone,10);
});

test('prefetch walks the list one file at a time, ignores failures and can be aborted',async()=>{
  const order=[];let active=0,peak=0;
  const assets={async load(path){
    order.push(path);peak=Math.max(peak,++active);
    await settle();active--;
    if(path==='bad')throw new Error('offline');
    return new ArrayBuffer(1);
  }};
  await prefetchAssets(['a','bad','c'],{assets,idle:callback=>setImmediate(callback)});
  assert.deepEqual(order,['a','bad','c']);
  assert.equal(peak,1);
  const controller=new AbortController();
  const stopped=[];
  const second={async load(path){stopped.push(path);controller.abort();return new ArrayBuffer(1);}};
  await prefetchAssets(['x','y','z'],{assets:second,idle:callback=>setImmediate(callback),signal:controller.signal});
  assert.deepEqual(stopped,['x']);
});

// ---- scene manager phases ---------------------------------------------------
const loadDemo=async definition=>({...(await import('../src/demo-world.js')).makeDemoWorld(),origin:{...definition.demoOrigin}});
function makeManager(options={}){
  const avatar=createCharacter(new THREE.Group());
  return new SceneManager({manifest:regionManifest,loadRegion:async definition=>definition.id==='toronto'?makeTorontoWorld(definition):loadDemo(definition),
    buildScene:buildWorld,avatar,...options});
}

test('scene loading reports every phase in order, downloads first, warms up after activation',async()=>{
  const events=[],progress=new LoadingProgress({now:()=>0,hint:()=>({})});
  progress.subscribe(snapshot=>{if(events.at(-1)!==snapshot.phaseId)events.push(snapshot.phaseId);});
  const order=[];
  const manager=makeManager({progress,
    prepareDownloads:async definition=>{order.push('downloads:'+definition.id);},
    preparePresentation:async()=>{order.push('presentation');},
    warmup:async destination=>{order.push('warmup:'+(manager.active===destination));},
    yieldToPaint:async()=>{order.push('paint');}});
  await manager.load('toronto','start');
  assert.deepEqual(order,['downloads:toronto','paint','presentation','warmup:true']);
  assert.deepEqual(events.slice(0,5),['download','build','arrival','compile','frame']);
  assert.equal(progress.snapshot().finished,true);
  assert.equal(progress.snapshot().percent,100);
  const timings=progress.timings();
  assert.ok(timings.download.startMs!==null&&timings.build.endMs!==null&&timings.arrival.endMs!==null);
});

test('a failed region download leaves the current scene untouched and reports the error',async()=>{
  let fail=false;
  const progress=new LoadingProgress({now:()=>0,hint:()=>({})});
  const manager=makeManager({progress,prepareDownloads:async()=>{if(fail)throw new Error('sem rede');}});
  await manager.load('toronto','start');
  const active=manager.active;
  fail=true;
  manager.avatar.root.position.set(0,0,0);
  await assert.rejects(manager.travel('toronto:high-park-gate'),/sem rede/);
  assert.equal(manager.active,active);
  assert.equal(manager.loading,false);
  assert.equal(progress.snapshot().error.message,'sem rede');
  assert.equal(active.scene.children.includes(manager.avatar.root),true);
});

test('keepProgress lets the boot download be counted before the first scene',async()=>{
  const progress=new LoadingProgress({now:()=>0,hint:()=>({})});
  progress.addTotal('download',100);progress.advance('download',100,{network:true});
  const manager=makeManager({progress});
  await manager.load('toronto','start',{keepProgress:true});
  assert.equal(progress.snapshot().networkBytes,100);
  await manager.load('toronto','start');
  assert.equal(progress.snapshot().networkBytes,0,'a normal load starts a fresh measurement');
});

test('a region that opens behind an interior is not built, shown nor warmed up until she walks out',async()=>{
  const order=[],progress=new LoadingProgress({now:()=>0,hint:()=>({})});
  const manager=makeManager({progress,fade:async opaque=>{order.push(opaque?'cover':'show');},
    preparePresentation:async()=>{order.push('presentation');},warmup:async destination=>{order.push('warmup:'+destination.id);}});
  await manager.load('toronto','start',{behind:()=>true});
  assert.deepEqual(order,['cover']);assert.equal(manager.loading,false);
  assert.equal(manager.active,null,'spec 0148: only its data is ready');
  const scene={playerRadius:.3,memoryPoints:[],dispose(){}};
  await manager.enterInterior('room','Room',async()=>({world:{mode:'home',features:[]},spawn:[0,0],yaw:0,buildScene:()=>scene}),{keepProgress:true});
  assert.deepEqual(order,['cover','cover','warmup:room','show']);
  await manager.leaveInterior([0,0],0);
  assert.deepEqual(order.slice(4),['cover','warmup:toronto','show']);assert.equal(manager.active.id,'toronto');
  await manager.enterInterior('room','Room',async()=>({world:{mode:'home',features:[]},spawn:[0,0],yaw:0,buildScene:()=>scene}));
  await manager.leaveInterior([0,0],0);
  assert.equal(order.filter(step=>step==='warmup:toronto').length,1,'only the first time');
});

// ---- streaming ---------------------------------------------------------------
test('priming retries failed sectors, reports each settled sector and keeps going after a final failure',async()=>{
  let attempts=0;const settled=[];
  const stream=new WorldStreaming([
    {id:'ok',bounds:[0,0,10,10],loadRadius:50,keepRadius:80,lane:'a',async load(){return {mount(){},dispose(){}};}},
    {id:'flaky',bounds:[0,0,10,10],loadRadius:50,keepRadius:80,lane:'b',async load(){if(++attempts<3)throw new Error('x');return {mount(){},dispose(){}};}},
    {id:'broken',bounds:[0,0,10,10],loadRadius:50,keepRadius:80,lane:'c',async load(){throw new Error('always');}},
  ],{frame:()=>Promise.resolve()});
  await stream.prime(()=>true,{retries:2,onSettled:sector=>settled.push([sector.id,sector.state])});
  const state=Object.fromEntries(stream.stats().map(({id,state})=>[id,state]));
  assert.deepEqual(state,{ok:'active',flaky:'active',broken:'failed'});
  assert.equal(attempts,3);
  assert.equal(settled.length,3);
  assert.equal(stream.priming,false);
});

test('a sector compiles its programs before it is mounted, and a failing compile does not block it',async()=>{
  const order=[];
  const root={name:'sector-root'};
  const stream=new WorldStreaming([{id:'n',bounds:[0,0,10,10],loadRadius:50,keepRadius:80,lane:'g',
    async load(){return {root,mount:()=>order.push('mount'),dispose(){}};}}],
    {frame:()=>Promise.resolve(),precompile:async value=>{order.push('compile:'+value.name);await settle();}});
  await stream.attach(stream.sectors[0]);
  assert.deepEqual(order,['compile:sector-root','mount']);
  const failing=new WorldStreaming([{id:'m',bounds:[0,0,10,10],loadRadius:50,keepRadius:80,lane:'g',
    async load(){return {root,mount:()=>order.push('mount2'),dispose(){}};}}],
    {frame:()=>Promise.resolve(),precompile:async()=>{throw new Error('context lost');}});
  await failing.attach(failing.sectors[0]);
  assert.ok(order.includes('mount2'));
});

// ---- avatar --------------------------------------------------------------------
test('a failed avatar download is recorded and can be retried without recreating the character',async()=>{
  let attempts=0;
  const warn=console.warn;console.warn=()=>{};
  try{
    const character=createCharacter(new THREE.Group(),{load:async()=>{attempts++;throw new Error('offline');}});
    assert.equal(await character.ready,false);
    assert.equal(character.loadError.message,'offline');
    assert.equal(await character.retryApproved(),false);
    assert.equal(attempts,2);
    assert.equal(await createCharacter(new THREE.Group(),{load:null}).ready,false);
  }finally{console.warn=warn;}
});
