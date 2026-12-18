// Still views of the V6 waterfront (docs/specs/0068) through the review camera.
//   node tools/review/waterfront-views.mjs <base-url> <out-dir> [name,name] [profile]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {corridorProfiles} from './station-corridor.mjs';

// at: where she is moved (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const WATERFRONT_VIEWS=[
  {name:'01-aerial-overview',at:[6350,1560],eye:[0,900,750],look:[0,0,0]},
  {name:'02-cn-tower-to-lower-simcoe',at:[6640,1420],eye:[25,150,-190],look:[-20,0,60]},
  {name:'03-queens-quay-tracks',at:[6420,1478],eye:[55,14,-20],look:[-30,0,-2]},
  {name:'04-harbourfront-centre',at:[6600,1560],eye:[10,26,110],look:[10,5,-40]},
  {name:'05-simcoe-wavedeck',at:[6475,1490],eye:[-48,9,26],look:[0,0,0]},
  {name:'06-rees-wavedeck',at:[6258,1545],eye:[-32,8,22],look:[0,0,0]},
  {name:'07-hto-street',at:[6225,1650],eye:[38,4,-6],look:[-10,1,10]},
  {name:'08-hto-aerial',at:[6195,1655],eye:[25,60,70],look:[0,0,0]},
  {name:'09-music-garden',at:[5690,1720],eye:[75,35,55],look:[-20,0,0]},
  {name:'10-music-garden-path',at:[5720,1720],eye:[12,3.2,6],look:[-25,1,-2]},
  {name:'11-back-to-cn-tower',at:[6200,1660],eye:[-60,12,45],look:[550,150,-330]},
  {name:'12-lake-from-south',at:[6450,1500],eye:[0,35,420],look:[0,20,-200]},
  {name:'13-spadina-wavedeck',at:[5910,1650],eye:[-42,10,22],look:[0,0,0]},
  {name:'14-shore-edge',at:[6370,1545],eye:[-20,30,80],look:[10,0,-20]},
  // Spec 0073 (V7): Love Park, Harbour Square and the Jack Layton Ferry Terminal.
  {name:'15-v6-to-v7-transition',at:[6730,1420],eye:[-45,9,28],look:[40,2,-20]},
  {name:'16-love-park-aerial',at:[6865,1294],eye:[0,75,1],look:[0,0,0]},
  {name:'17-love-park-player',at:[6858,1312],eye:[-4,2,9],look:[8,.5,-24]},
  {name:'18-harbour-square-promenade',at:[7040,1446],eye:[-7,3,-13],look:[5,.8,10]},
  {name:'19-ferry-terminal-entrance',at:[7196,1336],eye:[-12,3,-10],look:[14,2.5,10]},
  {name:'20-ferry-docks-and-lake',at:[7250,1335],eye:[-14,5,-8],look:[20,0,14]},
  {name:'21-v6-v7-connection-aerial',at:[6900,1400],eye:[-260,140,140],look:[60,0,-60]},
];

export async function openWaterfront(browser,base,profile,at){
  const p=corridorProfiles[profile];
  const context=await browser.newContext({viewport:p.viewport,isMobile:p.mobile,hasTouch:p.mobile,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url());});
  await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
  await page.route('**/favicon.ico',r=>r.fulfill({status:204,body:''}));
  if(p.cpu){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:p.cpu});}
  const t0=Date.now();
  await page.goto(new URL(`/?review=1&character=woman&city=${at[0]},${at[1]},0`,base).href);
  await page.waitForSelector('#game canvas[data-review-pose]',{timeout:180000});
  await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
  await page.evaluate(q=>window.setReviewQuality(q),p.quality);
  return {context,page,errors,failed,readyMs:Date.now()-t0};
}

export async function settle(page){
  await page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:120000});
  await page.waitForTimeout(2500);
}

export async function shoot(page,view,file){
  await page.evaluate(([x,z])=>window.stageCameraReview([x,z],0),view.at).catch(()=>{});
  await page.evaluate(view=>{
    const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
    window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);
  },view);
  await settle(page);
  await page.screenshot({path:file});
  return page.evaluate(()=>window.inspectWorldStreaming().renderer);
}

if(process.argv[1]?.endsWith('waterfront-views.mjs')){
  const [base,out,names,profile='desktop-balanced']=process.argv.slice(2);
  await mkdir(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
  try{
    for(const view of WATERFRONT_VIEWS.filter(v=>!names||names==='all'||names.split(',').some(n=>v.name.startsWith(n)))){
      // A fresh page per view: canWalk may refuse a staged move from far away.
      const s=await openWaterfront(browser,base,profile,view.walkAt??view.at);
      try{
        const info=await shoot(page(s),view,join(out,view.name+'.png'));
        console.log(view.name,'ready',s.readyMs,'calls',info.calls,'tris',info.triangles,s.errors.slice(0,3).join('|'),s.failed.slice(0,3).join('|'));
      }catch(e){console.log(view.name,'FAILED',e.message.split('\n')[0],s.errors.slice(0,3).join('|'));}
      finally{await s.context.close();}
    }
  }finally{await browser.close();}
  function page(s){return s.page;}
}
