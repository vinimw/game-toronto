// High Park non-regression for docs/specs/0015: the same staged park poses on two servers
// (e.g. origin/main and this branch), desktop High and Balanced.
//   node tools/review/station-park-baseline.mjs <label> http://localhost:5179
import {chromium} from 'playwright-core';
import {enterHighPark} from './camera-evaluation.mjs';
const [,,label,target]=process.argv;
const poses=[['portal-sul',[-19.64,-108.4],Math.PI],['entrada-norte',[-14.5,-86],0],['grenadier',[-250,500],0.6],['centro',[-60,400],-1.2]];
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
const out=[];
for(const quality of ['high','balanced']){
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const page=await context.newPage();
  await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
  await page.goto(target+'/?review=1&park=expanded');
  await page.waitForFunction(()=>document.querySelector('#app')?.dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
  await enterHighPark(page,context,false);
  await page.click('#btn-help');await page.waitForSelector('#visual-quality');
  await page.selectOption('#visual-quality',quality);await page.keyboard.press('Escape');await page.waitForTimeout(300);
  for(const [name,at,yaw] of poses){
    let ok=true;
    try{await page.evaluate(([at,yaw])=>window.stageCameraReview(at,yaw),[at,yaw]);}catch{ok=false;}
    if(!ok){out.push({label,quality,name,error:'pose'});continue;}
    await page.waitForTimeout(2500);
    const r=await page.evaluate(()=>new Promise(resolve=>{
      const t=[];let last=performance.now();const end=last+4000;
      const f=now=>{t.push(now-last);last=now;if(now<end)requestAnimationFrame(f);else{
        const s=window.inspectWorldStreaming();t.sort((a,b)=>a-b);
        resolve({fps:1000*t.length/t.reduce((a,b)=>a+b,0),p95:t[Math.ceil(t.length*.95)-1],p99:t[Math.ceil(t.length*.99)-1],
          calls:s.renderer.calls,triangles:s.renderer.triangles,geometries:s.renderer.geometries,textures:s.renderer.textures,
          heapMB:+(performance.memory.usedJSHeapSize/1048576).toFixed(1),active:s.sectors.filter(x=>x.state==='active').length,popIns:s.visiblePopInCount});}};
      requestAnimationFrame(f);}));
    out.push({label,quality,name,...r});
  }
  await context.close();
}
await browser.close();
console.log(JSON.stringify(out));
