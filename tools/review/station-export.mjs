// Reduced Review Export for the Toronto scene: High Park gate → High Park Station (docs/specs/0015).
// Builds the app, serves it with Vite (no HMR), walks gate → station → gate → park on four
// quality profiles, takes the still captures and zips them with the geographic
// diagnosis and the data provenance.
//   node tools/review/station-export.mjs            → artifacts/reviews/station-corridor-review.zip
//   node tools/review/station-export.mjs --target http://localhost:5179   (reuse a running dev server)
//   node tools/review/station-export.mjs --quick   (iteration check, ~4 min instead of ~10: only the two
//     extreme profiles, desktop Balanced and mobile Low, and no still captures; the full run stays the
//     gate before a PR)
//   node tools/review/station-export.mjs --profiles desktop-high,mobile-low   (any subset)
import {spawn,spawnSync} from 'node:child_process';
import {copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {corridorProfiles,evaluateStationCorridor} from './station-corridor.mjs';
import {captureStationCorridor} from './station-captures.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=join(root,'artifacts/reviews');
const bundle=join(output,'station-corridor');
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});return r.status===0?r.stdout.trim():null;};
const run=(command,args)=>new Promise((resolve,reject)=>{
  const child=spawn(command,args,{cwd:root,stdio:'inherit'});child.once('error',reject);child.once('close',code=>resolve(code));
});
const escape=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function html(walks,captures,meta){
  const rows=walks.flatMap(r=>(r.legs??[]).map(l=>`<tr><td>${escape(r.profile)}</td><td>${escape(l.label.split(' · ')[1])}</td><td>${escape(l.status)}</td>
    <td>${l.distanceMeters.toFixed(1)}</td><td>${(l.durationMs/1000).toFixed(1)}</td><td>${l.fps.toFixed(1)}</td><td>${l.frameTimeP95Ms.toFixed(1)}</td>
    <td>${l.frameTimeP99Ms.toFixed(1)}</td><td>${l.maxCalls}</td><td>${(l.maxTriangles/1e6).toFixed(2)} M</td><td>${l.maxHeapMB}</td><td>${l.stalls.length}</td></tr>`)).join('');
  const shots=captures.flatMap(r=>r.files).map(f=>`<figure><img src="${escape(f.file)}" loading="lazy"><figcaption>${escape(f.file)} · (${f.position.map(v=>v.toFixed(1)).join(', ')}) · ${f.calls} calls</figcaption></figure>`).join('');
  const videos=walks.filter(r=>r.video).map(r=>`<video controls src="${escape(r.video.file)}" width="640"></video>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>Toronto Live · High Park → estação</title>
<style>body{font:14px system-ui;margin:24px;max-width:1200px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;text-align:right}
td:nth-child(-n+3){text-align:left}figure{display:inline-block;margin:6px;width:380px}img{width:100%}figcaption{font-size:12px}</style>
<h1>Cena Toronto: portão do High Park → estação High Park (spec 0015)</h1>
<p>Commit ${escape(meta.commit)} · ${escape(meta.generatedAt)} · ${escape(meta.target)}. Celulares emulados (viewport, toque, CPU 4×); nenhum aparelho físico.</p>
<h2>Caminhada contínua (PlayerController e câmera reais)</h2><table><tr><th>perfil</th><th>trecho</th><th>status</th><th>m</th><th>s</th><th>FPS</th><th>p95 ms</th><th>p99 ms</th><th>draw calls</th><th>triângulos</th><th>heap MB</th><th>paradas</th></tr>${rows}</table>
${videos}<h2>Capturas</h2>${shots}
<p>Diagnóstico geográfico, fontes e limitações: <a href="HIGH_PARK_STATION.md">HIGH_PARK_STATION.md</a>. Dados brutos: station-corridor.json, station-captures.json.</p>`;
}

const {values:{target:given,'package-only':packageOnly,quick,profiles:only}}=parseArgs({options:{target:{type:'string'},'package-only':{type:'boolean'},
  quick:{type:'boolean'},profiles:{type:'string'}}});
const names=only?only.split(',').map(name=>name.trim()):quick?['desktop-balanced','mobile-low']:Object.keys(corridorProfiles);
const unknown=names.filter(name=>!corridorProfiles[name]);
if(unknown.length)throw new Error('Perfis desconhecidos: '+unknown.join(', ')+' (há '+Object.keys(corridorProfiles).join(', ')+').');
let server,target=given;
if(!packageOnly)await rm(bundle,{recursive:true,force:true});
await mkdir(bundle,{recursive:true});
if(!target&&!packageOnly){
  if(await run('npm',['run','build'])!==0)throw new Error('Build falhou.');
  server=await createServer({root,configFile:join(root,'vite.config.js'),server:{host:'127.0.0.1',port:4179,strictPort:true,hmr:false,watch:null}});
  await server.listen();target='http://127.0.0.1:4179';
}
const browser=packageOnly?null:await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
try{
  // --package-only reuses the runs already in the bundle (e.g. after a packaging error).
  const walks=packageOnly?JSON.parse(await readFile(join(bundle,'station-corridor.json'),'utf8')).results:(await evaluateStationCorridor(browser,target,bundle,names)).results;
  const captures=packageOnly?JSON.parse(await readFile(join(bundle,'station-captures.json'),'utf8')).results:quick||only?[]:await captureStationCorridor(browser,target,bundle);
  const meta={profiles:names,partial:names.length<Object.keys(corridorProfiles).length,commit:git(['rev-parse','HEAD']),dirty:Boolean(git(['status','--porcelain'])),generatedAt:new Date().toISOString(),target};
  await copyFile(join(root,'docs/HIGH_PARK_STATION.md'),join(bundle,'HIGH_PARK_STATION.md'));
  const data=JSON.parse(await readFile(join(root,'public/data/toronto-city.osm.json'),'utf8'));
  await writeFile(join(bundle,'provenance.json'),JSON.stringify({...meta,
    osm:{sourceUrl:data.sourceUrl,sourceSha256:data.sourceSha256,extractedAt:data.extractedAt,license:data.license,bboxWgs84:data.bboxWgs84,coverage:data.coverage},
    ground:'flat (HRDEM range along the walk −0.16…+0.53 m)'},null,2)+'\n');
  await writeFile(join(bundle,'index.html'),html(walks,captures,meta));
  const zip=join(output,'station-corridor-review.zip');
  await rm(zip,{force:true});
  if(spawnSync('zip',['-q','-r','-X',zip,'.'],{cwd:bundle}).status!==0)throw new Error('ZIP falhou.');
  console.log('[station-review]',walks.map(r=>r.profile+' '+r.status).join(' · ')+(meta.partial?' (parcial: rode sem --quick antes do PR)':''));
  console.log('[station-review] ZIP: '+zip);
  if(walks.some(r=>r.status!=='passed'))process.exitCode=1;
}finally{await browser?.close();await server?.close();}
