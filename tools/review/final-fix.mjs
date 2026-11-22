import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {enterHighPark} from './camera-evaluation.mjs';
import {startViewportVideo} from './full-viewport-video.mjs';
import {frameStatistics} from './motion-benchmark.js';

// Exercise the real input pipeline, not a replacement movement calculation.
export async function evaluateFinalFix(browser,target,bundle){
 const cases=[],files=[];
 for(const mobile of [false,true])for(const multiplier of [1,15]){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:720};
  const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  let video;
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
   await page.goto(new URL('/?review=1&park=expanded&collision-debug',target).href);
   await page.waitForSelector('#game canvas[data-review-pose]');
   await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
   await page.waitForTimeout(400);
   const touch=await enterHighPark(page,context,mobile);
   await page.evaluate(()=>window.stageCameraReview([-442,473],0));
   await page.waitForTimeout(900);
   await page.locator('#speed-slider').evaluate((slider,value)=>{
     slider.value=String(value);slider.dispatchEvent(new Event('input',{bubbles:true}));
   },multiplier);
   const prefix='shore-'+(mobile?'mobile':'desktop')+'-'+multiplier+'x';
   if(multiplier===1){
     const image=prefix+'.png';await page.screenshot({path:join(bundle,image)});files.push(image);
     await page.evaluate(()=>window.showCollisionReview());
     const debug=prefix+'-collision.png';await page.screenshot({path:join(bundle,debug)});files.push(debug);
     await page.evaluate(()=>window.hideCollisionReview());
     video=await startViewportVideo(page,viewport,24,{touchControls:mobile});
   }
   const runs=[];
   for(const [stage,yaw,duration] of [['approach-water',0,1500],['leave-shore',Math.PI/2,multiplier===1?2500:1000],['walk-land',Math.PI,multiplier===1?2500:1000]]){
     // Change orientation through the existing review hook while stopped;
     // all displacement comes from keyboard or a real CDP touch pointer.
     await page.evaluate(yaw=>window.aimExplorationReview(yaw),yaw);
     await page.waitForTimeout(250);
     if(mobile)await touch.dispatch('touchStart',[touch.stick(0,-38)]);
     else await page.keyboard.down('w');
     const samples=await page.evaluate(({duration,stage})=>new Promise(resolve=>{
       const begin=performance.now(),samples=[];
       function frame(now){
         const pose=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose);
         const p=pose.position.local,s=window.inspectWorldStreaming();
         samples.push({ms:now-begin,position:p,allowed:window.inspectCollisionReview(p[0],p[2],false).probe.allowed,
           renderer:s.renderer,active:s.sectors.filter(v=>v.state==='active').length});
         if(now-begin>=duration)resolve(samples);else requestAnimationFrame(frame);
       }requestAnimationFrame(frame);
     }),{duration,stage});
     if(mobile)await touch.dispatch('touchEnd');else await page.keyboard.up('w');
     const first=samples[0].position,last=samples.at(-1).position;
     runs.push({stage,samples,displacement:Math.hypot(last[0]-first[0],last[2]-first[2])});
     await page.waitForTimeout(250);
   }
   const diagnostics=await page.evaluate(()=>({collision:window.inspectCollisionReview(-442,472.3),
     streaming:window.inspectWorldStreaming(),objects:window.inspectSceneObject(.5,.58)}));
   const rejections=diagnostics.collision.rejections.filter(r=>r.current&&r.osmId===174225267);
   const intervals=runs.flatMap(r=>r.samples.slice(1).map((s,i)=>s.ms-r.samples[i].ms));
   const sorted=[...intervals].sort((a,b)=>a-b);
   const file=video?prefix+'.webm':null,playback=video?await video.stop(join(bundle,file)):null;
   if(file)files.push(file);
   const passed=errors.length===0&&rejections.length>0&&runs.every(r=>r.samples.every(s=>s.allowed))&&
     runs[1].displacement>1&&runs[2].displacement>1;
   const inspection=[];
   if(multiplier===1&&!mobile){
     for(const [id,position,yaw] of [['zoo',[24.59,840.54],Math.PI],['playground',[613.05,1007.07],-.8],
       ['north',[-19,-108],Math.PI],['sports',[28.69,184.12],Math.PI],['context',[-49,337],Math.PI/2]]){
       await page.evaluate(({position,yaw})=>window.stageCameraReview(position,yaw),{position,yaw});
       await page.waitForTimeout(2200);
       const file='inspection-'+id+'-desktop.png';await page.screenshot({path:join(bundle,file)});files.push(file);
       inspection.push({id,position,yaw,file,objects:await page.evaluate(()=>window.inspectSceneObject(.75,.38))});
     }
   }
   cases.push({mobile,multiplier,status:passed?'passed':'failed',viewport,runs,rejections,inspection,
     probe:diagnostics.collision.probe,objects:diagnostics.objects,streaming:diagnostics.streaming,
     video:file,playback,errors,...frameStatistics(intervals),p99Ms:sorted[Math.ceil(sorted.length*.99)-1],maxMs:sorted.at(-1)});
  }catch(e){cases.push({mobile,multiplier,status:'failed',error:e.message});}
  finally{await video?.stop().catch(()=>{});await context.close();}
 }
 const result={status:cases.length===4&&cases.every(c=>c.status==='passed')?'passed':'failed',
   location:{x:-442,z:473,waterOsmId:174225267},
   limitation:'Emulated touch on desktop Chromium; no physical mobile measurement. Water height is estimated from HRDEM, not a surveyed lake level.',cases,files};
 await writeFile(join(bundle,'navigation-final-fix.json'),JSON.stringify(result,null,2)+'\n');
 files.push('navigation-final-fix.json');return result;
}
