// Spec 0134: stills of the bridge buildings over streets (Mount Pleasant Rd, Elizabeth St) through the review camera, one page for all the views.
//   node tools/review/bridge-buildings.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-mount-pleasant-south',at:[6815,-2531],eye:[0,2.4,24],look:[0,4,-30]},
  {name:'02-mount-pleasant-side',at:[6818,-2490],eye:[0,2.4,-20],look:[0,5,30]},
  {name:'04-mp-south-top',at:[6883,-2261],eye:[0,22,6],look:[0,0,0]},
  {name:'05-mp-north-top',at:[6864,-2363],eye:[0,22,6],look:[0,0,0]},
  {name:'06-spadina-patch',at:[5719,1100],eye:[0,20,5],look:[0,0,0]},
  {name:'07-dundas-edge',at:[1626,136],eye:[0,20,5],look:[0,0,0]},
  {name:'08-sherbourne-walk',at:[7096,-2259],eye:[0,20,5],look:[0,0,0]},
  {name:'09-mp-z2405',at:[6860,-2385],eye:[0,14,-1],look:[0,0,-2]},
  {name:'10-bathurst-north',at:[5128,1311],eye:[0,20,5],look:[0,0,0]},
  {name:'11-bloor-mp-junction',at:[6885,-2230],eye:[0,40,55],look:[0,0,60]},
  {name:'03-elizabeth-street',at:[6358,-575],eye:[0,2.4,24],look:[0,5,-30]},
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
