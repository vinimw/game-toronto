import {evaluateWorldCollision} from './world-collision.mjs';
import {evaluateFinalFix} from './final-fix.mjs';
import {evaluateGroundingWalk} from './grounding-walk.mjs';
import {evaluateConnectedExploration} from './connected-exploration.mjs';
import {evaluateCherryHill} from './cherry-hill.mjs';
import {evaluateWorldStreaming} from './world-streaming.mjs';
import {entranceComparison,entranceComparisonHtml,recordEntranceWalk} from './entrance-art.mjs';
import {evaluateTerrainGameplay} from './terrain-gameplay.mjs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {evaluateMemoryGameplay,memoryCaptureCount} from './memory-gameplay.mjs';
import {evaluateCoupledCamera} from './coupled-camera-evaluation.mjs';
import {evaluateAutomaticCamera} from './automatic-camera-evaluation.mjs';
import {evaluateMovement} from './camera-evaluation.mjs';
import {spawn,spawnSync} from 'node:child_process';
import {access,mkdir,mkdtemp,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {points} from './points.js';
import {compareGeometry,cartographicSvg} from './cartography.mjs';
import {reviewPipelineVersion,reviewProfiles} from './profiles.js';
import {motionDurationMs} from './motion-benchmark.js';
import {baselineIdentity,buildComparison,openReviewZip,writeComparisons} from './compare.mjs';
import {writeReport} from './report.mjs';
import {captureMobileGameplay,gameplayCaptures} from './mobile-gameplay.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=join(root,'artifacts/reviews');
const route='/tools/review/index.html';
const {viewport}=reviewProfiles.desktop;
const startedAt=new Date().toISOString();
const abort=new AbortController();
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>abort.abort(new Error('Exportação interrompida.')));
const version=command=>{
  const result=spawnSync('git',command,{cwd:root,encoding:'utf8'});
  return result.status===0?result.stdout.trim():null;
};

function run(command,args,{cwd=root,quiet=false,env=process.env}={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd,env,signal:abort.signal,stdio:quiet?'ignore':'inherit'});
    child.once('error',reject);
    child.once('close',(code,signal)=>resolve({code,signal}));
  });
}
async function check(script,buildDir){
  console.log('[review] npm run '+script);
  try {
    const args=['run',script,...(script==='build'?['--','--outDir',buildDir]:[])];
    const result=await run('npm',args,{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
    return {command:'npm run '+script,status:result.code===0?'passed':'failed',exitCode:result.code,signal:result.signal};
  }catch(error){
    abort.signal.throwIfAborted();
    return {command:'npm run '+script,status:'unavailable',reason:error.code??'Falha ao executar npm'};
  }
}
async function reviewUrl(origin){
  const url=new URL(origin);
  if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||
     url.username||url.password||url.pathname!=='/'||url.search||url.hash){
    throw new Error('REVIEW_URL deve ser uma origem HTTP local, por exemplo http://127.0.0.1:5177.');
  }
  const target=new URL(route,url);
  try{
    const response=await fetch(target,{redirect:'error',signal:AbortSignal.timeout(1200)});
    if(response.ok&&(await response.text()).includes('<title>Toronto Live · Revisão</title>'))return target.href;
  }catch{}
  return null;
}
async function findServer(){
  const requested=process.env.REVIEW_URL;
  if(requested){
    const target=await reviewUrl(requested);
    if(!target)throw new Error('Servidor informado não disponibiliza a página de revisão do Toronto Live.');
    return {target};
  }
  if(process.env.REVIEW_ISOLATED!=='1'){
    for(const port of [5173,5174,5175,5177]){
      const target=await reviewUrl('http://127.0.0.1:'+port);
      if(target)return {target};
    }
  }
  const server=await createServer({root,configFile:false,server:{
    host:'127.0.0.1',port:4178,hmr:false,watch:null,
  }});
  try {
    await server.listen();
    const {port}=server.httpServer.address();
    return {target:'http://127.0.0.1:'+port+route,server};
  }catch(error){await server.close();throw error;}
}
async function launch(){
  const executablePath=process.env.REVIEW_BROWSER_PATH;
  try {
    if(executablePath)return await chromium.launch({executablePath});
    try {await access(chromium.executablePath());}
    catch {return await chromium.launch({channel:'chrome'});}
    return await chromium.launch();
  }catch(error){
    if(executablePath)throw error;
    throw new Error('Não foi possível abrir Chromium ou Google Chrome. Instale com npx playwright-core install chromium ou informe REVIEW_BROWSER_PATH.',{cause:error});
  }
}
const safeMessage=message=>String(message)
  .replace(/https?:\/\/[^\s"'<>]+/g,value=>{
    try {const url=new URL(value);return url.origin+url.pathname;}catch{return '[URL]';}
  })
  .replace(/\/(?:Users|private\/var|var\/folders|home)\/[^\s)]+/g,'[local path]')
  .replace(/(bearer\s+|(?:token|password|secret|api[_-]?key)\s*[:=]\s*)[^\s,;]+/gi,'$1[redacted]')
  .slice(0,1200);

async function collectProfile(browser,target,dir,profileId,expanded=false,legacyEntrance=false,legacyCherry=false,legacyGrounding=false,foundationV1=false){
  const profile=reviewProfiles[profileId];
  const page=await browser.newPage({viewport:profile.viewport,deviceScaleFactor:profile.deviceScaleFactor,
    isMobile:profile.mobileViewportSimulation,hasTouch:profile.mobileViewportSimulation,
    locale:'pt-BR',timezoneId:'UTC',serviceWorkers:'block'});
  const url=new URL(target);
  url.searchParams.set('profile',profileId);
  if(expanded)url.searchParams.set('park','expanded');
  if(legacyEntrance)url.searchParams.set('entrance','legacy');
  if(legacyCherry)url.searchParams.set('cherry','legacy');
  if(legacyGrounding)url.searchParams.set('grounding','legacy');
  if(foundationV1)url.searchParams.set('grounding','v1');
  const origin=url.origin;
  const issues=[],captures=[],metrics=[];
  const selected=points.filter(point=>(point.profile??'desktop')===profileId&&Boolean(point.expanded)===expanded&&Boolean(point.legacyEntrance)===legacyEntrance&&Boolean(point.legacyCherry)===legacyCherry&&Boolean(point.legacyGrounding)===legacyGrounding&&Boolean(point.foundationV1)===foundationV1);
  let geography={status:'unavailable'},motion=null;
  const geographicFiles=[];
  let current=null;
  const record=(type,details)=>issues.push({type,captureId:current,...details});
  await page.route('**/*',route=>{
    if(new URL(route.request().url()).origin!==origin)return route.abort('blockedbyclient');
    return route.continue();
  });
  await page.exposeBinding('reviewRejection',(_,message)=>record('unhandled-rejection',{message:safeMessage(message)}));
  await page.addInitScript(()=>{
    window.addEventListener('unhandledrejection',event=>window.reviewRejection(String(event.reason)).catch(()=>{}));
  });
  page.on('pageerror',error=>record('javascript',{message:safeMessage(error.message)}));
  page.on('console',message=>{
    if(message.type()==='error')record('console.error',{message:safeMessage(message.text())});
  });
  page.on('requestfailed',request=>record('asset-request-failed',{
    url:safeMessage(request.url()),reason:safeMessage(request.failure()?.errorText)}));
  page.on('response',response=>{
    if(response.status()>=400)record('asset-http-error',{url:safeMessage(response.url()),status:response.status()});
  });

  const evaluate=(method,id,timeout=25000)=>page.evaluate(async ({method,id,timeout})=>{
    let timer;
    try{
      return await Promise.race([
        window.torontoLiveReview[method](id),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Tempo excedido em '+method)),timeout);}),
      ]);
    }finally{clearTimeout(timer);}
  },{method,id,timeout});

  try {
    await page.goto(url.href,{waitUntil:'load',timeout:20000});
    await page.waitForFunction(version=>window.torontoLiveReview?.version===version,reviewPipelineVersion,{timeout:12000});
    // The first HUD pose starts from equivalent fresh scenes in both variants.
    selected.sort((a,b)=>Number(b.id.startsWith('96-v2-hud'))-Number(a.id.startsWith('96-v2-hud')));
    for(const point of selected){
      abort.signal.throwIfAborted();
      current=point.id;
      const base={id:point.id,label:point.label,region:point.region};
      try {
        const result=await evaluate('prepare',point.id);
        if(result.status==='unavailable'){
          captures.push({...base,...result});
          console.log('[review] indisponível '+point.id+' · '+result.reason);
          continue;
        }
        const file='screenshots/'+result.fileStem+'.png';
        const screenshot=await page.screenshot({path:join(dir,file),animations:'disabled',timeout:10000});
        if(point.id==='71-grenadier-pond'||point.pondOblique){
          const dominant=await page.evaluate(async png=>{
            const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();
            const canvas=document.createElement('canvas');canvas.width=96;canvas.height=54;
            const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,96,54);
            const {data}=ctx.getImageData(0,0,96,54),histogram=new Map();
            for(let i=0;i<data.length;i+=4){
              const key=(data[i]>>5)*64+(data[i+1]>>5)*8+(data[i+2]>>5);
              histogram.set(key,(histogram.get(key)??0)+1);
            }
            return Math.max(...histogram.values())/(data.length/4);
          },screenshot.toString('base64'));
          if(dominant>.82)throw new Error('Vista aérea quase uniforme: '+dominant.toFixed(3));
          result.dominantColorFraction=dominant;
        }
        captures.push({...base,...result,file});
        try{
          const values=await evaluate('measure',point.id);
          metrics.push({captureId:point.id,...values});
        }catch(error){
          record('performance-failed',{message:safeMessage(error.message)});
          metrics.push({captureId:point.id,status:'unavailable'});
        }
        console.log('[review] capturado '+result.fileStem);
      }catch(error){
        const reason=safeMessage(error.message);
        captures.push({...base,status:'failed',reason});
        record('capture-failed',{message:reason});
        console.error('[review] falha em '+point.id+' · '+reason);
      }
    }
    if(profileId==='desktop'&&expanded&&!legacyEntrance&&!legacyCherry&&!legacyGrounding&&!foundationV1)geography=await page.evaluate(()=>window.torontoLiveReview.expandedTerrain());
    if(profileId==='desktop'&&!expanded){
      current='motion-high-park';
      try{
        motion=await evaluate('motion',null,motionDurationMs+12000);
      }catch(error){
        const reason=safeMessage(error.message);
        motion={status:'failed',reason};
        record('motion-failed',{message:reason});
      }
      motion={...motion,errors:issues.filter(issue=>issue.captureId===current)};
      if(motion.errors.length&&motion.status==='passed')motion.status='failed';
      console.log('[review] Percurso: '+motion.status);
      current=null;
      geography=await page.evaluate(()=>window.torontoLiveReview.geography());
    }
    if(geography.status==='source-comparison'){
      const scene=captures.find(capture=>capture.id==='06-high-park-ortografica'&&capture.origin==='OSM REAL');
      const source=await readFile(join(root,'tools/data/high-park-north.osm-source.json'));
      const parts=await page.evaluate(()=>window.torontoLiveReview.renderedGeometry());
      const comparison=compareGeometry(source,parts,scene);
      geography.cartography=comparison.report;
      console.log('[review] Cartografia: '+comparison.report.status);
      await mkdir(join(dir,'geography'),{recursive:true});
      const snapshot=comparison.report.snapshot.file;
      await writeFile(join(dir,snapshot),comparison.snapshot);
      geographicFiles.push(snapshot);
      for(const [file,overlay] of [['07-high-park-referencia-osm',false],['08-high-park-sobreposicao',true]]){
        const path='screenshots/'+file+'.png';
        await page.setContent('<style>body{margin:0}</style>'+cartographicSvg(comparison,overlay,geography.navigation?.points));
        await page.screenshot({path:join(dir,path),timeout:10000});
        geographicFiles.push(path);
      }
    }
  }catch(error){
    record('review-page-failed',{message:safeMessage(error.message)});
    for(const point of selected)if(!captures.some(capture=>capture.id===point.id)){
      captures.push({id:point.id,label:point.label,region:point.region,status:'failed',reason:'Página de revisão indisponível.'});
    }
  }finally {await page.close();}
  const parkDemo=captures.some(capture=>capture.region==='high-park' && capture.origin==='DEMO');
  for(const issue of issues){
    if(parkDemo && issue.type==='asset-http-error' && issue.status===404 && issue.url.endsWith('/data/high-park.osm.json')){
      issue.expected=true;issue.reason='Recorte OSM opcional ausente; o jogo carregou o High Park DEMO.';
    }
  }
  return {captures,issues,metrics,geography,geographicFiles,motion};
}

async function publish(stage,bundle,archive){
  const latest=join(output,'latest'),backup=join(stage,'previous-latest');
  let previous=false,published=false;
  try{
    try{await rename(latest,backup);previous=true;}
    catch(error){if(error.code!=='ENOENT')throw error;}
    await rename(bundle,latest);published=true;
    await rename(archive,join(output,'toronto-live-review.zip'));
  }catch(error){
    if(published)await rm(latest,{recursive:true,force:true});
    if(previous)await rename(backup,latest);
    throw error;
  }
}

async function main(){
  const {values:{baseline,standalone,'baseline-sha256':expectedSha256,'camera-evaluation':cameraEvaluation,'video-fps':videoFps='24'}}=parseArgs({
    options:{baseline:{type:'string'},standalone:{type:'boolean'},'baseline-sha256':{type:'string'},'camera-evaluation':{type:'boolean'},'video-fps':{type:'string'}},
  });
  if(!['12','24'].includes(videoFps))throw new Error('Use --video-fps 12 ou --video-fps 24.');
  if(baseline===''||(expectedSha256!==undefined&&!baseline))throw new Error('Informe o arquivo em --baseline.');
  await mkdir(output,{recursive:true});
  const lock=join(output,'.export-lock');
  try {await mkdir(lock);}catch(error){
    if(error.code==='EEXIST')throw new Error('Já existe uma exportação em andamento. Veja docs/REVIEW_EXPORT.md.');
    throw error;
  }
  let stage,server,browser,closeOnAbort;
  try {
    stage=await mkdtemp(join(output,'.stage-'));
    const bundle=join(stage,'report'),archive=join(stage,'toronto-live-review.zip');
    const prior=baseline?await openReviewZip(resolve(baseline),stage,{outputZip:join(output,'toronto-live-review.zip'),expectedSha256}):null;
    await mkdir(join(bundle,'screenshots'),{recursive:true});
    const git={commit:version(['rev-parse','HEAD']),dirty:null};
    const changes=version(['status','--porcelain']);
    if(changes!==null)git.dirty=Boolean(changes);
    const checks={}
    checks.build=await check('build',join(stage,'build'));
    checks.tests=await check('test');
    abort.signal.throwIfAborted();
    const started=await findServer();server=started.server;
    console.log('[review] '+(server?'Vite iniciado para as capturas.':'Reutilizando servidor Vite.'));
    browser=await launch();
    closeOnAbort=()=>{void browser.close().catch(()=>{});};
    abort.signal.addEventListener('abort',closeOnAbort,{once:true});
    abort.signal.throwIfAborted();
    const profiles=[];
    for(const id of Object.keys(reviewProfiles))profiles.push(await collectProfile(browser,started.target,bundle,id));
    const [desktop]=profiles;
    const terrainDesktop=await collectProfile(browser,started.target,bundle,'desktop',true);
    profiles.push(terrainDesktop,await collectProfile(browser,started.target,bundle,'mobile',true),
      await collectProfile(browser,started.target,bundle,'desktop',true,true),
      await collectProfile(browser,started.target,bundle,'mobile',true,true),
      await collectProfile(browser,started.target,bundle,'desktop',true,false,true),
      await collectProfile(browser,started.target,bundle,'desktop',true,false,false,true),
      await collectProfile(browser,started.target,bundle,'desktop',true,false,false,false,true),
      await collectProfile(browser,started.target,bundle,'mobile',true,false,false,false,true));
    const terrainReport=terrainDesktop.geography;
    const terrainFiles=['geography/high-park-expanded.osm-source.json.gz','geography/high-park-hrdem.tif'];
    await mkdir(join(bundle,'geography'),{recursive:true});
    const terrainAssets=await Promise.all(terrainFiles.map(file=>readFile(join(root,'tools/data',file.split('/').at(-1)))));
    const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
    const terrainPose=terrainDesktop.captures.find(capture=>capture.id==='43-expanded-overview');
    const verified=hash(gunzipSync(terrainAssets[0]))===terrainPose?.sourceSha256&&
      hash(terrainAssets[1])===terrainReport.source?.sourceSha256;
    await Promise.all(terrainFiles.map((file,i)=>writeFile(join(bundle,file),terrainAssets[i])));
    terrainReport.snapshots={files:terrainFiles,verified};
    terrainReport.gameplay=await evaluateTerrainGameplay(browser,started.target,safeMessage);
    const groundingWalk=await evaluateGroundingWalk(browser,started.target,bundle);
    checks.buildingGrounding={status:terrainReport.buildingGrounding?.status==='passed'&&groundingWalk.status==='passed'?'passed':'failed',report:'building-grounding.json'};
    if(checks.buildingGrounding.status==='failed')terrainDesktop.issues.push({type:'building-grounding-failed',message:groundingWalk.error??'Consulte building-grounding.json.'});
    checks.expandedTerrain={status:verified&&terrainReport.gameplay.status==='passed'?terrainReport.status:'failed',
      report:'high-park-terrain-review.json'};
    console.log('[review] High Park ampliado: '+checks.expandedTerrain.status);
    if(checks.expandedTerrain.status!=='passed')terrainDesktop.issues.push({type:'expanded-terrain-failed',
      message:'Consulte high-park-terrain-review.json.'});
    const gameplay=await captureMobileGameplay(browser,started.target,bundle,safeMessage);
    checks.touch=gameplay.touch;
    const {geography,geographicFiles,motion}=desktop;
    const memoryGameplay=await evaluateMemoryGameplay(browser,started.target,bundle,safeMessage);
    checks.memories={status:memoryGameplay.status,report:'memory-gameplay.json'};
    const captures=[...profiles.flatMap(result=>result.captures),...gameplay.captures,
      ...memoryGameplay.scenarios.flatMap(scenario=>scenario.captures)]
      .sort((a,b)=>a.id.localeCompare(b.id));
    const issues=[...profiles.flatMap(result=>result.issues),...gameplay.issues];
    for(const scenario of memoryGameplay.scenarios){
      if(scenario.status!=='passed')issues.push({type:'memory-gameplay-failed',scenario:scenario.id,message:scenario.error});
      for(const message of scenario.errors)issues.push({type:'memory-gameplay-browser-error',scenario:scenario.id,message});
    }
    const metrics=profiles.flatMap(result=>result.metrics);
    const matchedEntrance=entranceComparison(captures);
    const entranceWalk=await recordEntranceWalk(browser,started.target,bundle,safeMessage);
    const entranceStatus=matchedEntrance.every(pair=>pair.matched)&&entranceWalk.status==='passed'?'passed':'failed';
    checks.entranceArt={status:entranceStatus,report:'north-entrance-art.json'};
    console.log('[review] Entrada norte: '+(entranceWalk.reason??entranceStatus));
    if(entranceStatus!=='passed')issues.push({type:'entrance-art-failed',message:entranceWalk.reason??'Enquadramentos divergentes.'});
    const photo='reference/high-park-gates-sookie.jpg';
    await mkdir(join(bundle,'reference'),{recursive:true});
    await writeFile(join(bundle,photo),await readFile(join(root,'tools/art',photo)));
    const entranceFiles=[photo,'north-entrance-comparison.html','north-entrance-art.json',
      ...(entranceWalk.file?[entranceWalk.file]:[])];
    await writeFile(join(bundle,'north-entrance-comparison.html'),entranceComparisonHtml(matchedEntrance,entranceWalk));
    const streaming=await evaluateWorldStreaming(browser,started.target,bundle,safeMessage);
    checks.worldStreaming={status:streaming.status,report:'world-streaming.json'};
    for(const scenario of streaming.cases)if(scenario.streaming?.video?.status==='failed')
      issues.push({type:'streaming-video-fidelity',severity:'evidence-warning',message:scenario.streaming.video.error,mobile:scenario.mobile});
    if(streaming.status!=='passed')issues.push({type:'world-streaming-failed',message:'Consulte world-streaming.json.'});
    for(const failure of streaming.network.expectedNetworkFailures??[])
      issues.push({type:'streaming-network-simulation',...failure,expected:true});
    const cherry=await evaluateCherryHill(browser,started.target,bundle,safeMessage);
    checks.cherryHill={status:cherry.status,report:'cherry-hill.json'};
    if(cherry.status!=='passed')issues.push({type:'cherry-hill-failed',message:cherry.error});
    const pond=await evaluateCherryHill(browser,started.target,bundle,safeMessage,{pond:true});
    checks.grenadierPond={status:pond.status,report:'grenadier-pond.json'};
    if(pond.status!=='passed')issues.push({type:'grenadier-pond-failed',message:pond.error??'Percurso ou ciclo de streaming incompleto.'});
    const maple=await evaluateCherryHill(browser,started.target,bundle,safeMessage,{maple:true});
    checks.mapleGarden={status:maple.status,report:'maple-garden.json'};
    if(maple.status!=='passed')issues.push({type:'maple-garden-failed',message:maple.error??'Percurso ou streaming incompleto.'});
    const cafe=await evaluateCherryHill(browser,started.target,bundle,safeMessage,{cafe:true});
    checks.grenadierCafe={status:cafe.status,report:'grenadier-cafe.json'};
    if(cafe.status!=='passed')issues.push({type:'grenadier-cafe-failed',message:cafe.error??'Percurso local incompleto.'});
    const collisionAudit=await evaluateWorldCollision(browser,started.target,bundle);
    checks.worldCollision={status:collisionAudit.status,report:'world-collision-audit.json'};
    if(collisionAudit.status!=='passed')issues.push({type:'world-collision-failed',message:'Consulte world-collision-audit.json.'});
    const finalFix=await evaluateFinalFix(browser,started.target,bundle);
    checks.shoreNavigation={status:finalFix.status,report:'navigation-final-fix.json'};
    if(finalFix.status!=='passed')issues.push({type:'shore-navigation-failed',message:'Consulte navigation-final-fix.json.'});
    const connected=await evaluateConnectedExploration(browser,started.target,bundle);
    checks.connectedExploration={status:connected.status,report:'connected-exploration.json'};
    if(connected.status!=='passed')issues.push({type:'connected-exploration-partial',message:'Consulte o ponto de bloqueio no diagnóstico.'});
    const movementTrace=await evaluateMovement(browser,started.target,bundle,cameraEvaluation,Number(videoFps));
    checks.movement={status:movementTrace.status,report:'movement-diagnostics.json'};
    if(movementTrace.status!=='passed')issues.push({type:'movement-diagnostics-failed',
      message:'Consulte movement-diagnostics.json para os cenários que falharam.'});
    const automaticCamera=await evaluateAutomaticCamera(browser,started.target,bundle,false,Number(videoFps));
    checks.automaticCamera={status:automaticCamera.status,report:'automatic-camera-diagnostics.json'};
    if(automaticCamera.status!=='passed')issues.push({type:'automatic-camera-failed',
      message:'Consulte automatic-camera-diagnostics.json para os cenários que falharam.'});
    const coupledPrototype=await evaluateCoupledCamera(browser,started.target,bundle,{prototype:true});
    checks.coupledPrototype={status:coupledPrototype.status,report:'coupled-camera-diagnostics.json'};
    if(coupledPrototype.status!=='passed')issues.push({type:'coupled-prototype-failed',
      message:'Consulte os cenários do protótipo em coupled-camera-diagnostics.json.'});
    const coupledCamera=await evaluateCoupledCamera(browser,started.target,bundle,{video:cameraEvaluation,fps:Number(videoFps)});
    checks.coupledCamera={status:coupledCamera.status,report:'coupled-camera-diagnostics.json'};
    if(coupledCamera.status!=='passed')issues.push({type:'coupled-camera-failed',
      message:'Consulte coupled-camera-diagnostics.json para os cenários que falharam.'});
    const videos=[...movementTrace.videos,...coupledCamera.videos];
    abort.signal.throwIfAborted();
    geography.git=git;
    const browserInfo={engine:'chromium',version:browser.version(),headless:true};
    const runtime={browser:browserInfo,platform:process.platform,architecture:process.arch};
    const success=captures.filter(c=>c.status==='captured').length;
    const unavailable=captures.filter(c=>c.status==='unavailable').length;
    const failed=captures.length-success-unavailable;
    const partial=success!==points.length+gameplayCaptures.length+memoryCaptureCount||geographicFiles.length!==3||
      geography.cartography?.status!=='within-tolerance'||geography.navigation?.status!=='passed'||
      motion?.status!=='passed'||Object.values(checks).some(check=>check.status!=='passed')||
      issues.some(issue=>!issue.expected);
    const metadata={schemaVersion:2,pipelineVersion:reviewPipelineVersion,status:partial?'partial':'complete',
      exportedAt:startedAt,git,checks,browser:browserInfo,runtime,profiles:reviewProfiles,
      ...(prior?{baseline:baselineIdentity(prior)}:{}),
      reproducibility:{animationTimeSeconds:0,lighting:'Iluminação fixa da cena, sem relógio de dia.',
        proceduralSeedPolicy:'Sementes fixas definidas no gerador versionado pelo commit Git.'},
      viewport,resolution:viewport,captures,geographicEvidence:geographicFiles,entranceComparison:'north-entrance-comparison.html',
      video:pond.video?{status:pond.status==='passed'?'validated':'failed',files:[pond.video,...connected.videos,...(cafe.video?[cafe.video]:[]),...(maple.video?[maple.video]:[]),...videos],
        artifacts:[...connected.results.flatMap(run=>run.video?[{file:run.video.file,status:run.status,diagnostic:'connected-exploration.json'}]:[]),{file:pond.video,status:pond.status,encodingFps:pond.playback?.fps,diagnostic:'grenadier-pond.json'},
          ...(cafe.video?[{file:cafe.video,status:cafe.status,encodingFps:cafe.playback?.fps,diagnostic:'grenadier-cafe.json'}]:[]),
          ...(maple.video?[{file:maple.video,status:maple.status,encodingFps:maple.playback?.fps,diagnostic:'maple-garden.json'}]:[]),
          ...(cherry.video?[{file:cherry.video,status:cherry.status,encodingFps:cherry.playback?.fps,diagnostic:'cherry-hill.json'}]:[]),
          ...streaming.videos.map(file=>({file,status:streaming.status,diagnostic:'world-streaming.json'})),
          ...videos.map(file=>({file,encodingFps:Number(videoFps)}))]}:cameraEvaluation?{status:movementTrace.status==='passed'&&automaticCamera.status==='passed'&&coupledPrototype.status==='passed'&&coupledCamera.status==='passed'?'validated':'failed',files:videos,encodingFps:Number(videoFps)}
        :{status:'not-generated',reason:'Use --camera-evaluation para gravar os clipes.'}};
    const performance={schemaVersion:2,runtime,environment:'Navegador automatizado. Os resultados não equivalem ao desempenho em dispositivos móveis reais.',
      method:'Intervalo bruto entre requestAnimationFrame. 15 intervalos de aquecimento e 75 amostras por vista estática.',
      captures:metrics,worldStreaming:'world-streaming.json',motion:motion?{...motion,runtime}:null};
    const json=(file,value)=>writeFile(join(bundle,file),JSON.stringify(value,null,2)+'\n');
    await Promise.all([json('metadata.json',metadata),json('performance.json',performance),json('console-errors.json',issues),json('geographic-correspondence.json',geography)]);

    await json('north-entrance-art.json',{status:entranceStatus,pairs:matchedEntrance,walk:entranceWalk,photo});
    await json('high-park-terrain-review.json',terrainReport);
    const foundationBenchmark={
      scope:'Cena expandida desktop recém-carregada, pose HUD idêntica, tempo da cena fixo. V1 versus V2; sceneLoadMs abrange toda a cena.',
      baseline:metrics.find(metric=>metric.captureId==='96-v2-hud-baseline')??null,
      current:metrics.find(metric=>metric.captureId==='96-v2-hud')??null,
    };
    await json('building-grounding.json',{git,exportedAt:startedAt,...terrainReport.buildingGrounding,foundationBenchmark,walk:groundingWalk});
    await json('world-streaming.json',streaming);
    await json('cherry-hill.json',cherry);
    await json('grenadier-pond.json',pond);
    await json('maple-garden.json',maple);
    await json('grenadier-cafe.json',cafe);
    await json('connected-exploration.json',connected);
    await json('memory-gameplay.json',memoryGameplay);
    await json('movement-diagnostics.json',movementTrace);
    await json('automatic-camera-diagnostics.json',automaticCamera);
    await json('coupled-camera-diagnostics.json',{...coupledCamera,prototype:coupledPrototype});
    const movementFiles=['movement-diagnostics.json','automatic-camera-diagnostics.json','coupled-camera-diagnostics.json',...videos];

    const imageFiles=[...geographicFiles.filter(file=>file.endsWith('.png')),...captures.flatMap(capture=>capture.file?[capture.file]:[])];
    const current={metadata,performance,readImage:file=>readFile(join(bundle,file))};
    const comparison=prior?await buildComparison(prior,current):null;
    const comparisonFiles=comparison?await writeComparisons(bundle,comparison):[];
    const reportData={metadata,performance,geography,issues,imageFiles,readImage:current.readImage,comparison};
    await writeReport(join(bundle,'report.html'),reportData);
    const standaloneFiles=standalone?['report-standalone.html']:[];
    if(standalone)await writeReport(join(bundle,standaloneFiles[0]),{...reportData,standalone:true});

    // Explicit allowlist. Nothing outside this staging directory can enter the archive.
    const files=[...collisionAudit.files,...finalFix.files,'metadata.json','performance.json','console-errors.json','geographic-correspondence.json',
      'report.html','connected-exploration.json',...connected.videos,'grenadier-cafe.json',...(cafe.video?[cafe.video]:[]),'maple-garden.json',...(maple.video?[maple.video]:[]),'grenadier-pond.json',...(pond.video?[pond.video]:[]),'cherry-hill.json',...(cherry.video?[cherry.video]:[]),'world-streaming.json',...streaming.videos,...entranceFiles,'high-park-terrain-review.json','building-grounding.json',...(groundingWalk.video?[groundingWalk.video]:[]),...terrainFiles,'memory-gameplay.json',...movementFiles,...standaloneFiles,...geographicFiles,...captures.flatMap(capture=>capture.file?[capture.file]:[]),...comparisonFiles];
    if((await run('zip',['-q','-X',archive,...files],{cwd:bundle})).code!==0)
      throw new Error('Falha ao criar o ZIP.');
    if((await run('unzip',['-tq',archive],{quiet:true})).code!==0)
      throw new Error('O ZIP não passou na verificação de integridade.');
    await publish(stage,bundle,archive);
    console.log('[review] '+(partial?'Pacote parcial':'Sucesso')+' · '+success+' capturas, '+unavailable+' indisponíveis, '+failed+' falharam.');
    console.log('[review] ZIP: '+join(output,'toronto-live-review.zip'));
    if(partial)process.exitCode=1;
  }finally{
    if(closeOnAbort)abort.signal.removeEventListener('abort',closeOnAbort);
    try {await Promise.allSettled([browser?.close(),server?.close()]);}
    finally {
      if(stage)await rm(stage,{recursive:true,force:true});
      await rm(lock,{recursive:true,force:true});
    }
  }
}

main().catch(error=>{
  console.error('[review] Falha: '+safeMessage(error.message));
  if(error.cause)console.error('[review] '+safeMessage(error.cause.message));
  process.exitCode=1;
});
