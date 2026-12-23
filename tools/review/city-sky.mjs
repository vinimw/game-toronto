// Spec 0122: stills of the city's sky through the review camera, one page for all the views.
//   CHROMIUM=/opt/pw-browsers/chromium node tools/review/city-sky.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,shoot} from './waterfront-views.mjs';

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-bloor-east',at:[0,0],eye:[-6,2.6,2],look:[40,8,2]},
  {name:'02-bloor-sun',at:[0,0],eye:[6,2.6,4],look:[-30,12,-24]},
  {name:'03-harbour',at:[5480,3560],eye:[0,3,6],look:[-10,14,-60]},
  {name:'04-casa-loma',at:[4180,-3240],eye:[0,3,20],look:[0,12,-60]},
  {name:'05-over-the-city',at:[4180,-3240],eye:[0,140,0],look:[60,125,260]},
  {name:'06-before-the-viaduct',at:[7560,-2290],eye:[-6,2.6,0],look:[60,9,-4]},
  {name:'07-on-the-viaduct',at:[7860,-2290],eye:[-6,2.6,0],look:[60,9,-4]},
  {name:'08-riverdale',at:[8917.5,-2061],eye:[2.6,2.5,-2.8],look:[-40,0,43]},
];
const [base='http://127.0.0.1:5293',out='out',profile='desktop-balanced',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const views=only?VIEWS.filter(v=>only.split(',').some(n=>v.name.startsWith(n))):VIEWS;
const s=await openWaterfront(browser,base,profile,views[0].at);
for(const v of views){
  try{const info=await shoot(s.page,v,join(out,v.name+'.png'));console.log(v.name,'calls',info.calls,'triangles',info.triangles,'textures',info.textures,s.errors.slice(0,3).join('|'));}
  catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
}
await browser.close();
