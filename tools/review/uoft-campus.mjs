// spec 0147: stills of the University of Toronto campus through the review camera (one page, moved from view to view).
//   node tools/review/uoft-campus.mjs <base-url> <out-dir> [profile] [view,view]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront} from './waterfront-views.mjs';
// Software GL streams slowly: wait for the sectors, but never longer than `ms`.
const settle=async(page,ms=90000)=>{await page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:ms}).catch(()=>console.log('pending at timeout'));await page.waitForTimeout(2500);};

// at: where she is moved (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'request',at:[5741,-1360],eye:[4,3,-6],look:[-40,4,60]},
  {name:'aerial',at:[5620,-1160],eye:[60,170,330],look:[-20,0,-80]},
  {name:'college',at:[5622,-1070],eye:[4,3,14],look:[-26,14,-68]},
  {name:'college-quad',at:[5588,-1168],eye:[10,3,12],look:[-20,7,-20]},
  {name:'circle',at:[5665,-1075],eye:[10,8,26],look:[-60,8,-60]},
  {name:'convocation',at:[5630,-1010],eye:[12,3,-12],look:[-24,9,66]},
  {name:'tower',at:[5612,-1222],eye:[-2,2.4,12],look:[9,17,-26]},
  {name:'hart-house',at:[5672,-1236],eye:[16,3,16],look:[-10,7,-22]},
  {name:'hart-quad',at:[5672,-1284],eye:[18,2.6,8],look:[-24,8,-8]},
  {name:'back-campus',at:[5530,-1290],eye:[-20,14,-52],look:[20,2,20]},
  {name:'back-campus-eye',at:[5510,-1272],eye:[-12,2.6,-8],look:[70,9,28]},
  {name:'trinity',at:[5580,-1398],eye:[-14,3,18],look:[10,11,-24]},
  {name:'trinity-quad',at:[5575,-1458],eye:[-8,2.8,10],look:[14,9,-24]},
  {name:'varsity',at:[5450,-1650],eye:[-30,16,60],look:[20,2,-30]},
  {name:'varsity-stand',at:[5440,-1640],eye:[-14,2.6,8],look:[50,5,-10]},
  {name:'knox',at:[5560,-1030],eye:[6,3,-8],look:[-32,9,14]},
  {name:'robarts',at:[5350,-1385],eye:[12,4,-20],look:[-50,28,40]},
  {name:'walk',at:[5640,-1500],eye:[3,2.6,12],look:[-6,3,-30]},
  {name:'medsci',at:[5683,-917],eye:[-4,2.4,6],look:[30,5,-10]},
  {name:'medsci-aerial',at:[5720,-930],eye:[-60,90,90],look:[0,0,-20]},
  {name:'gerstein',at:[5700,-1050],eye:[-16,3,14],look:[24,10,-10]},
];
if(process.argv[1]?.endsWith('uoft-campus.mjs')){
  const [base='http://127.0.0.1:5199',out='out',profile='desktop-balanced',only='']=process.argv.slice(2);
  await mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const views=VIEWS.filter(v=>!only||only.split(',').includes(v.name)),s=await openWaterfront(browser,base,profile,views[0].at);
  console.log('ready',s.readyMs);
  for(const v of views){
    await s.page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),v.at).catch(()=>{});
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await settle(s.page);
    await s.page.screenshot({path:join(out,v.name+'.png')});
    const info=await s.page.evaluate(()=>({...JSON.parse(document.querySelector('canvas').dataset.resources||'{}'),near:window.inspectLandmarks?.().filter(l=>l.near&&l.id.startsWith('uoft')).map(l=>l.id)}));
    console.log(JSON.stringify({view:v.name,calls:info.calls,triangles:info.triangles,near:info.near,errors:s.errors.slice(0,3)}));
  }
  await browser.close();
}
