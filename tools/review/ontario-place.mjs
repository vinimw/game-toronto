// Stills of the western waterfront (Exhibition Place shore, Ontario Place, Sunnyside) through the review camera.
//   node tools/review/ontario-place.mjs <base-url> <out-dir> [view-name,...]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront} from './waterfront-views.mjs';

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-ontario-drive',at:[3669,2340],eye:[0,3,-10],look:[0,2,60]},
  {name:'02-ontario-drive-aerial',at:[3669,2420],eye:[0,140,-170],look:[0,0,40]},
  {name:'03-ontario-place-aerial',at:[3900,2640],eye:[-120,150,-170],look:[0,0,30]},
  {name:'04-west-shore-aerial',at:[3100,2480],eye:[0,160,-200],look:[0,0,30]},
  {name:'05-sunnyside-shore',at:[1500,1790],eye:[0,60,-110],look:[0,0,60]},
  {name:'06-humber-bay-shore',at:[-300,2142],eye:[-120,60,-80],look:[0,0,40]},
  {name:'07-marilyn-bell-park',at:[2800,2470],eye:[0,40,-90],look:[0,0,50]},
  {name:'08-ontario-place-cinesphere',at:[3880,2600],eye:[-30,25,-90],look:[10,5,60]},
];
const [base='http://127.0.0.1:5611',out='out',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--headless=new']});
const views=only?VIEWS.filter(v=>only.split(',').some(n=>v.name.startsWith(n))):VIEWS;
const s=await openWaterfront(browser,base,'desktop-balanced',views[0].at);
for(const v of views){
  try{
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await s.page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:290000});
    await s.page.waitForTimeout(2500);
    await s.page.screenshot({path:join(out,v.name+'.png')});
    console.log(v.name,'ok',s.errors.slice(0,2).join('|'));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
}
await browser.close();
