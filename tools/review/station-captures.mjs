// Still captures of the Toronto scene: Bloor St W at the High Park gate, High Park
// Ave and the High Park Station exterior (docs/specs/0015, "cena Toronto"). Poses
// are staged with the review hooks; the continuous walk is station-corridor.mjs.
//   node tools/review/station-captures.mjs http://localhost:5179 artifacts/reviews/station-corridor
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const toward=([x,z],[tx,tz])=>Math.atan2(x-tx,z-tz);
const door=[-132.84,-175.67];
// [file, player position, look-at point, optional camera override {eye, look}, options]
export const stationShots=[
  ['01-aerea',[-35.3,-141.5],[-24.57,-116.97],{eye:[-10,95,-60],look:[-85,0,-170]}],
  ['02-inicio-portao',[-29.2,-121.2],[-32.01,-130.69]],
  ['03-bloor-st-w',[-35.3,-141.54],[30,-157]],
  ['04-cruzamento',[-29.2,-120.96],[-32.01,-130.69],{eye:[-5,22,-112],look:[-36,0,-142]}],
  ['05-high-park-ave',[-37.9,-152.89],[-46.86,-186.08]],
  ['06-aproximacao',[-79.8,-191.8],door],
  ['07-fachada-jogador',null,door],
  ['08-fachada-placa',null,door,{eye:[-121,3.2,-181.5],look:[-133,3.6,-174.5]}],
  ['09-volta',[-46.86,-186.08],[-35.3,-141.54]],
  ['10-volta-portao',[-32.01,-130.69],[-19.64,-108.4]],
  ['11-mapa',[-37.9,-152.89],[-46.86,-186.08],null,{map:true}],
  ['12-letreiro-ao-lado-do-portao',[-36,-124],[-33,-112]],
  ['12b-portao-da-travessia',[-27,-134],[-22,-112]],
  ['12c-aura-entrar-no-high-park',[-17.0,-119.6],[-16.8,-118.87]],
  ['13-parque-visto-da-bloor',[-38,-140],[-30,-60]],
];

async function capture(browser,target,bundle,{name,viewport,mobile,quality,shots}){
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[],failed=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.status()>=400)failed.push(response.status()+' '+response.url());});
  await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
      // The project has no favicon (also on main); keep the browser's probe out of the error log.
      await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
  try{
    await page.goto(new URL('/?review=1&park=expanded',target).href);
    await page.waitForFunction(()=>document.querySelector('#app')?.dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
    await page.evaluate(q=>window.setReviewQuality(q),quality);
    const {city}=await page.evaluate(()=>window.inspectStationCorridor());
    const files=[];
    for(const [file,position,look,camera,options={}] of shots){
      const at=position??city.station.destination;
      await page.evaluate(([at,yaw,camera])=>{
        window.stageCameraReview(at,yaw);window.setReviewCamera(camera?.eye??null,camera?.look??null);
        window.prepareReviewPresentation?.();
      },[at,toward(at,look),camera]);
      await page.waitForTimeout(2600);
      if(options.map){await page.keyboard.press('m');await page.waitForTimeout(700);}
      const path=join(bundle,file+'-'+name+'.png');
      await page.screenshot({path});
      if(options.map)await page.keyboard.press('m');
      const state=await page.evaluate(()=>{const s=window.inspectWorldStreaming(),c=window.inspectStationCorridor();
        return {position:c.position,terrainY:c.terrain,city:c.streaming,calls:s.renderer.calls,triangles:s.renderer.triangles};});
      files.push({file:file+'-'+name+'.png',...state});
    }
    await page.evaluate(()=>window.setReviewCamera(null,null));
    return {profile:name,viewport,quality,files,errors,failedRequests:failed};
  }finally{await context.close();}
}

export async function captureStationCorridor(browser,target,bundle){
  await mkdir(bundle,{recursive:true});
  const runs=[
    {name:'desktop-high',viewport:{width:1280,height:720},mobile:false,quality:'high',shots:stationShots},
    {name:'mobile-balanced',viewport:{width:390,height:844},mobile:true,quality:'balanced',
      shots:stationShots.filter(([file])=>['02-inicio-portao','05-high-park-ave','07-fachada-jogador'].includes(file))},
  ];
  const results=[];
  for(const run of runs)results.push(await capture(browser,target,bundle,run));
  await writeFile(join(bundle,'station-captures.json'),JSON.stringify({generatedAt:new Date().toISOString(),
    note:'Poses staged with review hooks in the Toronto scene. Mobile is emulated (viewport and touch); no physical device.',results},null,2)+'\n');
  return results;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [target='http://localhost:5179',bundle='artifacts/reviews/station-corridor']=process.argv.slice(2);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const result of await captureStationCorridor(browser,target,bundle))
      console.log(result.profile,result.files.length,'capturas','erros',result.errors.length,result.failedRequests);
  }finally{await browser.close();}
}
