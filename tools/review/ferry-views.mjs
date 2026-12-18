// Spec 0074 (V8): the ferry loop, shot end to end through the review hooks, with frame samples.
//   node tools/review/ferry-views.mjs <base-url> <out-dir> [profile]
// Writes 8 screenshots and metrics.json. Measured values come from the page, not from this script's guess.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront} from './waterfront-views.mjs';

const [base='http://127.0.0.1:5191',out='ferry-review',profile='desktop-balanced']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const s=await openWaterfront(browser,base,profile,[7194.5,1330]);
const {page}=s;
const sleep=ms=>page.waitForTimeout(ms);
const state=()=>page.evaluate(()=>window.ferryReview());
const until=async(pred,ms=120000)=>{const t=Date.now();while(Date.now()-t<ms){if(pred(await state()))return true;await sleep(250);}return false;};
const shot=async(name)=>{await sleep(900);await page.screenshot({path:join(out,name+'.png')});console.log('shot',name);};
const camera=(eye,look)=>page.evaluate(([e,l])=>window.setReviewCamera(e,l),[eye,look]);
const clearCamera=()=>page.evaluate(()=>window.setReviewCamera(null,null));
const metrics={profile,trips:[],samples:{}};
// Frame sampler: frame times over a window, read in the page.
const sampleFrames=ms=>page.evaluate(ms=>new Promise(res=>{const t=[];let last=performance.now();const end=last+ms;
  const step=n=>{t.push(n-last);last=n;n<end?requestAnimationFrame(step):res(t);};requestAnimationFrame(step);}),ms).then(t=>{
    t.sort((a,b)=>a-b);const q=p=>t[Math.min(t.length-1,Math.floor(t.length*p))];
    return {frames:t.length,fps:+(1000/(t.reduce((a,b)=>a+b,0)/t.length)).toFixed(1),p50:+q(.5).toFixed(1),p95:+q(.95).toFixed(1),p99:+q(.99).toFixed(1),max:+t.at(-1).toFixed(1)};});
const renderer=()=>page.evaluate(()=>{const d=JSON.parse(document.querySelector('canvas').dataset.resources||'{}');return {calls:d.calls,triangles:d.triangles,geometries:d.geometries,textures:d.textures};});
const heap=()=>page.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null);

try{
  await sleep(4000);
  await page.evaluate(()=>window.setReviewCamera(null,null));
  // 1 interaction at the terminal (aura + the E button), camera at the default follow position.
  await page.evaluate(()=>{const g=window.groundingReviewHeight(7194.5,1330);window.setReviewCamera([7189,g+2.3,1339],[7195.5,g+1.1,1328]);});
  await shot('01-ferry-interaction-terminal');
  await clearCamera();
  metrics.samples.terminal=await sampleFrames(4000);metrics.samples.terminalRenderer=await renderer();
  // 2 destination selection
  await page.evaluate(()=>window.ferryOpen('jack-layton-ferry-terminal'));await sleep(400);await shot('02-destination-selection');
  const t0=Date.now();
  await page.click('[data-ferry-go="centre-island"]');
  await until(r=>r.state?.state==='travelling');metrics.boardMs=Date.now()-t0;
  // 3 departure: from the quay side, the boat leaving the berth
  await until(r=>r.state.progress>.06);
  let r=await state();
  {const y=r.boat.yaw,rx=Math.cos(y),rz=-Math.sin(y),fx=-Math.sin(y),fz=-Math.cos(y);await camera([r.boat.x-rx*34-fx*14,r.boat.y+9,r.boat.z-rz*34-fz*14],[r.boat.x,r.boat.y+3,r.boat.z]);}await shot('03-ferry-departure');
  // 4 skyline: from the deck looking back at the city (CN Tower 6275,1085)
  await until(r=>r.state.progress>.42);r=await state();
  await camera([r.boat.x,r.boat.y+8,r.boat.z+6],[6275,r.boat.y+150,1085]);await shot('04-skyline-crossing');
  metrics.samples.crossing=await sampleFrames(4000);metrics.samples.crossingRenderer=await renderer();
  await clearCamera();
  await until(r=>r.state.state==='idle'&&r.docked==='island'&&r.near!==undefined,120000);await sleep(2500);
  metrics.crossMs=Date.now()-t0;
  await shot('05-centre-island-arrival');
  metrics.samples.arrival=await sampleFrames(4000);metrics.samples.arrivalRenderer=await renderer();
  // 6 island pedestrian paths: stage on Avenue of the Islands, looking along it
  await page.evaluate(()=>window.stageCameraReview([6886,3340],0));await sleep(3000);
  await camera([6872,3343+0,3352],[6905,1.7+75,3331]);
  await page.evaluate(()=>{const g=window.groundingReviewHeight(6886,3340);window.setReviewCamera([6868,g+2.4,3350],[6910,g+1,3330]);});
  await shot('06-island-pedestrian-paths');
  // 7 waterfront and skyline from the viewing platform
  await page.evaluate(()=>window.stageCameraReview([7001.6,3351.2],0)).catch(()=>{});await sleep(3000);
  await page.evaluate(()=>{const g=window.groundingReviewHeight(7001.6,3351.2);window.setReviewCamera([7006,g+2.2,3358],[6275,g+120,1085]);});
  await shot('07-island-waterfront-skyline-viewpoint');
  metrics.samples.viewpoint=await sampleFrames(4000);metrics.samples.viewpointRenderer=await renderer();
  await clearCamera();
  // 8 return trip: move to the dock, sail back, shot mid-crossing looking at the island
  await page.evaluate(()=>window.stageCameraReview(window.ferryReview().terminals[1].anchor,0));await sleep(1500);
  await page.evaluate(()=>window.ferryOpen('centre-island-ferry-dock'));await sleep(400);
  await page.click('[data-ferry-go="toronto"]');
  await until(r=>r.state?.state==='travelling');await until(r=>r.state.progress>.5);r=await state();
  {const y=r.boat.yaw,fx=-Math.sin(y),fz=-Math.cos(y);await camera([r.boat.x-fx*17,r.boat.y+8,r.boat.z-fz*17],[r.boat.x+fx*30,r.boat.y+2,r.boat.z+fz*30]);}await shot('08-return-journey');
  await clearCamera();
  await until(r=>r.state.state==='idle'&&r.docked==='mainland',120000);
  metrics.heapMB=await heap();metrics.errors=s.errors;metrics.failed=s.failed;
}catch(e){console.log('FAILED',e.message.split('\n')[0]);metrics.failure=e.message.split('\n')[0];metrics.errors=s.errors;}
finally{await writeFile(join(out,'metrics.json'),JSON.stringify(metrics,null,1));await s.context.close();await browser.close();}
console.log(JSON.stringify(metrics));
