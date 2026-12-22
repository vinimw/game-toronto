// Spec 0114: stills of Riverdale Park and its sunset through the review camera, one page for all the views.
//   node tools/review/riverdale.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-lookout',at:[8917.5,-2061],eye:[2.6,2.5,-2.8],look:[-40,0,43]},
  {name:'02-lookout-zoom',at:[8917.5,-2061],eye:[0,2.2,0],look:[-64.3,4.5,76.6]},
  {name:'03-bench',at:[8912,-2070],eye:[10,2.6,-6],look:[-60,-1,48]},
  {name:'04-track',at:[8800,-1880],eye:[36,9,-60],look:[-60,2,40]},
  {name:'05-footbridge',at:[8740,-1722],eye:[14,3,-1],look:[-60,1,-6]},
  {name:'06-valley-from-bridge',at:[8655,-1703],eye:[0,2.4,0],look:[-30,-2,-60]},
  {name:'07-park-west-back',at:[8560,-1680],eye:[0,2.4,0],look:[60,6,-40]},
  {name:'08-broadview-station',at:[8560,-2713],eye:[-16,3,6],look:[14,3,-4]},
  {name:'09-danforth',at:[8720,-2790],eye:[0,2.4,0],look:[60,4,-16]},
  {name:'10-rooster',at:[9018,-1880],eye:[-8,2.4,6],look:[18,2,8]},
  {name:'11-aerial',at:[8800,-1950],eye:[330,190,-300],look:[-120,0,110]},
  {name:'12-viaduct',at:[8420,-2622],eye:[14,2.6,2],look:[-60,2,12]},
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
