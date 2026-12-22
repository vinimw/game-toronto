// Spec 0104: stills of The Bishop Strachan School and its forecourt through the review camera (one page, moved from view to view).
//   node tools/review/bishop-strachan.mjs <base-url> <out-dir> [profile] [view,view]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she is moved (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'request',at:[4476,-4131],eye:[-3,3.2,5],look:[26,5,-45]},
  {name:'forecourt',at:[4513.6,-4171.6],eye:[2.5,2.6,9],look:[-1.5,6,-10]},
  {name:'gate',at:[4495,-4142.2],eye:[-3,2.6,6],look:[12,5,-34]},
  {name:'aerial',at:[4500,-4165],eye:[-60,55,75],look:[10,4,-45]},
  {name:'east-door',at:[4566,-4232],eye:[12,3.5,2],look:[-20,6,-12]},
  {name:'field',at:[4465,-4395],eye:[10,14,-30],look:[-5,3,50]},
];
const [base='http://127.0.0.1:5199',out='out',profile='desktop-balanced',only='']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const views=VIEWS.filter(v=>!only||only.split(',').includes(v.name)),s=await openWaterfront(browser,base,profile,views[0].at);
for(const v of views){
  await s.page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),v.at).catch(()=>{});
  await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
    window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
  await settle(s.page);await s.page.waitForTimeout(2500);
  await s.page.screenshot({path:join(out,v.name+'.png')});
  const info=await s.page.evaluate(()=>({...JSON.parse(document.querySelector('canvas').dataset.resources||'{}'),school:window.inspectLandmarks?.().find(l=>l.id==='bishop-strachan')}));
  console.log(JSON.stringify({view:v.name,calls:info.calls,triangles:info.triangles,school:info.school,errors:s.errors.slice(0,3)}));
}
await browser.close();
