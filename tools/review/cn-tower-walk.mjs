// V5 Review Export (docs/specs/0043): the CN Tower district on foot with the real PlayerController,
// third-person camera, collision and sector streaming. Union Station → CN Tower (290 Bremner) →
// Ripley's Aquarium → Rogers Centre → Roundhouse Park → Union, a TTC trip from Union and back, the
// 8 side-by-side comparisons with the Commons references (docs/references/cn-tower-district.json),
// the map, a High Park smoke test, and 15 gameplay checks, on four quality profiles. The route is
// the OSM pedestrian graph (window.planCorridorWalk), walked in stretches of up to 160 m.
//   node tools/review/cn-tower-walk.mjs                       → artifacts/reviews/cn-tower-review.zip
//   node tools/review/cn-tower-walk.mjs --profiles desktop-balanced
//   node tools/review/cn-tower-walk.mjs --target http://127.0.0.1:5191 --no-references
// Desktop High records the whole walk as one continuous video. Phones are emulated (viewport,
// touch, CPU 4×), not physical devices. Commons photos are downloaded into the ignored bundle only.
import {spawnSync} from 'node:child_process';
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {corridorProfiles,touchControls,walk} from './station-corridor.mjs';
import {frameStatistics} from './motion-benchmark.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=join(root,'artifacts/reviews'),bundle=join(output,'cn-tower');
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});return r.status===0?r.stdout.trim():null;};
const escape=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const percentile=(values,p)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.ceil(sorted.length*p)-1]??null;};
const MULTIPLIER=3;
// Progress on stderr: one line per stretch, leg and phase, so a stuck run shows where it is.
const progress=(...parts)=>console.error(new Date().toISOString().slice(11,19),...parts);
const references=JSON.parse(await readFile(join(root,'docs/references/cn-tower-district.json'),'utf8'));
const landmarks=Object.fromEntries(JSON.parse(await readFile(join(root,'public/data/toronto-landmarks.json'),'utf8')).landmarks.map(l=>[l.id,l]));
const origin=l=>{const r=l.points.slice(0,-1);return r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0]);};
// A stop 4 m outside a mapped entrance (away from its landmark's centre): the door itself is solid.
const outside=(id,point)=>{const [cx,cz]=origin(landmarks[id]),d=Math.hypot(point[0]-cx,point[1]-cz);return [point[0]+(point[0]-cx)/d*4,point[1]+(point[1]-cz)/d*4];};
const xy=p=>`xy:${p[0].toFixed(1)},${p[1].toFixed(1)}`;
// Stops (OSM): the CN Tower's arrival (entrance 768961090), the foot of Ripley's front steps
// (parts 1103984616–27, Bremner side), Rogers Centre Gate 6, Roundhouse Park's plaza by the exhibits
// (pedestrian area 1103700172), then Union Station.
const STOPS={
  'cn-tower':xy(outside('cn-tower',landmarks['cn-tower'].entrances.find(e=>e.osmId===768961090).point)),
  'ripleys-aquarium':xy([6310,1156]),
  'rogers-centre':xy(outside('rogers-centre',landmarks['rogers-centre'].entrances.find(e=>e.name==='Gate 6').point)),
  'roundhouse':xy([6378,1213]),
  'union-station':'union-station',
};
const FULL=[['start','cn-tower'],['cn-tower','ripleys-aquarium'],['ripleys-aquarium','rogers-centre'],['rogers-centre','roundhouse'],['roundhouse','union-station']];
const SHORT=[['start','cn-tower']];
// Game views for the 8 comparisons (review camera only; she is not moved). Absolute local frame.
const VIEWS=[
  {view:1,name:'01-cn-tower-bremner',eye:[6352,-26.5,1196],look:[6275,120,1086]},
  {view:2,name:'02-cn-tower-base',eye:[6300,-29,1150],look:[6270,10,1090]},
  {view:3,name:'03-skyline-lago',eye:[6600,-20,2900],look:[6400,120,900]},
  {view:4,name:'04-rogers-centre',eye:[6330,25,1120],look:[6105,20,1176]},
  {view:5,name:'05-ripleys',eye:[6300,-27,1190],look:[6345,-20,1110]},
  {view:6,name:'06-roundhouse-alto',eye:[6560,160,1000],look:[6365,-30,1265]},
  {view:7,name:'07-roundhouse-chao',eye:[6400,-28,1225],look:[6350,-24,1280]},
  {view:8,name:'08-entardecer',eye:[6255,-29,1150],look:[6275,120,1086],evening:true},
];

const {values:args}=parseArgs({options:{profiles:{type:'string'},target:{type:'string'},'no-references':{type:'boolean'}}});
const names=args.profiles?args.profiles.split(','):['desktop-high','desktop-balanced','mobile-balanced','mobile-low'];

const ready=page=>page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false'&&document.querySelector('#game canvas[data-review-pose]'),null,{timeout:180000});
const settled=page=>page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:120000});
async function open(page,target,query){
  await page.goto(new URL(`/?review=1${query}`,target).href);await ready(page);
  await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='toronto',null,{timeout:180000});await settled(page);
}
const goalOf=(id,stations)=>id.startsWith('xy:')?id.slice(3).split(',').map(Number):stations.find(s=>s.id===id)?.destination;

async function walkLeg(page,controls,name,from,to){
  progress(name,'perna',`${from}→${to}`);
  const target=STOPS[to],plan=await page.evaluate(([a,b])=>window.planCorridorWalk(a,b),['start',target]);
  const before=await page.evaluate(()=>window.inspectWorldStreaming().streaming);
  const leg={from,to,status:'passed',durationMs:0,distanceMeters:0,waypointsReached:0,intervals:[],samples:[],stalls:[],stretches:0,waits:0,waitMs:0,replans:[]};
  for(let guard=0;guard<400;guard++){
    const clearance=leg.replans.length?.8:.35;
    let chunk=await page.evaluate(([b,c])=>window.planCorridorWalk('start',b,{horizon:160,clearance:c}),[target,clearance]);
    if(chunk.waypoints.length<2&&!chunk.complete){
      const t0=Date.now();leg.waits++;await settled(page);await page.waitForTimeout(150);leg.waitMs+=Date.now()-t0;
      chunk=await page.evaluate(([b,c])=>window.planCorridorWalk('start',b,{horizon:160,clearance:c}),[target,clearance]);
    }
    if(!chunk.waypoints.length){leg.status='no-route';break;}
    const part=await walk(page,chunk.waypoints,`${name} · ${from} → ${to}`,controls,{timeoutMs:300000});
    progress(name,`${from}→${to}`,`trecho ${leg.stretches+1}`,part.status,`${part.distanceMeters.toFixed(0)} m`,`${(part.durationMs/1000).toFixed(0)} s`,part.position?`@${part.position[0].toFixed(0)},${part.position[2].toFixed(0)}`:'');
    leg.stretches++;leg.durationMs+=part.durationMs;leg.distanceMeters+=part.distanceMeters;leg.waypointsReached+=part.waypointsReached;
    leg.intervals.push(...part.intervals);leg.samples.push(...part.samples);leg.stalls.push(...part.stalls);leg.position=part.position;
    if(part.status==='blocked'&&leg.replans.length<3){
      const aside=await page.evaluate(([b])=>{
        const [x,,z]=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local;
        const goal=b.startsWith('xy:')?b.slice(3).split(',').map(Number):window.metroReview().stations.find(s=>s.id===b)?.destination??[x,z];
        let best=null;
        for(let k=0;k<16;k++){const a=k/16*Math.PI*2,q=[x+Math.cos(a)*1.5,z+Math.sin(a)*1.5];
          let free=true;for(let i=1;i<=6&&free;i++)free=window.inspectCollisionReview(x+Math.cos(a)*.25*i,z+Math.sin(a)*.25*i,false).probe.allowed;
          if(!free)continue;const score=(q[0]-x)*(goal[0]-x)+(q[1]-z)*(goal[1]-z);if(!best||score>best.score)best={q,score};}
        return best?.q??null;
      },[target]);
      if(aside){const step=await walk(page,[aside],`${name} · passo ao lado`,controls,{timeoutMs:20000});leg.distanceMeters+=step.distanceMeters;}
      leg.replans.push({position:part.position,aside,stall:part.stalls.at(-1)?.probe??null});continue;
    }
    if(part.status!=='passed'){leg.status=part.status;break;}
    if(chunk.complete)break;
  }
  await page.waitForTimeout(500);
  const after=await page.evaluate(()=>({streaming:window.inspectWorldStreaming(),corridor:window.inspectStationCorridor(),landmarks:window.inspectLandmarks?.()??null,
    toast:document.querySelector('#toast')?.textContent??''}));
  const {intervals,samples,...rest}=leg,log=after.streaming.streaming.log;
  return {...rest,routeLength:plan.length,...frameStatistics(intervals),frameTimeP99Ms:percentile(intervals,.99),longFrames:intervals.filter(ms=>ms>50).length,
    maxCalls:Math.max(...samples.map(s=>s.calls)),maxTriangles:Math.max(...samples.map(s=>s.triangles)),maxGeometries:Math.max(...samples.map(s=>s.geometries)),
    maxHeapMB:Math.max(...samples.map(s=>s.heapMB??0)),maxActive:Math.max(...samples.map(s=>s.active)),
    sectorLoads:after.streaming.streaming.loads-before.loads,sectorUnloads:after.streaming.streaming.unloads-before.unloads,sectorFailures:after.streaming.streaming.failures-before.failures,
    maxSectorBuildMs:Math.max(0,...log.filter(e=>e.event==='load').map(e=>e.buildMs??0)),arrivals:after.corridor.arrivals,landmarks:after.landmarks,toast:after.toast};
}

async function metroTrip(page,name,controls,from,to,bundleFiles){
  const portal=await page.evaluate(id=>window.metroReview().stations.find(s=>s.id===id).portal,from);
  const approach=await walk(page,[portal],`${name} · portal ${from}`,controls,{timeoutMs:60000});
  await page.waitForTimeout(300);
  if(!await page.evaluate(()=>window.metroReview().near))return {from,to,status:'no-portal',portalWalk:approach.status};
  await page.keyboard.press('e');await page.waitForSelector(`[data-metro-go="${to}"]`,{timeout:5000});
  const t0=Date.now();await page.dispatchEvent(`[data-metro-go="${to}"]`,'click');
  await page.waitForFunction(()=>!window.metroReview().busy,null,{timeout:120000});await page.waitForTimeout(800);
  const where=await page.evaluate(()=>window.inspectStationCorridor());
  const file=`metro-${from}-${to}-${name}.png`;await page.screenshot({path:join(bundle,file)});bundleFiles.push(file);
  return {from,to,status:where.canWalk.allowed?'passed':'failed',ms:Date.now()-t0,position:where.position,portalWalk:approach.status};
}

async function runProfile(browser,target,name){
  progress('perfil',name);
  const profile=corridorProfiles[name],full=name==='desktop-high'||name==='desktop-balanced',video=name==='desktop-high',LEGS=full?FULL:SHORT;
  const context=await browser.newContext({viewport:profile.viewport,isMobile:profile.mobile,hasTouch:profile.mobile,reducedMotion:'reduce',
    ...(video?{recordVideo:{dir:join(bundle,'video-tmp'),size:profile.viewport}}:{})});
  const page=await context.newPage(),errors=[],failed=[],files=[];
  try{
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    page.on('response',response=>{if(response.status()>=400)failed.push(response.status()+' '+response.url());});
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
    if(profile.cpu){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});}
    const city=await (await fetch(new URL('/data/toronto-city.osm.json',target))).json();
    const union=city.corridorStations.find(s=>s.id==='union-station').destination;
    const t0=Date.now();await open(page,target,`&city=${union[0]},${union[1]},2.2`);const sceneReadyMs=Date.now()-t0;
    await page.evaluate(q=>window.setReviewQuality(q),profile.quality);
    await page.evaluate(multiplier=>{const slider=document.querySelector('#speed-slider');slider.value=String(multiplier);slider.dispatchEvent(new Event('input',{bubbles:true}));},MULTIPLIER);
    const controls=await touchControls(page,context,profile.mobile);
    const legs=[];
    for(const [from,to] of LEGS){
      const leg=await walkLeg(page,controls,name,from,to);legs.push(leg);
      if(leg.status!=='passed')break;
      const file=`chegada-${to}-${name}.png`;await page.screenshot({path:join(bundle,file)});files.push(file);
    }
    // Checks at the tower: collision on the base only, one model per landmark (far hidden when near).
    // Under the pod (radius 23 m, 330 m up) the ground is free somewhere around the base at 26 m.
    const tower=await page.evaluate(([cx,cz])=>({inside:window.inspectCollisionReview(cx,cz,false).probe.allowed,
      underPod:Array.from({length:12},(_,k)=>k/12*Math.PI*2).some(a=>window.inspectCollisionReview(cx+Math.cos(a)*26,cz+Math.sin(a)*26,false).probe.allowed),
      landmarks:window.inspectLandmarks()}),origin(landmarks['cn-tower']));
    let metro=[];
    if(full&&legs.length===LEGS.length&&legs.every(l=>l.status==='passed')){
      metro.push(await metroTrip(page,name,controls,'union-station','st-george-station',files));
      if(metro[0].status==='passed')metro.push(await metroTrip(page,name,controls,'st-george-station','union-station',files));
    }
    const saved=JSON.parse(await page.evaluate(()=>localStorage.getItem('toronto-live-progress-v1'))??'null');
    await page.keyboard.press('m');await page.waitForTimeout(600);
    let file=`mapa-local-${name}.png`;await page.screenshot({path:join(bundle,file)});files.push(file);
    if(await page.isVisible('#map-zoom')){await page.click('#map-zoom');await page.waitForTimeout(500);file=`mapa-corredor-${name}.png`;await page.screenshot({path:join(bundle,file)});files.push(file);}
    const passed=legs.length===LEGS.length&&legs.every(l=>l.status==='passed')&&(!full||metro.length===2&&metro.every(m=>m.status==='passed'))&&!errors.length;
    return {profile:name,...profile,multiplier:MULTIPLIER,sceneReadyMs,status:passed?'passed':'failed',legs,metro,tower,files,
      arrivals:saved?.progress?.arrivals??null,memories:{discovered:saved?.discoveredMemories??[],unlocked:saved?.unlockedMemories??[]},errors:errors.slice(0,30),failedRequests:failed};
  }catch(error){return {profile:name,status:'failed',error:error.message,files};}
  finally{
    await context.close();
    if(video){const path=await page.video()?.path();if(path)await rename(path,join(bundle,'percurso-continuo-desktop-high.webm'));await rm(join(bundle,'video-tmp'),{recursive:true,force:true});}
  }
}

// The 8 views in the game (desktop, High) beside their Commons references.
async function comparisons(browser,target){
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const page=await context.newPage(),out=[];
  try{
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    for(const v of VIEWS){
      await open(page,target,`&city=6290,1185,3.14${v.evening?'&evening=1':''}`);
      await page.evaluate(()=>window.setReviewQuality('high'));
      await page.evaluate(()=>document.querySelector('[aria-label="Controle de velocidade para testes"]')?.remove());
      await page.evaluate(([e,l])=>window.setReviewCamera(e,l),[v.eye,v.look]);
      await page.waitForFunction(()=>(window.inspectLandmarks?.()??[]).every(i=>!i.loading),null,{timeout:60000});await page.waitForTimeout(2500);
      const game=`${v.name}-jogo.png`;await page.screenshot({path:join(bundle,'comparacoes',game)});
      const ref=references.photos.find(p=>p.view===v.view);
      let photo=null;
      if(!args['no-references']){
        const api=`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=1280&titles=${encodeURIComponent(ref.file)}`;
        const info=await (await fetch(api,{headers:{'user-agent':'landmark-review-script/1.0'}})).json();
        const url=Object.values(info.query.pages)[0]?.imageinfo?.[0]?.thumburl;
        if(url){const bytes=Buffer.from(await (await fetch(url,{headers:{'user-agent':'landmark-review-script/1.0'}})).arrayBuffer());photo=`${v.name}-referencia.jpg`;await writeFile(join(bundle,'comparacoes',photo),bytes);}
      }
      const credit=`${ref.subject} — ${ref.author}, ${ref.date}, ${ref.license}, Wikimedia Commons`;
      const side=`${v.name}-lado-a-lado.png`;
      await page.setContent(`<body style="margin:0;background:#111;color:#eee;font:13px system-ui;display:flex;gap:8px;padding:8px">
<figure style="margin:0;flex:1"><img src="data:image/png;base64,${(await readFile(join(bundle,'comparacoes',game))).toString('base64')}" style="width:100%"><figcaption>Jogo · ${escape(v.name)}</figcaption></figure>
<figure style="margin:0;flex:1">${photo?`<img src="data:image/jpeg;base64,${(await readFile(join(bundle,'comparacoes',photo))).toString('base64')}" style="width:100%;max-height:640px;object-fit:contain">`:'<p>(referência não baixada)</p>'}<figcaption>${escape(credit)}</figcaption></figure></body>`);
      await page.screenshot({path:join(bundle,'comparacoes',side),fullPage:true});
      out.push({...v,game,photo,side,reference:ref});
    }
  }finally{await context.close();}
  return out;
}

async function highParkSmoke(browser,target){
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  try{
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    await page.goto(new URL('/?review=1',target).href);await ready(page);
    const region=await page.evaluate(()=>document.querySelector('#app').dataset.region);
    await page.waitForTimeout(1500);await page.screenshot({path:join(bundle,'regressao-high-park.png')});
    return {status:region==='high-park'&&!errors.length?'passed':'failed',region,errors};
  }catch(error){return {status:'failed',error:error.message};}finally{await context.close();}
}

// The 15 gameplay checks, from the runs above.
function checks(results,smoke){
  const desk=results.find(r=>r.profile==='desktop-high')??results[0],leg=to=>desk?.legs?.find(l=>l.to===to);
  const mobile=results.filter(r=>r.mobile);
  const all=results.flatMap(r=>r.legs??[]);
  return [
    ['Union → CN Tower a pé (Front St, Lower Simcoe, Bremner)',leg('cn-tower')?.status==='passed'],
    ['Chegada na CN Tower registrada (progress.arrivals)',leg('cn-tower')?.arrivals?.['cn-tower']===true],
    ['Nome mostrado na chegada (toast com "CN Tower")',/CN Tower/.test(leg('cn-tower')?.toast??'')],
    ['CN Tower → Ripley\'s Aquarium',leg('ripleys-aquarium')?.status==='passed'],
    ['Ripley\'s → Rogers Centre (Gate 6)',leg('rogers-centre')?.status==='passed'],
    ['Rogers Centre → Roundhouse Park pelas travessias',leg('roundhouse')?.status==='passed'],
    ['Roundhouse → Union Station',leg('union-station')?.status==='passed'],
    ['Sem teletransporte: distância andada ≥ 90% da rota',all.every(l=>!l.routeLength||l.distanceMeters>=l.routeLength*.9)],
    ['Sem falhas de setor',all.every(l=>!l.sectorFailures)],
    ['Colisão só na base da torre (centro bloqueado, sob o pod livre)',desk?.tower?.inside===false&&desk?.tower?.underPod===true],
    ['Um modelo por marco, sem erro de carga',(desk?.tower?.landmarks??[]).every(i=>!i.error)&&new Set((desk?.tower?.landmarks??[]).map(i=>i.id)).size===(desk?.tower?.landmarks??[]).length],
    ['Metrô Union → St George → Union',desk?.metro?.length===2&&desk.metro.every(m=>m.status==='passed')],
    ['Memórias intocadas (nenhuma descoberta nova)',results.every(r=>!r.memories||r.memories.discovered.length===0&&r.memories.unlocked.length===0)],
    ['Mobile (Balanced e Low): Union → CN Tower',mobile.length>0&&mobile.every(r=>r.legs?.[0]?.status==='passed')],
    ['Regressão High Park (carrega sem erro)',smoke.status==='passed'],
  ].map(([name,ok],i)=>({id:i+1,name,status:ok?'passed':'failed'}));
}

function html(results,smoke,views,list,meta){
  const rows=results.flatMap(r=>(r.legs??[]).map(l=>`<tr><td>${escape(r.profile)}</td><td>${escape(l.from)} → ${escape(l.to)}</td><td>${escape(l.status)}</td>
<td>${l.distanceMeters?.toFixed(0)} m / ${l.routeLength?.toFixed(0)} m</td><td>${(l.durationMs/1000).toFixed(1)} s</td><td>${l.fps?.toFixed(0)}</td><td>${l.frameTimeP95Ms?.toFixed(1)} / ${l.frameTimeP99Ms?.toFixed(1)}</td>
<td>${l.longFrames}</td><td>${l.replans?.length??0}</td><td>${l.maxCalls}</td><td>${(l.maxTriangles/1e6).toFixed(2)} M</td><td>${l.maxActive}</td><td>${l.sectorLoads}/${l.sectorUnloads}/${l.sectorFailures}</td><td>${l.maxHeapMB}</td></tr>`)).join('');
  const metro=results.flatMap(r=>(r.metro??[]).map(m=>`<li>${escape(r.profile)}: ${escape(m.from)} → ${escape(m.to)} · ${escape(m.status)} · ${m.ms??'–'} ms</li>`)).join('');
  const testRows=list.map(t=>`<tr><td>${t.id}</td><td>${escape(t.name)}</td><td>${t.status==='passed'?'✓':'✗'}</td></tr>`).join('');
  const comps=views.map(v=>`<figure><img src="comparacoes/${escape(v.side)}" width="860"><figcaption>${v.view}. ${escape(v.reference.subject)} · confiança ${escape(v.reference.confidence)} · confere: ${escape(v.reference.checks)} · <a href="${escape(v.reference.page)}">fonte</a></figcaption></figure>`).join('');
  const shots=results.flatMap(r=>r.files??[]).map(f=>`<figure><img src="${escape(f)}" width="300"><figcaption>${escape(f)}</figcaption></figure>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>V5 · Distrito da CN Tower</title>
<style>body{font:14px system-ui;margin:24px;color:#223}table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #ccd;padding:4px 6px}figure{display:inline-block;margin:6px;vertical-align:top}</style>
<h1>V5 · Distrito da CN Tower (spec 0043)</h1>
<p>Commit ${escape(meta.commit)}${meta.dirty?' (com alterações locais)':''} · ${escape(meta.generatedAt)} · multiplicador de teste ${MULTIPLIER}× · telefones emulados (viewport, toque, CPU 4×), sem aparelho físico.</p>
<p>Geometria: OpenStreetMap (ODbL). Altimetria: HRDEM (NRCan). Marcos gerados de partes OSM; o que não está mapeado é estimado e marcado nos geradores (tools/landmarks/). Fotos: Wikimedia Commons, só nesta exportação, com autor e licença.</p>
<h2>15 testes de gameplay</h2><table><tr><th>#</th><th>Teste</th><th></th></tr>${testRows}</table>
<h2>Percurso e desempenho por perfil</h2>
<table><tr><th>Perfil</th><th>Trecho</th><th>Status</th><th>Andado / rota</th><th>Tempo</th><th>FPS</th><th>p95/p99 ms</th><th>&gt;50 ms</th><th>Replanejos</th><th>Draw calls</th><th>Triângulos</th><th>Setores ativos</th><th>Carga/descarga/falha</th><th>Heap MB</th></tr>${rows}</table>
<ul>${metro}</ul><p>High Park: ${escape(smoke.status)}.</p>${results.some(r=>r.profile==='desktop-high')?'<p>Vídeo contínuo: <a href="percurso-continuo-desktop-high.webm">percurso-continuo-desktop-high.webm</a></p>':''}
<h2>Comparações lado a lado</h2>${comps}<h2>Capturas</h2>${shots}`;
}

let server=null,target=args.target;
if(!target){
  server=await createServer({root,configFile:join(root,'vite.config.js'),server:{host:'127.0.0.1',port:4183,strictPort:true,hmr:false,watch:null}});
  await server.listen();target='http://127.0.0.1:4183';
}
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
try{
  await rm(bundle,{recursive:true,force:true});await mkdir(join(bundle,'comparacoes'),{recursive:true});
  const results=[];
  for(const name of names){
    const result=await runProfile(browser,target,name);results.push(result);
    console.log('[cn-tower]',name,result.status,result.error??'',...(result.legs??[]).map(l=>`${l.from}→${l.to}: ${l.status} ${l.distanceMeters?.toFixed(0)}/${l.routeLength?.toFixed(0)} m fps ${l.fps?.toFixed(0)} p99 ${l.frameTimeP99Ms?.toFixed(0)} replans ${l.replans?.length}`),
      'metro',JSON.stringify(result.metro?.map(m=>m.status)??null),'errors',result.errors?.length,result.errors?.slice(0,3));
  }
  const smoke=await highParkSmoke(browser,target);console.log('[cn-tower] high park',smoke.status);
  const views=await comparisons(browser,target);console.log('[cn-tower] comparisons',views.length);
  const list=checks(results,smoke);
  for(const t of list)console.log('[cn-tower] test',t.id,t.status,t.name);
  const meta={profiles:names,commit:git(['rev-parse','HEAD']),dirty:Boolean(git(['status','--porcelain'])),generatedAt:new Date().toISOString(),target};
  await writeFile(join(bundle,'cn-tower.json'),JSON.stringify({meta,tests:list,results,smoke,views},null,1));
  await writeFile(join(bundle,'index.html'),html(results,smoke,views,list,meta));
  const zip=join(output,'cn-tower-review.zip');await rm(zip,{force:true});
  spawnSync('zip',['-qr',zip,'.'],{cwd:bundle});
  console.log('[cn-tower]',zip);
  if(list.some(t=>t.status!=='passed'))process.exitCode=1;
}finally{await browser.close();await server?.close();}
