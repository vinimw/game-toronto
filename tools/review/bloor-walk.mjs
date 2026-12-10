// Reduced urban Review Export (docs/specs/0018): Bloor St W from the High Park gate to High Park
// Station, Keele Station and Dundas West Station, and back to Keele, walked with the real
// PlayerController and third-person camera on each quality profile. The route is the OSM
// pedestrian graph shifted around solid things (window.planBloorWalk). The speed panel's test
// multiplier is set to 3× (about 9 m/s): the character still moves step by step with collision
// (no teleport), and the faster pace stresses the sector prefetch.
//   node tools/review/bloor-walk.mjs                    → artifacts/reviews/bloor-walk-review.zip
//   node tools/review/bloor-walk.mjs --quick            (desktop Balanced and mobile Low only)
//   node tools/review/bloor-walk.mjs --profiles a,b     (any subset)
//   node tools/review/bloor-walk.mjs --target http://127.0.0.1:5190   (reuse a running dev server)
import {spawnSync} from 'node:child_process';
import {mkdir,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {corridorProfiles,touchControls,walk} from './station-corridor.mjs';
import {frameStatistics} from './motion-benchmark.js';
import {startViewportVideo} from './full-viewport-video.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=join(root,'artifacts/reviews'),bundle=join(output,'bloor-walk');
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});return r.status===0?r.stdout.trim():null;};
const escape=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const percentile=(values,p)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.ceil(sorted.length*p)-1]??null;};
const MULTIPLIER=3;
// Gate → High Park Station → Keele → Dundas West, then back the same way to High Park Station.
const LEGS=[['start','high-park-station'],['high-park-station','keele-station'],['keele-station','dundas-west-station'],['dundas-west-station','keele-station'],['keele-station','high-park-station']];
// Still views (review camera only; the character is not moved): facades, the crossing, a side street, aerial.
// Taken right after the character first reaches the station named by `after`, so the sectors
// around the view are the ones streamed in around her (the review camera does not move her).
const VIEWS=[
  {name:'keele-fachada',after:'keele-station',eye:[372,5.5,-366],look:[404,5,-346]},
  {name:'keele-cruzamento-bloor',after:'keele-station',eye:[352,9,-300],look:[392,2,-350]},
  {name:'rua-transversal-indian-grove',after:'keele-station',eye:[520,6,-330],look:[545,2,-420]},
  {name:'aerea-keele',after:'keele-station',eye:[300,160,-140],look:[420,0,-360]},
  {name:'dundas-west-fachada',after:'dundas-west-station',eye:[1010,6,-528],look:[982,3,-513]},
  {name:'aerea-dundas-west',after:'dundas-west-station',eye:[880,160,-300],look:[970,0,-500]},
];

const {values:args}=parseArgs({options:{quick:{type:'boolean'},profiles:{type:'string'},target:{type:'string'}}});
const names=args.profiles?args.profiles.split(','):args.quick?['desktop-balanced','mobile-low']:Object.keys(corridorProfiles);

async function walkProfile(browser,target,name){
  const profile=corridorProfiles[name];
  const context=await browser.newContext({viewport:profile.viewport,isMobile:profile.mobile,hasTouch:profile.mobile,reducedMotion:'reduce'});
  try{
    const page=await context.newPage(),errors=[],failed=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    page.on('response',response=>{if(response.status()>=400)failed.push(response.status()+' '+response.url());});
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
    if(profile.cpu){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});}
    const loadStart=Date.now();
    await page.goto(new URL('/?review=1',target).href);
    await page.waitForSelector('#game canvas[data-review-pose]');
    await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
    const sceneReadyMs=Date.now()-loadStart;
    await page.evaluate(q=>window.setReviewQuality(q),profile.quality);
    await page.evaluate(multiplier=>{
      const label=document.createElement('div');label.id='corridor-overlay';
      label.style='position:fixed;top:19%;left:8px;background:#17291edc;color:white;padding:7px;font:12px monospace;z-index:90;pointer-events:none';
      document.body.append(label);
      const slider=document.querySelector('#speed-slider');slider.value=String(multiplier);slider.dispatchEvent(new Event('input',{bubbles:true}));
    },MULTIPLIER);
    const controls=await touchControls(page,context,profile.mobile);
    // One video of the whole walk, on desktop High only (12 fps).
    let recording=name==='desktop-high'?await startViewportVideo(page,profile.viewport,12,{touchControls:false}):null,video=null;
    const legs=[],captures=[];
    for(const [from,to] of LEGS){
      const plan=await page.evaluate(([a,b])=>window.planBloorWalk(a,b),[from,to]);
      if(!plan.waypoints.length){legs.push({label:`${from} → ${to}`,status:'no-route'});break;}
      const before=await page.evaluate(()=>window.inspectWorldStreaming().streaming);
      const leg=await walk(page,plan.waypoints,`${name} · ${from} → ${to}`,controls,{timeoutMs:300000});
      await page.waitForTimeout(400);
      const after=await page.evaluate(()=>({streaming:window.inspectWorldStreaming(),corridor:window.inspectStationCorridor()}));
      const {intervals,samples,...rest}=leg;
      const log=after.streaming.streaming.log.filter(entry=>entry.at>=(before.log.at(-1)?.at??0));
      legs.push({...rest,from,to,routeLength:plan.length,ways:plan.ways.length,...frameStatistics(intervals),
        frameTimeP99Ms:percentile(intervals,.99),longFrames:intervals.filter(ms=>ms>50).length,
        maxCalls:Math.max(...samples.map(s=>s.calls)),maxTriangles:Math.max(...samples.map(s=>s.triangles)),
        maxGeometries:Math.max(...samples.map(s=>s.geometries)),maxTextures:Math.max(...samples.map(s=>s.textures)),
        maxHeapMB:Math.max(...samples.map(s=>s.heapMB??0)),
        sectorLoads:after.streaming.streaming.loads-before.loads,sectorUnloads:after.streaming.streaming.unloads-before.unloads,
        sectorFailures:after.streaming.streaming.failures-before.failures,
        maxSectorBuildMs:Math.max(0,...log.filter(e=>e.event==='load').map(e=>e.buildMs??0)),
        prefetched:log.filter(e=>e.reason==='prefetch').length,sectorErrors:log.filter(e=>e.event==='error').map(e=>e.id+': '+e.reason).slice(0,10),
        popIns:after.streaming.visiblePopInCount,arrivals:after.corridor.arrivals,timeline:samples.filter((_,i)=>i%4===0)});
      if(leg.status!=='passed')break;
      if(['keele-station','dundas-west-station'].includes(to)&&!profile.mobile)
        await page.screenshot({path:join(bundle,`chegada-${to}-${name}.png`)});
      if(name==='desktop-high'||name==='mobile-balanced')for(const view of VIEWS.filter(v=>v.after===to&&!captures.some(c=>c.name===v.name))){
        await page.evaluate(({eye,look})=>window.setReviewCamera(eye,look),view);
        await page.waitForTimeout(1800);
        const file=`${view.name}-${name}.png`;await page.screenshot({path:join(bundle,file)});captures.push({...view,file});
        await page.evaluate(()=>window.setReviewCamera(null,null));
      }
    }
    if(recording){video={file:`bloor-walk-${name}.webm`,validation:await recording.stop(join(bundle,`bloor-walk-${name}.webm`))};recording=null;}
    const saved=JSON.parse(await page.evaluate(()=>localStorage.getItem('toronto-live-progress-v1'))??'null');
    // Still views on two profiles: desktop High and mobile Balanced.
    if(name==='desktop-high'||name==='mobile-balanced'){
      await page.keyboard.press('m');await page.waitForTimeout(600);
      await page.screenshot({path:join(bundle,`mapa-${name}.png`)});captures.push({name:'mapa',file:`mapa-${name}.png`});
    }
    const passed=legs.length===LEGS.length&&legs.every(l=>l.status==='passed')&&!errors.length;
    return {profile:name,...profile,multiplier:MULTIPLIER,sceneReadyMs,status:passed?'passed':'failed',legs,captures,video,
      arrivals:saved?.progress?.arrivals??null,memories:{discovered:saved?.discoveredMemories??[],unlocked:saved?.unlockedMemories??[]},errors,failedRequests:failed};
  }catch(error){return {profile:name,status:'failed',error:error.message};}
  finally{await context.close();}
}

function html(results,meta){
  const rows=results.flatMap(r=>(r.legs??[]).map(l=>`<tr><td>${escape(r.profile)}</td><td>${escape(l.from)} → ${escape(l.to)}</td><td>${escape(l.status)}</td>
<td>${l.distanceMeters?.toFixed(0)} m / ${l.routeLength?.toFixed(0)} m</td><td>${(l.durationMs/1000).toFixed(1)} s</td><td>${l.fps?.toFixed(0)}</td><td>${l.frameTimeP95Ms?.toFixed(1)} / ${l.frameTimeP99Ms?.toFixed(1)}</td>
<td>${l.longFrames}</td><td>${l.maxCalls}</td><td>${(l.maxTriangles/1e6).toFixed(2)} M</td><td>${l.sectorLoads}/${l.sectorUnloads}/${l.sectorFailures}</td><td>${l.maxSectorBuildMs}</td><td>${l.stalls?.length??0}</td></tr>`)).join('');
  const shots=results.flatMap(r=>r.captures??[]).map(c=>`<figure><img src="${escape(c.file)}" width="420"><figcaption>${escape(c.file)}</figcaption></figure>`).join('')+
    results.filter(r=>r.video).map(r=>`<video controls src="${escape(r.video.file)}" width="640"></video>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>Bloor St W · Keele · Dundas West</title>
<style>body{font:14px system-ui;margin:24px;color:#223}table{border-collapse:collapse}td,th{border:1px solid #ccd;padding:4px 6px}figure{display:inline-block;margin:6px}</style>
<h1>Bloor St W → Keele → Dundas West (spec 0018)</h1>
<p>Commit ${escape(meta.commit)}${meta.dirty?' (com alterações locais)':''} · ${escape(meta.generatedAt)} · multiplicador de teste ${MULTIPLIER}× · telefones emulados (viewport, toque, CPU 4×), sem aparelho físico.</p>
<p>Geometria: OpenStreetMap (ODbL). Árvores de rua: Toronto Open Data (OGL–Toronto). Fachadas, alturas e placas das estações são ilustrativas. Fotos de referência: só links na spec 0018, nenhuma imagem copiada.</p>
<table><tr><th>Perfil</th><th>Trecho</th><th>Status</th><th>Andado / rota</th><th>Tempo</th><th>FPS</th><th>p95/p99 ms</th><th>&gt;50 ms</th><th>Draw calls</th><th>Triângulos</th><th>Setores carga/descarga/falha</th><th>Maior montagem ms</th><th>Travadas</th></tr>${rows}</table>
${shots}`;
}

let server=null,target=args.target;
if(!target){
  server=await createServer({root,configFile:join(root,'vite.config.js'),server:{host:'127.0.0.1',port:4181,strictPort:true,hmr:false,watch:null}});
  await server.listen();target='http://127.0.0.1:4181';
}
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
try{
  await rm(bundle,{recursive:true,force:true});await mkdir(bundle,{recursive:true});
  const results=[];
  for(const name of names){
    const result=await walkProfile(browser,target,name);results.push(result);
    console.log('[bloor-walk]',name,result.status,result.error??'',...(result.legs??[]).map(l=>`${l.from}→${l.to}: ${l.status} ${l.distanceMeters?.toFixed(0)} m ${(l.durationMs/1000).toFixed(0)} s fps ${l.fps?.toFixed(0)} p99 ${l.frameTimeP99Ms?.toFixed(0)} tris ${l.maxTriangles} sectors ${l.sectorLoads}/${l.sectorUnloads}/${l.sectorFailures} build ${l.maxSectorBuildMs} ms`),'errors',result.errors?.length);
  }
  const meta={profiles:names,partial:names.length<Object.keys(corridorProfiles).length,commit:git(['rev-parse','HEAD']),dirty:Boolean(git(['status','--porcelain'])),generatedAt:new Date().toISOString(),target};
  await writeFile(join(bundle,'bloor-walk.json'),JSON.stringify({meta,results},null,1));
  await writeFile(join(bundle,'index.html'),html(results,meta));
  const zip=join(output,'bloor-walk-review.zip');await rm(zip,{force:true});
  spawnSync('zip',['-qr',zip,'.'],{cwd:bundle});
  console.log('[bloor-walk]',zip,meta.partial?'(parcial)':'');
  if(results.some(r=>r.status!=='passed'))process.exitCode=1;
}finally{await browser.close();await server?.close();}
