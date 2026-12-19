// Spec 0080 (V13.1): stills and a benchmark of the Eglinton West corridor (EC Toronto, the Northern District Library,
// Sake Bar Kushi and the walk from Eglinton Station) through the review camera.
//   node tools/review/eglinton-west.mjs <base-url> <out-dir> [profile]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she is moved (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-aerial-corridor',at:[5000,-5960],eye:[0,330,330],look:[0,0,0]},
  {name:'02-station-exit-west',at:[5300,-6010],eye:[8,2.4,4],look:[-60,4,10]},
  {name:'03-eglinton-west-street',at:[5150,-5985],eye:[10,2.2,4],look:[-60,5,-18]},
  {name:'04-ec-toronto-facade',at:[5050,-5950],eye:[0,1.7,4],look:[-6,8,-22]},
  {name:'05-ec-toronto-entrance',at:[5044,-5968],eye:[3,2,6],look:[-1,3,-6]},
  {name:'06-library-orchard-view',at:[5240,-6190],eye:[-4,2,10],look:[-2,10,-30]},
  {name:'07-library-entrance',at:[5262,-6226],eye:[8,2,2],look:[-8,4,0]},
  {name:'08-kushi-across',at:[4671,-5862],eye:[-3,2.2,3],look:[6,3,22]},
  {name:'09-kushi-storefront',at:[4676,-5845],eye:[-3,1.8,-5],look:[0,2.6,4]},
  {name:'10-return-east',at:[4740,-5878],eye:[-6,2.2,-3],look:[60,5,-18]},
];
const [base='http://127.0.0.1:5293',out='out',profile='desktop-balanced']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const stats=[];
for(const v of VIEWS){
  const s=await openWaterfront(browser,base,profile,v.at);
  try{
    await s.page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),v.at).catch(()=>{});
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await settle(s.page);await s.page.waitForTimeout(3000);
    await s.page.screenshot({path:join(out,v.name+'.png')});
    const info=await s.page.evaluate(()=>({...JSON.parse(document.querySelector('canvas').dataset.resources||'{}'),
      landmarks:window.inspectLandmarks?.().filter(l=>['ec-toronto','northern-district-library','sake-bar-kushi'].includes(l.id)).map(l=>({id:l.id,near:l.near,far:l.far,error:l.error}))}));
    stats.push({view:v.name,calls:info.calls,triangles:info.triangles,landmarks:info.landmarks,errors:s.errors.slice(0,3)});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
  finally{await s.context.close();}
}
// The owner's test links: ?spawn=<landmark> starts the game at that landmark's entrance anchor (no review camera).
for(const id of ['ec-toronto','northern-district-library','sake-bar-kushi']){
  const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage();
  try{
    await page.goto(new URL(`/?character=woman&spawn=${id}`,base).href);
    await page.waitForFunction(()=>document.querySelector('#app')?.dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
    await page.waitForFunction(id=>window.inspectLandmarks?.().find(l=>l.id===id)?.near,id,{timeout:60000}).catch(()=>{});await page.waitForTimeout(3000);await page.screenshot({path:join(out,`spawn-${id}.png`)});
    stats.push({spawn:id,hud:await page.evaluate(()=>document.body.innerText.match(/\d+m E · \d+m N/)?.[0])});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log('spawn',id,'FAILED',e.message.split('\n')[0]);}
  finally{await context.close();}
}
await writeFile(join(out,'stats.json'),JSON.stringify(stats,null,1));
await browser.close();
