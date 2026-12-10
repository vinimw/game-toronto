// Toronto scene: main gate of High Park on Bloor St W → High Park Station → back
// to the gate and through its aura into High Park, walked with the real
// PlayerController and third-person camera (docs/specs/0015, "cena Toronto"). Records distance, duration, coordinates,
// streaming, collisions, frame timing and renderer cost per quality profile.
//   node tools/review/station-corridor.mjs http://localhost:5179 artifacts/reviews/station-corridor [profiles]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {startViewportVideo} from './full-viewport-video.mjs';
import {frameStatistics} from './motion-benchmark.js';

export const corridorProfiles={
  'desktop-high':{viewport:{width:1280,height:720},mobile:false,quality:'high'},
  'desktop-balanced':{viewport:{width:1280,height:720},mobile:false,quality:'balanced'},
  // Emulated phones: touch, coarse pointer, 4x CPU throttle. Not a physical device.
  'mobile-balanced':{viewport:{width:390,height:844},mobile:true,quality:'balanced',cpu:4},
  'mobile-low':{viewport:{width:390,height:844},mobile:true,quality:'low',cpu:4},
};

const percentile=(values,p)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.ceil(sorted.length*p)-1]??null;};

export async function touchControls(page,context,mobile){
  if(!mobile)return {};
  const touch=await context.newCDPSession(page);
  const dispatch=(type,touchPoints=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  const box=await page.locator('#joystick').boundingBox();
  return {dispatch,stick:(dx,dy)=>({id:1,x:box.x+box.width/2+dx,y:box.y+box.height/2+dy})};
}

export async function walk(page,waypoints,label,{dispatch,stick}={},{timeoutMs=240000}={}){
  // Face the first waypoint through the review staging hook (same position, no teleport).
  await page.evaluate(([tx,tz])=>{
    const [x,,z]=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local;
    window.stageCameraReview([x,z],Math.atan2(x-tx,z-tz));
  },waypoints[0]);
  if(dispatch)await dispatch('touchStart',[stick(0,-40)]);else await page.keyboard.down('w');
  try{
    return await page.evaluate(({waypoints,label,timeoutMs})=>new Promise(resolve=>{
      const canvas=document.querySelector('#game canvas');
      const overlay=document.querySelector('#corridor-overlay');
      const start=performance.now(),intervals=[],samples=[],stalls=[];
      let previous=start,last,meters=0,next=0,switched=true,lastSample=0,best=Infinity,lastProgress=start,lastAim=0;
      const done=(status,now,position)=>resolve({label,status,durationMs:now-start,distanceMeters:meters,position,
        waypointsReached:next,intervals,samples,stalls});
      function step(now){
        const p=JSON.parse(canvas.dataset.reviewPose).position.local;
        const [x,,z]=p;
        if(last){meters+=Math.hypot(x-last[0],z-last[2]);intervals.push(now-previous);}
        previous=now;last=p;
        const [u,v]=waypoints[next],remaining=Math.hypot(x-u,z-v);
        if(remaining<best-.05){best=remaining;lastProgress=now;}
        if(remaining<(next===waypoints.length-1?.6:.9)){
          next++;switched=true;best=Infinity;lastProgress=now;
          if(next>=waypoints.length){done('passed',now,p);return;}
        }
        // Steer like a player: re-aim the camera at the next waypoint a few times per second.
        // Steer like a player: re-aim the camera at the next waypoint when it changes or drifts.
        if(switched||now-lastAim>400){
          const [tx,tz]=waypoints[next];window.aimExplorationReview(Math.atan2(x-tx,z-tz));switched=false;lastAim=now;
        }
        if(now-lastProgress>1200&&!stalls.some(s=>now-s.ms-start<1500))stalls.push({ms:now-start,position:[x,z],
          probe:window.inspectCollisionReview?.(x,z,false)?.probe});
        if(now-lastSample>=250){
          const s=window.inspectWorldStreaming(),c=window.inspectStationCorridor();
          samples.push({ms:Math.round(now-start),position:[+x.toFixed(2),+z.toFixed(2)],y:+p[1].toFixed(3),meters:+meters.toFixed(1),
            distanceToRoute:+c.distanceToRoute.toFixed(2),calls:s.renderer.calls,triangles:s.renderer.triangles,
            geometries:s.renderer.geometries,textures:s.renderer.textures,heapMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,
            active:s.sectors.filter(t=>t.state==='active').length,loading:s.sectors.filter(t=>t.state==='loading').map(t=>t.id),
            city:c.streaming,popIns:s.visiblePopInCount,late:s.lateActivationCount});
          overlay.textContent=label+' · '+meters.toFixed(0)+' m · '+(c.arrived?'chegou à estação':'a caminho')+' · '+s.sectors.filter(t=>t.state==='active').length+' setores';
          lastSample=now;
        }
        if(now-start>timeoutMs||now-lastProgress>6000){done(now-start>timeoutMs?'timeout':'blocked',now,p);return;}
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }),{waypoints,label,timeoutMs});
  }finally{
    if(dispatch)await dispatch('touchEnd');else await page.keyboard.up('w');
  }
}

export async function evaluateStationCorridor(browser,target,bundle,names=Object.keys(corridorProfiles)){
  await mkdir(bundle,{recursive:true});
  const results=[];
  for(const name of names){
    const profile=corridorProfiles[name];
    const context=await browser.newContext({viewport:profile.viewport,isMobile:profile.mobile,hasTouch:profile.mobile,reducedMotion:'reduce'});
    let recording;
    try{
      const page=await context.newPage(),errors=[],failed=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
      page.on('requestfailed',request=>failed.push(request.url()));
      page.on('response',response=>{if(response.status()>=400)failed.push(response.status()+' '+response.url());});
      await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
      // The project has no favicon (also on main); keep the browser's probe out of the error log.
      await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
      if(profile.cpu){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});}
      const loadStart=Date.now();
      await page.goto(new URL('/?review=1&park=expanded',target).href);
      await page.waitForSelector('#game canvas[data-review-pose]');
      await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='toronto'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
      const controls=await touchControls(page,context,profile.mobile);
      const sceneReadyMs=Date.now()-loadStart;
      await page.evaluate(q=>window.setReviewQuality(q),profile.quality);
      const before=await page.evaluate(()=>{
        const label=document.createElement('div');label.id='corridor-overlay';
        label.style='position:fixed;top:19%;left:8px;background:#17291edc;color:white;padding:7px;font:12px monospace;z-index:90;pointer-events:none';
        document.body.append(label);
        const slider=document.querySelector('#speed-slider');if(slider){slider.value='1';slider.dispatchEvent(new Event('input',{bubbles:true}));}
        return window.inspectStationCorridor();
      });
      const {route,city}=before;
      // The scene starts on the Bloor sidewalk at the gate, on the route's Bloor corner.
      const start=route.findIndex(([x,z])=>Math.hypot(x+29.2,z+120.96)<.5);
      const outbound=[...route.slice(start+1,-1),city.station.destination];
      // Back to the Bloor corner, then along the sidewalk into the bluish aura in the gate's arch
      // (docs/specs/0016): touching it offers "Entrar no High Park".
      const inbound=[...route.slice(start,-1).reverse(),[-17.42,-121.39],[-16.8,-118.87]];
      if(name==='desktop-high')recording=await startViewportVideo(page,profile.viewport,12,{touchControls:false});
      const out=await walk(page,outbound,name+' · ida',controls);
      const arrival=await page.evaluate(()=>window.inspectStationCorridor());
      await page.waitForTimeout(900);
      if(name==='desktop-high')await page.screenshot({path:join(bundle,'chegada-'+name+'.png')});
      const back=await walk(page,inbound,name+' · volta',controls);
      const end=await page.evaluate(()=>({corridor:window.inspectStationCorridor(),streaming:window.inspectWorldStreaming()}));
      // Through the gate's aura into High Park (scene change), as a player would.
      const portal=page.locator('#action-btn');
      let enteredPark=false,enteredParkError=null;
      try{
        await portal.waitFor({timeout:8000});
        if(profile.mobile)await portal.tap();else await portal.click();
        await page.waitForFunction(()=>document.querySelector('#app').dataset.region==='high-park'&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:180000});
        enteredPark=true;
      }catch(error){
        // Record why the park was not entered (button never shown, or the park load timed out).
        enteredParkError=String(error.message).split('\n')[0]+' · '+JSON.stringify(await page.evaluate(()=>({
          region:document.querySelector('#app').dataset.region,busy:document.querySelector('#app').getAttribute('aria-busy'),
          button:!document.querySelector('#action-wrap').classList.contains('hidden'),label:document.querySelector('#action-label')?.textContent}))
          .catch(()=>null));
      }
      if(recording)await page.waitForTimeout(1500);
      const video=recording?{file:'toronto-station-park-'+name+'.webm',validation:await recording.stop(join(bundle,'toronto-station-park-'+name+'.webm'))}:null;
      recording=null;
      // Persistence: reload and check the arrival survived, memories untouched.
      const saved=await page.evaluate(()=>localStorage.getItem('toronto-live-progress-v1'));
      const legs=[out,back].map(({intervals,samples,...leg})=>({...leg,...frameStatistics(intervals),
        frameTimeP99Ms:percentile(intervals,.99),longFrames:intervals.filter(ms=>ms>50).length,
        maxDistanceToRouteM:Math.max(...samples.map(s=>s.distanceToRoute)),
        maxCalls:Math.max(...samples.map(s=>s.calls)),maxTriangles:Math.max(...samples.map(s=>s.triangles)),
        maxGeometries:Math.max(...samples.map(s=>s.geometries)),maxTextures:Math.max(...samples.map(s=>s.textures)),
        maxHeapMB:Math.max(...samples.map(s=>s.heapMB??0)),
        elevationRangeM:[Math.min(...samples.map(s=>s.y)),Math.max(...samples.map(s=>s.y))],timeline:samples}));
      results.push({profile:name,...profile,sceneReadyMs,status:out.status==='passed'&&back.status==='passed'&&arrival.arrived&&enteredPark&&!errors.length?'passed':'failed',
        arrived:arrival.arrived,arrivalPosition:arrival.position,destination:city.station.destination,backAtGate:end.corridor.position,enteredPark,enteredParkError,
        memoriesUnchanged:JSON.stringify(arrival.memories)===JSON.stringify(before.memories),saved:JSON.parse(saved??'null'),
        popIns:end.streaming.visiblePopInCount,lateActivations:end.streaming.lateActivationCount,
        finalCity:end.corridor.streaming,legs,video,errors,failedRequests:failed});
    }catch(error){results.push({profile:name,status:'failed',error:error.message});}
    finally{try{await recording?.stop();}finally{await context.close();}}
  }
  const report={generatedAt:new Date().toISOString(),note:'Phones are emulated (viewport, touch, 4x CPU throttle); no physical device was used.',results};
  await writeFile(join(bundle,'station-corridor.json'),JSON.stringify(report,null,1));
  return report;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [target='http://localhost:5179',bundle='artifacts/reviews/station-corridor',list]=process.argv.slice(2);
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
  try{
    const report=await evaluateStationCorridor(browser,target,bundle,list?list.split(','):undefined);
    for(const r of report.results)console.log(r.profile,r.status,r.error??'',
      ...(r.legs??[]).map(l=>`${l.label}: ${l.status} ${l.distanceMeters.toFixed(0)} m ${(l.durationMs/1000).toFixed(1)} s fps ${l.fps?.toFixed(0)} p95 ${l.frameTimeP95Ms?.toFixed(1)} p99 ${l.frameTimeP99Ms?.toFixed(1)} calls ${l.maxCalls} tris ${l.maxTriangles} stalls ${l.stalls.length}`),
      'arrived',r.arrived,'park',r.enteredPark,'popIns',r.popIns,'errors',r.errors?.length,r.failedRequests?.slice(0,3));
  }finally{await browser.close();}
}
