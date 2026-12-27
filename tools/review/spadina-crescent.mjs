// Spec 0206: stills of the island in Spadina Crescent through the review camera, one page for all the views.
//   node tools/review/spadina-crescent.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
// tram: a streetcar is put on the track there.
export const VIEWS=[
  {name:'01-owner-view',at:[5113,-831],eye:[0,2.4,0],look:[40,6,0]},
  {name:'02-aerial',at:[5170,-810],eye:[-60,45,60],look:[0,0,-5]},
  {name:'03-front',at:[5150,-870],eye:[0,3,10],look:[10,6,-40]},
  {name:'04-north-lawn',at:[5190,-770],eye:[10,3,0],look:[-30,6,-25]},
];
const [base='http://127.0.0.1:5293',out='out',profile='desktop-balanced',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const views=only?VIEWS.filter(v=>only.split(',').some(n=>v.name.startsWith(n))):VIEWS,stats=[];
const s=await openWaterfront(browser,base,profile,views[0].at);
for(const v of views){
  try{
    await s.page.evaluate(([x,z])=>window.reviewGoto(x,z,0),v.at);
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await settle(s.page);if(v.tram){await s.page.evaluate(p=>window.spadinaReview(p),v.tram);await s.page.waitForTimeout(1200);}
    await s.page.screenshot({path:join(out,v.name+'.png')});
    const info=await s.page.evaluate(()=>JSON.parse(document.querySelector('canvas').dataset.resources||'{}'));
    stats.push({view:v.name,calls:info.calls,triangles:info.triangles,textures:info.textures,geometries:info.geometries,errors:s.errors.slice(0,3)});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
}
await writeFile(join(out,'stats.json'),JSON.stringify(stats,null,1));
await browser.close();
