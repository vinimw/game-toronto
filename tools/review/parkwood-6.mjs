// Spec 0081 (V14): stills and a benchmark of 6 Parkwood Ave through the review camera.
//   node tools/review/parkwood-6.mjs <base-url> <out-dir> [profile]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she is moved (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
const E=[4466,-3660]; // the front door of 6 Parkwood Ave
export const VIEWS=[
  {name:'01-entrance-player',at:[4468,-3660],eye:[5,2.4,4],look:[-2,5,-1]},
  {name:'02-street-across',at:[4480,-3662],eye:[8,2.5,0],look:[-12,8,0]},
  {name:'03-from-st-clair',at:[4449,-3636],eye:[20,3,18],look:[0,10,-20]},
  {name:'04-parkwood-north',at:[4480,-3690],eye:[6,3,18],look:[-8,4,-30]},
  {name:'05-aerial',at:E,eye:[0,120,120],look:[0,5,0]},
];
const [base='http://127.0.0.1:5191',out='out',profile='desktop-balanced']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const stats=[];
for(const v of VIEWS){
  const s=await openWaterfront(browser,base,profile,v.at);
  try{
    await s.page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),v.at).catch(()=>{});
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await settle(s.page);await s.page.waitForTimeout(3000);
    await s.page.screenshot({path:join(out,v.name+'.png')});
    const info=await s.page.evaluate(()=>({...JSON.parse(document.querySelector('canvas').dataset.resources||'{}'),landmarks:window.inspectLandmarks?.().filter(l=>l.id==='parkwood-6')}));
    stats.push({view:v.name,calls:info.calls,triangles:info.triangles,landmark:info.landmarks,errors:s.errors.slice(0,3)});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
  finally{await s.context.close();}
}
await writeFile(join(out,'stats.json'),JSON.stringify(stats,null,1));
await browser.close();
