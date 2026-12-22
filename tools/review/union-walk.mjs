// V4 Review Export (docs/specs/0019): Dundas West (east edge of the 0018 walk) → St George →
// Union Station on foot and back, a metro journey, 12 still views, the map, and a mobile check,
// all with the real PlayerController, third-person camera, collision and sector streaming. The
// route is the OSM pedestrian graph (window.planCorridorWalk). The speed panel's test multiplier is
// 3× (about 9 m/s): she still moves step by step with collision (no teleport) and the faster pace
// stresses the sector prefetch. The walk starts at Dundas West through the dev deep link
// (?city=x,z), the end of the 0018 walk, reviewed in bloor-walk.mjs.
//   node tools/review/union-walk.mjs                       → artifacts/reviews/union-walk-review.zip
//   node tools/review/union-walk.mjs --quick               (desktop Balanced full walk, mobile Low St George → Union)
//   node tools/review/union-walk.mjs --target http://127.0.0.1:5191
import {spawnSync} from 'node:child_process';
import {mkdir,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {corridorProfiles,touchControls,walk} from './station-corridor.mjs';
import {frameStatistics} from './motion-benchmark.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=join(root,'artifacts/reviews'),bundle=join(output,'union-walk');
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});return r.status===0?r.stdout.trim():null;};
const escape=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const percentile=(values,p)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.ceil(sorted.length*p)-1]??null;};
const MULTIPLIER=3;
const FULL=[['start','st-george-station'],['st-george-station','union-station'],['union-station','st-george-station'],['st-george-station','dundas-west-station']];
const SHORT=[['start','union-station']];
// Still views (review camera only; she is not moved), taken after she first reaches `after`.
// Eye and look heights are above the ground at the look point (`ground: true`).
const VIEWS=[
  {name:'01-ossington',after:'st-george-station',at:'ossington-station',eye:[-30,9,24],look:[10,3,-6]},
  {name:'02-christie',after:'st-george-station',at:'christie-station',eye:[-28,9,26],look:[10,3,-4]},
  {name:'03-bathurst',after:'st-george-station',at:'bathurst-station',eye:[-30,10,26],look:[10,4,-4]},
  {name:'04-spadina',after:'st-george-station',at:'spadina-station',eye:[-28,9,24],look:[8,3,-6]},
  {name:'05-st-george',after:'st-george-station',at:'st-george-station',eye:[-26,9,22],look:[6,3,-4]},
  {name:'06-museum-queens-park',after:'union-station',at:'museum-station',eye:[30,16,60],look:[0,6,-60]},
  {name:'07-university-ave',after:'union-station',at:'st-patrick-station',eye:[20,14,70],look:[0,10,-90]},
  {name:'08-st-andrew',after:'union-station',at:'st-andrew-station',eye:[-24,9,-26],look:[4,4,6]},
  {name:'09-union-fachada',after:'union-station',at:'union-station',eye:[-50,9,-34],look:[-40,10,50]},
  {name:'10-union-portal',after:'union-station',at:'union-station',eye:[-9,4,-7],look:[3,1.5,3]},
  {name:'11-skyline',after:'union-station',at:'union-station',eye:[-700,60,-900],look:[0,80,200]},
];

const {values:args}=parseArgs({options:{quick:{type:'boolean'},profiles:{type:'string'},target:{type:'string'}}});
const names=args.profiles?args.profiles.split(','):args.quick?['desktop-balanced','mobile-low']:['desktop-high','mobile-low'];

async function walkProfile(browser,target,name){
  const profile=corridorProfiles[name],full=!profile.mobile,LEGS=full?FULL:SHORT;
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
    // Full walk: from Dundas West. Mobile: from St George's exit (deep link), to Union.
    // Dundas West's arrival point comes from the scene (city.ttcStations), read from the data file.
    const city=await (await fetch(new URL('/data/toronto-city.osm.json',target))).json();
    const start=full?null:city.corridorStations.find(s=>s.id==='st-george-station').destination;
    await page.goto(new URL(`/?review=1${start?`&city=${start[0]},${start[1]},-1.3`:''}`,target).href);
    await page.waitForSelector('#game canvas[data-review-pose]');
    await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
    if(full){
      const dw=await page.evaluate(()=>window.metroReview().stations.find(s=>s.id==='dundas-west-station').destination);
      await page.goto(new URL(`/?review=1&city=${dw[0]},${dw[1]},-1.3`,target).href);
      await page.waitForSelector('#game canvas[data-review-pose]');
      await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
    }
    await page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:120000});
    const sceneReadyMs=Date.now()-loadStart;
    await page.evaluate(q=>window.setReviewQuality(q),profile.quality);
    await page.evaluate(multiplier=>{
      const label=document.createElement('div');label.id='corridor-overlay';
      label.style='position:fixed;top:19%;left:8px;background:#17291edc;color:white;padding:7px;font:12px monospace;z-index:90;pointer-events:none';
      document.body.append(label);
      const slider=document.querySelector('#speed-slider');slider.value=String(multiplier);slider.dispatchEvent(new Event('input',{bubbles:true}));
    },MULTIPLIER);
    const controls=await touchControls(page,context,profile.mobile);
    const legs=[],captures=[];
    const capture=async(file,fn)=>{await fn?.();await page.waitForTimeout(1600);await page.screenshot({path:join(bundle,file)});captures.push({name:file.replace(/\.png$/,''),file});};
    for(const [from,to] of LEGS){
      const plan=await page.evaluate(([a,b])=>window.planCorridorWalk(a,b),[from,to]);
      if(!plan.waypoints.length){legs.push({label:`${from} → ${to}`,from,to,status:'no-route'});break;}
      const before=await page.evaluate(()=>window.inspectWorldStreaming().streaming);
      // Planned and walked in stretches of up to 160 m inside the sectors built around her (the
      // route steers around bins, poles and trunks that only exist once their sector is built).
      // Between stretches the keys are released for a frame; `waits` counts pauses for sectors.
      const leg={status:'passed',durationMs:0,distanceMeters:0,waypointsReached:0,intervals:[],samples:[],stalls:[],stretches:0,waits:0,waitMs:0,replans:[]};
      for(let guard=0;guard<400;guard++){
        const clearance=leg.replans.length?.8:.35;
        let chunk=await page.evaluate(([b,c])=>window.planCorridorWalk('start',b,{horizon:160,clearance:c}),[to,clearance]);
        if(chunk.waypoints.length<2&&!chunk.complete){
          const t0=Date.now();leg.waits++;
          await page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:60000});
          await page.waitForTimeout(150);leg.waitMs+=Date.now()-t0;
          chunk=await page.evaluate(([b,c])=>window.planCorridorWalk('start',b,{horizon:160,clearance:c}),[to,clearance]);
        }
        if(!chunk.waypoints.length){leg.status='no-route';break;}
        const part=await walk(page,chunk.waypoints,`${name} · ${from} → ${to}`,controls,{timeoutMs:300000});
        leg.stretches++;leg.durationMs+=part.durationMs;leg.distanceMeters+=part.distanceMeters;leg.waypointsReached+=part.waypointsReached;
        leg.intervals.push(...part.intervals);leg.samples.push(...part.samples);leg.stalls.push(...part.stalls);leg.position=part.position;
        // A loose steer can wedge her against a bin or a trunk: replan from where she stopped
        // (at most 3 times a leg, each one logged), as a player would step around it.
        if(part.status==='blocked'&&leg.replans.length<3){
          // Step aside first: the free direction (1.5 m, clear every 25 cm) that faces most toward the goal.
          const aside=await page.evaluate(([b])=>{
            const [x,,z]=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local;
            const goal=window.metroReview().stations.find(s=>s.id===b)?.destination??[x,z];
            let best=null;
            for(let k=0;k<16;k++){const a=k/16*Math.PI*2,q=[x+Math.cos(a)*1.5,z+Math.sin(a)*1.5];
              let free=true;for(let i=1;i<=6&&free;i++)free=window.inspectCollisionReview(x+Math.cos(a)*.25*i,z+Math.sin(a)*.25*i,false).probe.allowed;
              if(!free)continue;const score=(q[0]-x)*(goal[0]-x)+(q[1]-z)*(goal[1]-z);if(!best||score>best.score)best={q,score};}
            return best?.q??null;
          },[to]);
          if(aside){const step=await walk(page,[aside],`${name} · passo ao lado`,controls,{timeoutMs:20000});leg.distanceMeters+=step.distanceMeters;}
          leg.replans.push({position:part.position,aside,stall:part.stalls.at(-1)?.probe??null});continue;
        }
        if(part.status!=='passed'){leg.status=part.status;break;}
        if(chunk.complete)break;
      }
      await page.waitForTimeout(400);
      const after=await page.evaluate(()=>({streaming:window.inspectWorldStreaming(),corridor:window.inspectStationCorridor()}));
      const {intervals,samples,...rest}=leg;
      const log=after.streaming.streaming.log;
      legs.push({...rest,from,to,routeLength:plan.length,...frameStatistics(intervals),
        frameTimeP99Ms:percentile(intervals,.99),longFrames:intervals.filter(ms=>ms>50).length,
        maxCalls:Math.max(...samples.map(s=>s.calls)),maxTriangles:Math.max(...samples.map(s=>s.triangles)),
        maxGeometries:Math.max(...samples.map(s=>s.geometries)),maxTextures:Math.max(...samples.map(s=>s.textures)),
        maxHeapMB:Math.max(...samples.map(s=>s.heapMB??0)),maxActive:Math.max(...samples.map(s=>s.active)),
        sectorLoads:after.streaming.streaming.loads-before.loads,sectorUnloads:after.streaming.streaming.unloads-before.unloads,
        sectorFailures:after.streaming.streaming.failures-before.failures,
        maxSectorBuildMs:Math.max(0,...log.filter(e=>e.event==='load').map(e=>e.buildMs??0)),
        arrivals:after.corridor.arrivals,timeline:samples.filter((_,i)=>i%8===0)});
      if(leg.status!=='passed')break;
      await page.screenshot({path:join(bundle,`chegada-${to}-${name}.png`)});
      if(full)for(const view of VIEWS.filter(v=>v.after===to&&!captures.some(c=>c.name===v.name))){
        await capture(`${view.name}-${name}.png`,()=>page.evaluate(view=>{
          const s=window.metroReview().stations.find(x=>x.id===view.at),[x,z]=s.destination,g=window.groundingReviewHeight(x,z);
          window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);
        },view));
        await page.evaluate(()=>window.setReviewCamera(null,null));
      }
    }
    // Metro: from the station she stands at, walk into its portal's aura, open the map, ride to Union.
    let metro=null;
    if(legs.length===LEGS.length&&legs.every(l=>l.status==='passed')&&full){
      const here=LEGS.at(-1)[1];
      const portal=await page.evaluate(id=>window.metroReview().stations.find(s=>s.id===id).portal,here);
      const leg=await walk(page,[portal],`${name} · portal ${here}`,controls,{timeoutMs:60000});
      await page.waitForTimeout(300);
      const near=await page.evaluate(()=>window.metroReview().near);
      if(near){
        await page.keyboard.press('e');await page.waitForSelector('[data-metro-go="union-station"]',{timeout:5000});
        await page.screenshot({path:join(bundle,`metro-mapa-esquematico-${name}.png`)});captures.push({name:'metro-mapa-esquematico',file:`metro-mapa-esquematico-${name}.png`});
        const t0=Date.now();
        await page.dispatchEvent('[data-metro-go="union-station"]','click');
        await page.waitForFunction(()=>!window.metroReview().busy,null,{timeout:120000});
        await page.waitForTimeout(800);
        const where=await page.evaluate(()=>({corridor:window.inspectStationCorridor(),pending:window.inspectWorldStreaming().streaming.pending}));
        await page.screenshot({path:join(bundle,`metro-chegada-union-${name}.png`)});captures.push({name:'metro-chegada-union',file:`metro-chegada-union-${name}.png`});
        metro={from:here,to:'union-station',status:where.corridor.canWalk.allowed?'passed':'failed',ms:Date.now()-t0,position:where.corridor.position,
          canWalk:where.corridor.canWalk,pendingAfter:where.pending,portalWalk:leg.status};
      }else metro={from:here,status:'no-portal',portalWalk:leg.status};
    }
    const saved=JSON.parse(await page.evaluate(()=>localStorage.getItem('toronto-live-progress-v1'))??'null');
    await page.keyboard.press('m');await page.waitForTimeout(600);
    await page.screenshot({path:join(bundle,`12-mapa-local-${name}.png`)});captures.push({name:'12-mapa-local',file:`12-mapa-local-${name}.png`});
    if(await page.isVisible('#map-zoom')){await page.click('#map-zoom');await page.waitForTimeout(500);
      await page.screenshot({path:join(bundle,`12-mapa-corredor-${name}.png`)});captures.push({name:'12-mapa-corredor',file:`12-mapa-corredor-${name}.png`});}
    const passed=legs.length===LEGS.length&&legs.every(l=>l.status==='passed')&&(!full||metro?.status==='passed')&&!errors.length;
    return {profile:name,...profile,multiplier:MULTIPLIER,sceneReadyMs,status:passed?'passed':'failed',legs,metro,captures,
      arrivals:saved?.progress?.arrivals??null,memories:{discovered:saved?.discoveredMemories??[],unlocked:saved?.unlockedMemories??[]},errors:errors.slice(0,30),failedRequests:failed};
  }catch(error){return {profile:name,status:'failed',error:error.message};}
  finally{await context.close();}
}

function html(results,meta){
  const rows=results.flatMap(r=>(r.legs??[]).map(l=>`<tr><td>${escape(r.profile)}</td><td>${escape(l.from)} → ${escape(l.to)}</td><td>${escape(l.status)}</td>
<td>${l.distanceMeters?.toFixed(0)} m / ${l.routeLength?.toFixed(0)} m</td><td>${(l.durationMs/1000).toFixed(1)} s</td><td>${l.fps?.toFixed(0)}</td><td>${l.frameTimeP95Ms?.toFixed(1)} / ${l.frameTimeP99Ms?.toFixed(1)}</td>
<td>${l.longFrames}</td><td>${l.replans?.length??0}</td><td>${l.maxCalls}</td><td>${(l.maxTriangles/1e6).toFixed(2)} M</td><td>${l.maxActive}</td><td>${l.sectorLoads}/${l.sectorUnloads}/${l.sectorFailures}</td><td>${l.maxSectorBuildMs}</td><td>${l.maxHeapMB}</td><td>${l.stalls?.length??0}</td></tr>`)).join('');
  const metro=results.filter(r=>r.metro).map(r=>`<p>Metrô (${escape(r.profile)}): ${escape(r.metro.from)} → ${escape(r.metro.to??'')} · ${escape(r.metro.status)} · ${r.metro.ms??'–'} ms · posição ${escape(JSON.stringify(r.metro.position??null))}</p>`).join('');
  const shots=results.flatMap(r=>r.captures??[]).map(c=>`<figure><img src="${escape(c.file)}" width="420"><figcaption>${escape(c.file)}</figcaption></figure>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>Dundas West → St George → Union Station</title>
<style>body{font:14px system-ui;margin:24px;color:#223}table{border-collapse:collapse}td,th{border:1px solid #ccd;padding:4px 6px}figure{display:inline-block;margin:6px}</style>
<h1>Dundas West → St George → Union Station (spec 0019)</h1>
<p>Commit ${escape(meta.commit)}${meta.dirty?' (com alterações locais)':''} · ${escape(meta.generatedAt)} · multiplicador de teste ${MULTIPLIER}× · telefone emulado (viewport, toque, CPU 4×), sem aparelho físico.</p>
<p>Geometria: OpenStreetMap (ODbL). Alturas: City of Toronto 3D Massing (OGL–Toronto). Árvores de rua: Toronto Open Data. Altimetria: HRDEM (NRCan). Fachadas, postes entre os mapeados, placas e a fachada da Union são ilustrativos. CN Tower: silhueta provisória (V5).</p>
<table><tr><th>Perfil</th><th>Trecho</th><th>Status</th><th>Andado / rota</th><th>Tempo</th><th>FPS</th><th>p95/p99 ms</th><th>&gt;50 ms</th><th>Replanejos</th><th>Draw calls</th><th>Triângulos</th><th>Setores ativos</th><th>Setores carga/descarga/falha</th><th>Maior montagem ms</th><th>Heap MB</th><th>Travadas</th></tr>${rows}</table>
${metro}${shots}`;
}

let server=null,target=args.target;
if(!target){
  server=await createServer({root,configFile:join(root,'vite.config.js'),server:{host:'127.0.0.1',port:4182,strictPort:true,hmr:false,watch:null}});
  await server.listen();target='http://127.0.0.1:4182';
}
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
try{
  await rm(bundle,{recursive:true,force:true});await mkdir(bundle,{recursive:true});
  const results=[];
  for(const name of names){
    const result=await walkProfile(browser,target,name);results.push(result);
    console.log('[union-walk]',name,result.status,result.error??'',...(result.legs??[]).map(l=>`${l.from}→${l.to}: ${l.status} ${l.distanceMeters?.toFixed(0)} m ${(l.durationMs/1000).toFixed(0)} s fps ${l.fps?.toFixed(0)} p99 ${l.frameTimeP99Ms?.toFixed(0)} tris ${l.maxTriangles} active ${l.maxActive} sectors ${l.sectorLoads}/${l.sectorUnloads}/${l.sectorFailures} build ${l.maxSectorBuildMs} ms stalls ${l.stalls?.length} replans ${l.replans?.length}`),
      'metro',JSON.stringify(result.metro??null),'errors',result.errors?.length,result.errors?.slice(0,3));
  }
  const meta={profiles:names,commit:git(['rev-parse','HEAD']),dirty:Boolean(git(['status','--porcelain'])),generatedAt:new Date().toISOString(),target};
  await writeFile(join(bundle,'union-walk.json'),JSON.stringify({meta,results},null,1));
  await writeFile(join(bundle,'index.html'),html(results,meta));
  const zip=join(output,'union-walk-review.zip');await rm(zip,{force:true});
  spawnSync('zip',['-qr',zip,'.'],{cwd:bundle});
  console.log('[union-walk]',zip);
  if(results.some(r=>r.status!=='passed'))process.exitCode=1;
}finally{await browser.close();await server?.close();}
