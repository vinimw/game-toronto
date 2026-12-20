// Spec 0086: stills of streetcar tracks through the review camera.
//   node tools/review/streetcar-tracks.mjs <base-url> <out-dir> [views.json]
// A view is {name, at:[x,z], eye:[dx,h,dz], look:[dx,h,dz]}; `at` is where she is moved (sectors stream around her),
// eye/look are offsets from it. Set CHROMIUM_PATH to use a specific browser binary.
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

const [base='http://127.0.0.1:5199',out='out',file]=process.argv.slice(2);
const views=JSON.parse(await readFile(file??new URL('./streetcar-views.json',import.meta.url),'utf8'));
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  for(const v of views){
    const s=await openWaterfront(browser,base,'desktop-balanced',v.at);
    try{
      await s.page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),v.at).catch(()=>{});
      await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
        window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
      await settle(s.page);await s.page.waitForTimeout(2500);
      await s.page.screenshot({path:join(out,v.name+'.png')});console.log(v.name,'ok',s.errors.slice(0,2).join('|'));
    }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
    finally{await s.context.close();}
  }
}finally{await browser.close();}
