// Still views of 117 Broadway Ave, Line 5 Condos (docs/specs/0079), through the review camera.
//   node tools/review/broadway-117-views.mjs <base-url> <out-dir> [name,name] [profile]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,shoot} from './waterfront-views.mjs';

// BENCH=1: after each view, 5 s of frame times (p50/p95) and the renderer's counters, as in ferry-bench.mjs.
const sample=(page,ms)=>page.evaluate(ms=>new Promise(res=>{const t=[];let last=performance.now();const end=last+ms;
  const step=n=>{t.push(n-last);last=n;n<end?requestAnimationFrame(step):res(t);};requestAnimationFrame(step);}),ms).then(t=>{
    t.sort((a,b)=>a-b);const q=p=>t[Math.min(t.length-1,Math.floor(t.length*p))],mean=t.reduce((a,b)=>a+b,0)/t.length;
    return {frames:t.length,fps:+(1000/mean).toFixed(1),p50:+q(.5).toFixed(1),p95:+q(.95).toFixed(1)};});

// at: where she is moved; eye/look: offsets [x, height, z] from `at` (x east, z south).
export const BROADWAY_117_VIEWS=[
  {name:'01-aerial-from-northeast',at:[5840,-6480],eye:[170,120,-150],look:[0,45,10]},
  {name:'02-across-broadway',at:[5828,-6521],eye:[-6,1.7,-3],look:[8,30,25]},
  {name:'03-lobby',at:[5824,-6499],eye:[-5,2.2,-7],look:[2,3.5,6]},
  {name:'04-townhouses',at:[5846,-6505],eye:[-9,2,-3],look:[4,2.5,5]},
  {name:'05-from-the-parker',at:[5745,-6492],eye:[-4,1.8,0],look:[90,25,-20]},
  {name:'06-side-yard',at:[5806,-6470],eye:[-12,5,-14],look:[18,10,12]},
  {name:'07-tower-crown',at:[5830,-6480],eye:[-90,95,-60],look:[10,90,10]},
];

const [base,out,names,profile='desktop-balanced']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
try{
  for(const view of BROADWAY_117_VIEWS.filter(v=>!names||names==='all'||names.split(',').some(n=>v.name.startsWith(n)))){
    const s=await openWaterfront(browser,base,profile,view.at);
    try{
      const info=await shoot(s.page,view,join(out,view.name+'.png'));
      const bench=process.env.BENCH?await sample(s.page,5000):null;
      const heap=await s.page.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null);
      console.log(view.name,'ready',s.readyMs,'calls',info.calls,'tris',info.triangles,bench?`fps ${bench.fps} p50 ${bench.p50} p95 ${bench.p95} heap ${heap}MB`:'',s.errors.slice(0,3).join('|'),s.failed.slice(0,3).join('|'));
    }catch(e){console.log(view.name,'FAILED',e.message.split('\n')[0],s.errors.slice(0,3).join('|'));}
    finally{await s.context.close();}
  }
}finally{await browser.close();}
