// V6 waterfront walks (docs/specs/0068): real PlayerController, third-person camera, collision and
// sector streaming, along the OSM pedestrian graph; the only move that is not on foot is the metro.
//   node tools/review/waterfront-walk.mjs <base-url> <out-dir> [profile] [from:to,...]
// The speed panel's test multiplier is 3× (about 9 m/s), still step by step with collision.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {touchControls,walk,corridorProfiles} from './station-corridor.mjs';
import {openWaterfront,settle} from './waterfront-views.mjs';
import {frameStatistics} from './motion-benchmark.js';

export const WATERFRONT_LEGS=['cn-tower','harbourfront-centre','hto-park','toronto-music-garden','harbourfront-centre','cn-tower','union-station','harbourfront-centre'];
const percentile=(values,p)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.ceil(sorted.length*p)-1]??null;};

async function leg(page,controls,from,to,label){
  const plan=await page.evaluate(([a,b])=>window.planCorridorWalk(a,b),['start',to]);
  const before=await page.evaluate(()=>window.inspectWorldStreaming().streaming);
  const out={from,to,status:'passed',routeLength:plan.length,durationMs:0,distanceMeters:0,intervals:[],samples:[],stalls:[],replans:[]};
  // Replanning every 120 m can snap onto a spur and turn her back: when a stretch starts where an
  // earlier one did, the plan looks twice as far, as a player would not walk the same loop again.
  let horizon=120;const starts=[];
  for(let guard=0;guard<300;guard++){
    const here=await page.evaluate(()=>{const [x,,z]=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local;return [x,z];});
    if(starts.some(q=>Math.hypot(q[0]-here[0],q[1]-here[1])<10))horizon*=2;
    starts.push(here);
    const clearance=out.replans.length?.8:.35;
    let chunk=await page.evaluate(([b,c,h])=>window.planCorridorWalk('start',b,{horizon:h,clearance:c}),[to,clearance,horizon]);
    if(chunk.waypoints.length<2&&!chunk.complete){
      await settle(page);
      chunk=await page.evaluate(([b,c,h])=>window.planCorridorWalk('start',b,{horizon:h,clearance:c}),[to,clearance,horizon]);
    }
    if(!chunk.waypoints.length){out.status='no-route';break;}
    const part=await walk(page,chunk.waypoints,label,controls,{timeoutMs:300000});
    if(process.env.WALK_LOG)console.log('  ',part.status,part.position?.map(v=>v.toFixed(0)).join(','),'→',chunk.waypoints.at(-1).map(v=>v.toFixed(0)).join(','),part.distanceMeters.toFixed(0),'m',chunk.cleared,chunk.complete);
    // A route that only goes back and forth is a failure, not something to repeat for ever.
    if(out.distanceMeters>Math.max(2000,(out.routeLength??0)*3)){out.status='looping';out.position=part.position;break;}
    out.durationMs+=part.durationMs;out.distanceMeters+=part.distanceMeters;
    out.intervals.push(...part.intervals);out.samples.push(...part.samples);out.stalls.push(...part.stalls);out.position=part.position;
    if(part.status==='blocked'&&out.replans.length<4){
      const aside=await page.evaluate(()=>{
        const [x,,z]=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local;
        for(let k=0;k<16;k++){const a=(k*7%16)/16*Math.PI*2;let free=true;
          for(let i=1;i<=6&&free;i++)free=window.inspectCollisionReview(x+Math.cos(a)*.25*i,z+Math.sin(a)*.25*i,false).probe.allowed;
          if(free)return [x+Math.cos(a)*1.5,z+Math.sin(a)*1.5];}
        return null;
      });
      if(aside)await walk(page,[aside],label+' · step aside',controls,{timeoutMs:20000});
      out.replans.push({position:part.position,probe:part.stalls.at(-1)?.probe??null});continue;
    }
    if(part.status!=='passed'){out.status=part.status;break;}
    if(chunk.complete)break;
  }
  const after=await page.evaluate(()=>window.inspectWorldStreaming().streaming);
  const {intervals,samples,...rest}=out;
  return {...rest,...frameStatistics(intervals),frameTimeP99Ms:percentile(intervals,.99),longFrames:intervals.filter(ms=>ms>50).length,
    maxCalls:Math.max(0,...samples.map(s=>s.calls)),maxTriangles:Math.max(0,...samples.map(s=>s.triangles)),
    maxGeometries:Math.max(0,...samples.map(s=>s.geometries)),maxTextures:Math.max(0,...samples.map(s=>s.textures)),
    maxHeapMB:Math.max(0,...samples.map(s=>s.heapMB??0)),maxActive:Math.max(0,...samples.map(s=>s.active)),
    sectorLoads:after.loads-before.loads,sectorUnloads:after.unloads-before.unloads,sectorFailures:after.failures-before.failures,
    maxSectorBuildMs:Math.max(0,...after.log.filter(e=>e.event==='load').map(e=>e.buildMs??0)),
    // Heights along the walk: the lowest and highest she stood.
    minY:Math.min(...samples.map(s=>s.y)),maxY:Math.max(...samples.map(s=>s.y))};
}

const [base,out,name='desktop-balanced',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const legs=only?only.split(',').map(s=>s.split(':')):WATERFRONT_LEGS.slice(1).map((to,i)=>[WATERFRONT_LEGS[i],to]);
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--enable-precise-memory-info']});
const results=[];
try{
  const city=await (await fetch(new URL('/data/toronto-city.osm.json',base))).json();
  // Start: the CN Tower discovery point (dev deep link), then on foot from leg to leg.
  const start=process.env.WALK_START?process.env.WALK_START.split(',').map(Number):[6718,1262];
  const s=await openWaterfront(browser,base,name,start);
  const {page,context}=s;
  await settle(page);
  await page.evaluate(()=>{
    const label=document.createElement('div');label.id='corridor-overlay';
    label.style='position:fixed;top:19%;left:8px;background:#17291edc;color:white;padding:7px;font:12px monospace;z-index:90;pointer-events:none';
    document.body.append(label);
    const slider=document.querySelector('#speed-slider');slider.value='3';slider.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const controls=await touchControls(page,context,corridorProfiles[name].mobile);
  for(const [from,to] of legs){
    const result=await leg(page,controls,from,to,`${from} → ${to}`);results.push(result);
    console.log('[walk]',from,'→',to,result.status,result.distanceMeters.toFixed(0),'m /',result.routeLength?.toFixed(0),'fps',result.fps?.toFixed(0),'p99',result.frameTimeP99Ms?.toFixed(0),
      'calls',result.maxCalls,'tris',result.maxTriangles,'active',result.maxActive,'sectors',result.sectorLoads+'/'+result.sectorUnloads+'/'+result.sectorFailures,'build',result.maxSectorBuildMs,
      'y',result.minY,result.maxY,'stalls',result.stalls.length,'replans',result.replans.length,result.status==='passed'?'':JSON.stringify({p:result.position,probe:result.stalls.at(-1)?.probe}));
    await page.screenshot({path:join(out,`walk-${results.length}-${to}-${name}.png`)});
    if(result.status!=='passed')break;
  }
  console.log('[walk] errors',s.errors.slice(0,5),'failed',s.failed.slice(0,5),'readyMs',s.readyMs);
  await writeFile(join(out,`walk-${name}.json`),JSON.stringify({profile:name,legs:results,errors:s.errors,failed:s.failed,sceneReadyMs:s.readyMs},null,1));
}finally{await browser.close();}
