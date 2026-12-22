// Spec 0109: stills of North York Centre (Yonge St and Sheppard Ave) through the review camera, one page for all the views.
//   node tools/review/yonge-sheppard.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-owner-street-view',at:[4328,-12262],eye:[0,2.4,0],look:[-16,4,-30]},
  {name:'02-station-entrance',at:[4362,-12232],eye:[-16,2.4,6],look:[10,6,-14]},
  {name:'03-yonge-north-of-spring-garden',at:[4300,-12420],eye:[0,2.4,20],look:[8,6,-60]},
  {name:'04-emerald-park',at:[4372,-12010],eye:[14,2.6,34],look:[-14,6,-20]},
  {name:'05-mel-lastman-square',at:[4200,-12860],eye:[0,2.6,0],look:[-40,3,16]},
  {name:'06-empress-walk',at:[4215,-12935],eye:[-6,2.6,30],look:[26,7,-10]},
  {name:'07-aerial',at:[4330,-12250],eye:[260,210,420],look:[0,20,-60]},
  {name:'08-yonge-5300-block',at:[4120,-13450],eye:[0,2.4,24],look:[-10,5,-40]},
  {name:'09-sheppard-west',at:[4140,-12080],eye:[20,2.4,4],look:[-60,4,20]},
];
const [base='http://127.0.0.1:5293',out='out',profile='desktop-balanced',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const views=only?VIEWS.filter(v=>only.split(',').some(n=>v.name.startsWith(n))):VIEWS,stats=[];
const s=await openWaterfront(browser,base,profile,views[0].at);
for(const v of views){
  try{
    await s.page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),v.at).catch(()=>{});
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await settle(s.page);await s.page.screenshot({path:join(out,v.name+'.png')});
    const info=await s.page.evaluate(()=>JSON.parse(document.querySelector('canvas').dataset.resources||'{}'));
    stats.push({view:v.name,calls:info.calls,triangles:info.triangles,textures:info.textures,geometries:info.geometries,errors:s.errors.slice(0,3)});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
}
await writeFile(join(out,'stats.json'),JSON.stringify(stats,null,1));
await browser.close();
