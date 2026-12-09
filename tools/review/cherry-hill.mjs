import assert from 'node:assert/strict';
import {join} from 'node:path';
import {enterHighPark} from './camera-evaluation.mjs';
import {frameStatistics} from './motion-benchmark.js';
import {startViewportVideo} from './full-viewport-video.mjs';

const waitLod=(page,lod)=>page.waitForFunction(lod=>window.inspectWorldStreaming().cherryHill.lod===lod,lod,{timeout:12000});
const percentile99=values=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.99)-1]??null;
const stats=page=>page.evaluate(()=>window.inspectWorldStreaming());
// GLBs are shared with the west grove. Verify local sector release even if
// another grove still holds a lease on the same decoded model.
function assertHillReleased(snapshot){
  const sectors=snapshot.sectors.filter(sector=>sector.id.startsWith('high-park:cherry-hill:'));
  assert.ok(sectors.length>0);
  assert.ok(sectors.every(sector=>['idle','base'].includes(sector.state)&&sector.estimatedGeometryBytes===0));
}

async function verifyMobile(browser,target){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
    const page=await context.newPage();
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    await page.goto(new URL('/?review=1&park=expanded',target).href);
    await page.waitForSelector('#game canvas[data-review-pose]');
    const {dispatch,stick}=await enterHighPark(page,context,true);
    assert.equal((await stats(page)).cherryHill.assets,null);
    await page.evaluate(()=>window.stageCameraReview([-201,773],Math.PI));
    await waitLod(page,'balanced');
    const arrived=await stats(page);
    const start=await page.evaluate(()=>JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local);
    await dispatch('touchStart',[stick(0,-38)]);
    try{await page.waitForTimeout(650);}finally{await dispatch('touchEnd');}
    const end=await page.evaluate(()=>JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local);
    assert.ok(end[2]-start[2]>2);
    await page.evaluate(()=>window.stageCameraReview([-22,-105],Math.PI));
    await waitLod(page,null);
    assertHillReleased(await stats(page));
    return {arrived,start,end};
  }finally{await context.close();}
}

export async function evaluateCherryHill(browser,target,bundle,safeMessage,{pond=false,maple=false,cafe=false}={}){
  const viewport={width:1280,height:720};
  const context=await browser.newContext({viewport,reducedMotion:'reduce'});
  let recording;
  try{
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(safeMessage(error.message)));
    page.on('console',message=>{if(message.type()==='error')errors.push(safeMessage(message.text()));});
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    await page.goto(new URL('/?review=1&park=expanded',target).href);
    await page.waitForSelector('#game canvas[data-review-pose]');
    await enterHighPark(page,context,false);
    const stage=(point,yaw)=>page.evaluate(([point,yaw])=>window.stageCameraReview(point,yaw),[point,yaw]);
    const north=await stats(page);
    assert.equal(north.cherryHill.assets,null);
    assert.ok(north.cherryHill.futureMemoryPosition);
    const startPose=cafe?[-149.9,761.41]:maple?[-125,795]:[-199,561];
    await stage(startPose,Math.PI);
    const position=()=>page.locator('#game canvas').evaluate(canvas=>JSON.parse(canvas.dataset.reviewPose).position.local);
    await page.waitForFunction(z=>JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local[2]===z,startPose[1]);
    if(!maple&&!cafe)assert.equal((await stats(page)).cherryHill.lod,null);
    await page.evaluate(()=>{
      const overlay=document.createElement('div');
      overlay.id='cherry-streaming-overlay';
      overlay.style='position:fixed;bottom:10%;left:10px;z-index:99;background:#21352bd9;color:white;padding:8px;font:12px monospace;pointer-events:none';
      document.body.append(overlay);
      window.cherryVideoStart=performance.now();
    });
    if(maple||cafe)await page.locator('#speed-panel [data-toggle][aria-expanded="true"]').click();
    recording=await startViewportVideo(page,viewport,12,{touchControls:false});
    const legs=[];
    async function walk(label,yaw,destination,multiplier){
      const [x,,z]=await position();
      if(cafe){
        await page.evaluate(heading=>window.aimExplorationReview(heading),yaw);
        await page.waitForFunction(heading=>{
          const yaw=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).orbit.yaw;
          return Math.abs(Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading)))<.02;
        },yaw,{timeout:3000});
      }else await stage([x,z],yaw);
      await page.locator('#speed-panel input').evaluate((slider,value)=>{
        slider.value=String(value);slider.dispatchEvent(new Event('input',{bubbles:true}));
      },multiplier);
      await page.keyboard.down('w');
      try{
        return await page.evaluate(({label,destination,yaw})=>new Promise(resolve=>{
          const canvas=document.querySelector('#game canvas'),start=performance.now();
          const overlay=document.querySelector('#cherry-streaming-overlay');
          let previous=start,last=0,previousCoverage=null;
          const intervals=[],samples=[],jumps=[],events=[];
          const known=new Map();
          function tick(now){
            intervals.push(now-previous);previous=now;
            const {cherryHill,grenadierPond,mapleGarden,renderer,sectors}=window.inspectWorldStreaming();
            const position=JSON.parse(canvas.dataset.reviewPose).position.local;
            const coverage=cherryHill.detailCoverage+(1-cherryHill.detailCoverage)*cherryHill.lowCoverage;
            const ms=now-window.cherryVideoStart;
            if(previousCoverage!==null&&Math.abs(previousCoverage-coverage)>.27)
              jumps.push({ms,from:previousCoverage,to:coverage,position});
            previousCoverage=coverage;
            for(const sector of sectors.filter(s=>s.id.startsWith('high-park:cherry-hill:'))){
              if(known.get(sector.id)!==sector.state){
                known.set(sector.id,sector.state);events.push({ms,id:sector.id,state:sector.state,coverage,position});
              }
            }
            if(now-last>150){
              samples.push({ms,position,lod:cherryHill.lod,coverage,grenadierPond,mapleGarden,renderer});
              overlay.textContent=`${(ms/1000).toFixed(1)} s · ${label} · ${cherryHill.lod??'base'} · cobertura ${Math.round(coverage*100)}% · Lago ${grenadierPond.state??'base'} · Jardim ${mapleGarden.state??'base'} (${mapleGarden.instances})`;
              last=now;
            }
            if((Math.cos(yaw)>0?position[2]<=destination:position[2]>=destination)||now-start>=28000)
              resolve({label,intervals:intervals.slice(1),samples,events,jumps,end:position});
            else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        }),{label,destination,yaw});
      }finally{await page.keyboard.up('w');}
    }
    if(cafe){
      const stops=[[-139.55,769.7],[-126.66,777.26],[-115.15,782.85],[-105.49,787.26],[-96,790.63],[-74.5,779],[-74.25,776.5]];
      for(const target of stops){
        const [x,,z]=await position();
        const yaw=Math.atan2(x-target[0],z-target[1]);
        legs.push(await walk('West Road · chegada ao Grenadier Café',yaw,target[1],1));
      }
      await page.evaluate(()=>window.aimExplorationReview(.22));
      await page.waitForTimeout(1100);
      const video='grenadier-cafe-walk.webm';
      const playback=await recording.stop(join(bundle,video));
      const complete=legs.every((leg,i)=>Math.hypot(leg.end[0]-stops[i][0],leg.end[2]-stops[i][1])<2);
      const [x,,z]=await position();
      const distanceToThreshold=Math.hypot(x+73.95,z-775.845);
      const access={id:'south-exterior',distanceToThreshold,reached:distanceToThreshold<=1.2,transitable:false};
      const sector=(await stats(page)).sectors.find(s=>s.id==='high-park:grenadier-stop');
      return {access,status:complete&&access.reached&&sector?.state==='active'&&errors.length===0?'passed':'failed',complete,video,playback,
        sector,errors,p99Ms:percentile99(legs.flatMap(leg=>leg.intervals)),
        route:legs.map(({intervals,...leg})=>({...leg,...frameStatistics(intervals)}))};
    }
    if(maple){
      const ends=[1009,1030,813,1020];
      legs.push(await walk('Chegada ao jardim',Math.PI,ends[0],5));
      legs.push(await walk('Exploração do canteiro',Math.PI,ends[1],1));
      const [x,,z]=await position();
      await stage([x,z],Math.PI/2);
      await page.waitForTimeout(2300);
      legs.push(await walk('Afastamento',0,ends[2],5));
      legs.push(await walk('Retorno ao jardim',Math.PI,ends[3],5));
      const samples=legs.flatMap(leg=>leg.samples);
      const timeline=[];
      for(const sample of samples){
        if(timeline.at(-1)?.state!==sample.mapleGarden.state)
          timeline.push({ms:sample.ms,position:sample.position,...sample.mapleGarden});
      }
      const states=timeline.filter(event=>event.state!=='loading').map(event=>event.state);
      const complete=legs.every((leg,i)=>Math.abs(leg.end[2]-ends[i])<3);
      const video='maple-garden-walk.webm';
      const playback=await recording.stop(join(bundle,video));
      const passed=complete&&states.join(',').includes('active,idle,active')&&errors.length===0;
      return {status:passed?'passed':'failed',complete,video,playback,timeline,errors,
        p99Ms:percentile99(legs.flatMap(leg=>leg.intervals)),
        route:legs.map(({intervals,...leg})=>({...leg,...frameStatistics(intervals)}))};
    }
    if(pond){
      const shoreYaw=2.3;
      legs.push(await walk('Aproximação por Cherry Hill',Math.PI,780,5));
      legs.push(await walk('Descida para a margem',shoreYaw,825,3));
      legs.push(await walk('Junto à água',shoreYaw,840,1));
      const [shoreX,,shoreZ]=await position();
      await stage([shoreX,shoreZ],Math.PI/2);
      await page.evaluate(()=>{
        document.querySelector('#cherry-streaming-overlay').textContent='Margem leste · pausa para observar o lago';
      });
      await page.waitForTimeout(3400);
      const junction=legs[0].end;
      const returnYaw=Math.atan2(shoreX-junction[0],shoreZ-junction[2]);
      legs.push(await walk('Subida de volta à trilha',returnYaw,junction[2],3));
      // The northbound side of the return corridor is offset from the
      // shore approach. Walk the connector before driving straight again.
      async function changeLane(targetX){
        const [x,,z]=await position();
        const east=targetX>x;
        await stage([x,z],east?-Math.PI/2:Math.PI/2);
        await page.locator('#speed-panel input').evaluate(slider=>{
          slider.value='1';slider.dispatchEvent(new Event('input',{bubbles:true}));
        });
        await page.keyboard.down('w');
        try{
          await page.waitForFunction(({targetX,east})=>{
            const x=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local[0];
            return east?x>=targetX:x<=targetX;
          },{targetX,east},{timeout:2500});
        }finally{await page.keyboard.up('w');}
      }
      await changeLane(-196.85);
      legs.push(await walk('Afastamento',0,498,5));
      legs.push(await walk('Retorno à margem',Math.PI,780,5));
      await changeLane(junction[0]);
      legs.push(await walk('Margem reativada',shoreYaw,840,3));
      const video='grenadier-pond-walk.webm';
      const playback=await recording.stop(join(bundle,video));
      const samples=legs.flatMap(leg=>leg.samples);
      const timeline=[];
      for(const sample of samples){
        const {state,coverage}=sample.grenadierPond;
        if(timeline.at(-1)?.state!==state)timeline.push({ms:sample.ms,position:sample.position,...sample.grenadierPond});
      }
      const first=timeline.findIndex(event=>event.state==='active');
      const released=timeline.findIndex((event,index)=>index>first&&event.state==='idle');
      const returned=timeline.findIndex((event,index)=>index>released&&event.state==='active');
      const complete=legs.every((leg,i)=>Math.abs(leg.end[2]-[780,825,840,780,498,780,840][i])<3);
      const passed=complete&&first>=0&&released>first&&returned>released&&errors.length===0;
      return {status:passed?'passed':'failed',video,playback,complete,timeline,errors,
        coverageDefinition:'Fração alvo dos pixels da margem liberada pela máscara opaca por quadro. 1 libera todos os pixels elegíveis; não mede área de margem visível.',
        p99Ms:percentile99(legs.flatMap(leg=>leg.intervals)),
        route:legs.map(({intervals,...leg})=>({...leg,...frameStatistics(intervals)}))};
    }
    legs.push(await walk('Aproximação',Math.PI,733,3));
    legs.push(await walk('Sob as copas',Math.PI,784,1));
    const arrived=await stats(page);
    legs.push(await walk('Saída',0,489,5));
    await waitLod(page,null);
    const unloaded=await stats(page);
    legs.push(await walk('Retorno',Math.PI,750,5));
    const returned=await stats(page);
    assert.ok(legs.every((leg,i)=>Math.abs(leg.end[2]-[733,784,489,750][i])<3),'Trecho da rota ficou incompleto.');
    assert.ok(legs[0].samples.some(sample=>sample.lod==='low'),'LOD distante não observado.');
    assert.ok(legs[3].samples.some(sample=>sample.lod==='high'&&sample.coverage>.99),'Detalhe não recuperado no retorno.');
    assert.deepEqual(legs.flatMap(leg=>leg.jumps),[],'Uma camada de árvores surgiu ou desapareceu abruptamente.');
    assert.ok(arrived.cherryHill.trees>=10);
    assertHillReleased(unloaded);
    assert.equal(returned.cherryHill.assets.downloads,arrived.cherryHill.assets.downloads);
    assert.deepEqual(errors,[]);
    const video='cherry-hill-approach.webm';
    const playback=await recording.stop(join(bundle,video));
    const intervals=legs.flatMap(leg=>leg.intervals);
    const route={...frameStatistics(intervals),maxMs:Math.max(...intervals),
      p99Ms:[...intervals].sort((a,b)=>a-b)[Math.ceil(intervals.length*.99)-1],
      longFrames:intervals.filter(ms=>ms>50).length,
      legs:legs.map(({intervals,...leg})=>({...leg,...frameStatistics(intervals)})),
    };
    const mobile=await verifyMobile(browser,target);
    return {status:'passed',video,playback,north,arrived,unloaded,returned,mobile,route};
  }catch(error){return {status:'failed',error:safeMessage(error.message)};}
  finally{try{await recording?.stop();}finally{await context.close();}}
}
