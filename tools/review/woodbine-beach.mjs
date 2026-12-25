// Spec 0131: stills of Woodbine Beach through the review camera, one page for all the views.
//   CHROMIUM=/opt/pw-browsers/chromium node tools/review/woodbine-beach.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {corridorProfiles} from './station-corridor.mjs';

// at: where she stands; eye/look: offsets [x, height, z] from `at` (local metres, x east and z south from 43.6620 N, 79.3085 W).
export const VIEWS=[
  {name:'01-arrival',at:[232,33],eye:[0,0,0]},
  {name:'02-boardwalk-lake',at:[51.8,-113.8],eye:[-9,2.4,-6],look:[30,2,18]},
  {name:'02b-bathing-station',at:[45,-50],eye:[-6,1.8,10],look:[0,2,-35]},
  {name:'02c-leuty',at:[1060,-480],eye:[-14,2,10],look:[30,4,-20]},
  {name:'02d-bus-stop',at:[-52,-139],eye:[8,2.2,10],look:[-6,1.5,-6]},
  {name:'02e-west-water',at:[-122,118],eye:[0,260,60],look:[0,0,0]},
  {name:'02f-south-top',at:[100,250],eye:[0,520,30],look:[0,0,0]},
  {name:'03a-waterline',at:[250,30],eye:[-3,1.1,-1],look:[30,0.2,8]},
  {name:'03-the-bowl',at:[-20,0],eye:[-14,3.2,-4],look:[60,.5,40]},
  {name:'03b-courts-above',at:[-20,0],eye:[0,40,30],look:[0,0,0]},
  {name:'04-from-above',at:[51.8,-113.8],eye:[-130,120,-60],look:[60,0,60]},
  {name:'05-boardwalk-north-east',at:[300,-290],eye:[-8,2.6,6],look:[30,2,-18]},
  {name:'05b-kew-beach',at:[900,-520],eye:[-10,2.6,6],look:[30,2,-18]},
  {name:'06-woodbine-park',at:[-300,-120],eye:[-8,2.6,6],look:[30,2,-18]},
];
const [base='http://127.0.0.1:5293',out='out',profile='desktop-balanced',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const p=corridorProfiles[profile];
const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const context=await browser.newContext({viewport:p.viewport,isMobile:p.mobile,hasTouch:p.mobile,reducedMotion:'reduce'});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
await page.route('**/favicon.ico',r=>r.fulfill({status:204,body:''}));
await page.goto(new URL('/?review=1&character=woman&spawn=woodbine-beach',base).href);
await page.waitForSelector('#game canvas[data-review-pose]',{timeout:180000});
await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='woodbine-beach'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
await page.evaluate(q=>window.setReviewQuality(q),p.quality);
const views=only?VIEWS.filter(v=>only.split(',').some(n=>v.name.startsWith(n))):VIEWS;
for(const v of views){
  try{
    await page.evaluate(([x,z])=>window.stageCameraReview([x,z],-2.1),v.at);
    await page.evaluate(view=>{const [x,z]=view.at;window.setReviewCamera(view.look?[x+view.eye[0],view.eye[1],z+view.eye[2]]:null,view.look?[x+view.look[0],view.look[1],z+view.look[2]]:null);},v);
    await page.waitForTimeout(2500);
    await page.screenshot({path:join(out,v.name+'.png')});
    const info=await page.evaluate(()=>window.inspectWorldStreaming?.().renderer);
    console.log(v.name,info?`calls ${info.calls} triangles ${info.triangles}`:'',errors.slice(0,3).join('|'));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
}
await browser.close();
