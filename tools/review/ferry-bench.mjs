// Spec 0074 (V8): same mainland views on any build, to compare V8 against V7 (the island adds nothing there).
//   node tools/review/ferry-bench.mjs <base-url> <out.json> [profile] [island]
// "island" adds the V8-only views and the repeated round trips (not available on V7).
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {openWaterfront,settle} from './waterfront-views.mjs';

const [base='http://127.0.0.1:5191',out='bench.json',profile='desktop-balanced',island]=process.argv.slice(2);
const MAINLAND=[['love-park',[6858,1312]],['harbour-square',[7040,1446]],['ferry-terminal',[7194.5,1330]],['queens-quay',[6600,1560]]];
const ISLAND=[['island-dock',[6977,3322]],['island-avenue',[6886,3340]]];
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const sample=(page,ms)=>page.evaluate(ms=>new Promise(res=>{const t=[];let last=performance.now();const end=last+ms;
  const step=n=>{t.push(n-last);last=n;n<end?requestAnimationFrame(step):res(t);};requestAnimationFrame(step);}),ms).then(t=>{
    t.sort((a,b)=>a-b);const q=p=>t[Math.min(t.length-1,Math.floor(t.length*p))],mean=t.reduce((a,b)=>a+b,0)/t.length;
    return {frames:t.length,fps:+(1000/mean).toFixed(1),p50:+q(.5).toFixed(1),p95:+q(.95).toFixed(1),p99:+q(.99).toFixed(1),max:+t.at(-1).toFixed(1)};});
const info=page=>page.evaluate(()=>{const d=JSON.parse(document.querySelector('canvas').dataset.resources||'{}');
  return {calls:d.calls,triangles:d.triangles,geometries:d.geometries,textures:d.textures,heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null};});
const results={base,profile,views:{}};
for(const [name,at] of [...MAINLAND,...(island?ISLAND:[])]){
  const s=await openWaterfront(browser,base,profile,at);
  try{await settle(s.page);results.views[name]={readyMs:s.readyMs,...await sample(s.page,5000),...await info(s.page),errors:s.errors.length};console.log(name,JSON.stringify(results.views[name]));}
  catch(e){results.views[name]={failed:e.message.split('\n')[0]};console.log(name,'FAILED',e.message.split('\n')[0]);}
  finally{await s.context.close();}
}
if(island){
  const s=await openWaterfront(browser,base,profile,[7194.5,1330]);
  const {page}=s,state=()=>page.evaluate(()=>window.ferryReview());
  const until=async(p,ms=150000)=>{const t=Date.now();while(Date.now()-t<ms){if(p(await state()))return true;await page.waitForTimeout(250);}return false;};
  const trips=[],t00=Date.now();
  try{
    await settle(page);
    for(let k=0;k<3;k++){
      for(const [id,from,to,dock] of [['jack-layton-ferry-terminal','centre-island','island',1],['centre-island-ferry-dock','toronto','mainland',0]]){
        if(id==='centre-island-ferry-dock'){await page.evaluate(()=>window.stageCameraReview(window.ferryReview().terminals[1].anchor,0));await page.waitForTimeout(1500);}
        await page.evaluate(i=>window.ferryOpen(i),id);await page.waitForTimeout(300);
        const t0=Date.now();await page.click(`[data-ferry-go="${from}"]`);
        await until(r=>r.state?.state==='travelling');await page.waitForTimeout(800);await page.click('#ferry-skip');
        await until(r=>r.state?.state==='idle'&&r.docked===to);const total=Date.now()-t0;
        await page.waitForTimeout(2500);
        trips.push({round:k+1,leg:from,totalMsWithSkip:total,...await info(page),errors:s.errors.length});
        console.log('trip',JSON.stringify(trips.at(-1)));
      }
    }
    results.roundTrips=trips;results.errors=s.errors;
  }catch(e){results.roundTripsFailed=e.message.split('\n')[0];console.log('FAILED',e.message.split('\n')[0]);}
  finally{await s.context.close();}
}
await writeFile(out,JSON.stringify(results,null,1));
await browser.close();
