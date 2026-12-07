import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {enterHighPark,sampleMovement} from './camera-evaluation.mjs';
import {startViewportVideo} from './full-viewport-video.mjs';

export async function evaluateWorldCollision(browser,target,bundle){
  const cases=[],files=['world-collision-audit.json'];
  for(const mobile of [false,true]){
    const viewport=mobile?{width:390,height:844}:{width:1280,height:720};
    const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    let recording;
    try{
      const page=await context.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
      await page.goto(new URL('/?review=1&park=expanded&collision-debug',target).href);
      await page.waitForSelector('#game canvas[data-review-pose]');
      const touch=await enterHighPark(page,context,mobile);
      const sites=await page.evaluate(()=>{
        const obstacles=window.inspectWorldObstacles();
        const canWalk=([x,z])=>window.inspectCollisionReview(x,z,false).probe.allowed;
        return ['tree','stone'].map(kind=>{
          const candidates=obstacles.filter(o=>o.kind===kind)
            .sort((a,b)=>Math.hypot(a.x+19,a.z+108)-Math.hypot(b.x+19,b.z+108));
          for(const obstacle of candidates){
            for(const yaw of [0,Math.PI,Math.PI/2,-Math.PI/2]){
              const [dx,dz]=[Math.sin(yaw),Math.cos(yaw)],distance=obstacle.radius+2.7;
              const start=[obstacle.x+dx*distance,obstacle.z+dz*distance];
              if([0,.25,.5,.75].every(t=>canWalk([start[0]-dx*t*2,start[1]-dz*t*2])))return {kind,obstacle,start,yaw};
            }
          }
          return {kind,unavailable:true};
        });
      });
      const runs=[];
      for(const site of sites){
        if(site.unavailable){runs.push({...site,status:'unavailable'});continue;}
        for(const multiplier of [1,15]){
          await page.evaluate(async({start,yaw,multiplier})=>{
            window.stageCameraReview(start,yaw);
            const slider=document.querySelector('#speed-slider');
            slider.value=String(multiplier);
            slider.dispatchEvent(new Event('input',{bubbles:true}));
            await window.prepareReviewPresentation();
          },{...site,multiplier});
          const prefix='collision-'+site.kind+'-'+(mobile?'mobile':'desktop');
          if(multiplier===1&&!mobile)recording=await startViewportVideo(page,viewport,24,{touchControls:false});
          if(mobile)await touch.dispatch('touchStart',[touch.stick(0,-38)]);
          else await page.keyboard.down('w');
          let samples;
          try{samples=await sampleMovement(page,1800);}
          finally{
            if(mobile)await touch.dispatch('touchEnd');else await page.keyboard.up('w');
          }
          const last=samples.at(-1).position;
          const diagnostics=await page.evaluate(([x,z])=>window.inspectCollisionReview(x,z),[last[0],last[2]]);
          const distance=Math.hypot(last[0]-site.obstacle.x,last[2]-site.obstacle.z);
          const blocked=diagnostics.rejections.some(event=>event.obstacleId===site.obstacle.id);
          const status=blocked&&distance>=site.obstacle.radius+.349&&distance<site.obstacle.radius+.7?'passed':'failed';
          if(recording){
            await page.waitForTimeout(450);
            const file=prefix+'.webm';
            await recording.stop(join(bundle,file));
            recording=null;
            files.push(file);
          }
          if(multiplier===1){
            await page.evaluate(()=>window.showCollisionReview());
            const file=prefix+'.png';
            await page.screenshot({path:join(bundle,file)});
            await page.evaluate(()=>window.hideCollisionReview());
            files.push(file);
          }
          runs.push({kind:site.kind,obstacle:site.obstacle,multiplier,status,distance,blocked,start:site.start,end:last,samples});
        }
      }
      cases.push({mobile,status:!errors.length&&runs.every(run=>run.status==='passed')?'passed':'failed',runs,errors});
    }catch(error){cases.push({mobile,status:'failed',error:error.message});}
    finally{await recording?.stop().catch(()=>{});await context.close();}
  }
  const result={status:cases.every(run=>run.status==='passed')?'passed':'failed',cases,files};
  await writeFile(join(bundle,files[0]),JSON.stringify(result,null,2)+'\n');
  return result;
}
