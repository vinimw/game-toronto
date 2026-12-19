// Spec 0079 (V13): stills and a benchmark of Line 5 Condos (117 and 127 Broadway Ave) through the review camera.
//   node tools/review/line-5-condos.mjs <base-url> <out-dir> [profile]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she is moved (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
const E=[5838,-6500]; // the lobby of 117 Broadway Ave
export const VIEWS=[
  {name:'01-entrance-player',at:[5838,-6508],eye:[-3,2.4,-7],look:[0,6,10]},
  {name:'02-broadway-across',at:[5845,-6525],eye:[-6,3,-18],look:[-5,45,40]},
  {name:'03-both-towers-east',at:[5890,-6450],eye:[40,10,10],look:[-30,40,-5]},
  {name:'04-aerial',at:E,eye:[0,230,250],look:[0,25,0]},
  {name:'05-from-the-parker',at:[5740,-6470],eye:[0,6,15],look:[100,45,-20]},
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
    const info=await s.page.evaluate(()=>({...JSON.parse(document.querySelector('canvas').dataset.resources||'{}'),landmarks:window.inspectLandmarks?.().filter(l=>l.id==='line-5-condos')}));
    stats.push({view:v.name,calls:info.calls,triangles:info.triangles,landmark:info.landmarks,errors:s.errors.slice(0,3)});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
  finally{await s.context.close();}
}
await writeFile(join(out,'stats.json'),JSON.stringify(stats,null,1));
await browser.close();
