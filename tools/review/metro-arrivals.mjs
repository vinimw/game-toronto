// Start Vite, then run node tools/review/metro-arrivals.mjs http://127.0.0.1:PORT
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const url=new URL(process.argv[2]);
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:900,height:600}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/favicon.ico',route=>route.fulfill({status:204}));
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
  const ready=()=>page.waitForFunction(()=>window.metroReview?.().stations.length&&document.querySelector('#app').getAttribute('aria-busy')==='false',null,{timeout:120000});
  url.searchParams.set('review','1');
  await page.goto(url.href);await ready();
  let stations=await page.evaluate(()=>window.metroReview().stations.filter(s=>s.ready));
  if(process.argv.includes('--bloor'))stations=stations.slice(0,3);
  assert.ok(stations.length>1);
  url.searchParams.set('city',stations[0].portal.join(',')+',0');
  await page.goto(url.href);await ready();
  const pose=()=>page.evaluate(()=>JSON.parse(document.querySelector('#game canvas').dataset.reviewPose));
  let from=stations[0].id;
  for(const to of [...stations.slice(1),stations[0]]){
    if(from===stations[0].id)await page.keyboard.press('e');
    else await page.evaluate(id=>window.openMetroArrivalReview(id),from);
    await page.locator('[data-metro-go="'+to.id+'"]').first().dispatchEvent('click');
    await page.waitForFunction(()=>!window.metroReview().busy,null,{timeout:120000});
    const before=await pose(),[x,,z]=before.position.local;
    assert.ok(Math.hypot(x-to.destination[0],z-to.destination[1])<=8.01,to.id+' destination');
    assert.deepEqual(before.movement.obstruction.body,{inFrame:true,lineOfSight:true},to.id+' visibility');
    if(['high-park-station','keele-station','dundas-west-station'].includes(to.id)){
      const [cx,cy,cz]=before.camera.position,[,y]=before.position.local;
      const pitch=Math.atan2(cy-y-1.48,Math.hypot(cx-x,cz-z));
      assert.ok(pitch<=before.orbit.pitch+.1,to.id+' steep camera '+pitch);
      assert.ok(before.movement.obstruction.actualDistance>=.89*before.movement.obstruction.desiredDistance,to.id+' camera against wall');
      await mkdir('artifacts/reviews/metro-arrivals',{recursive:true});
      await page.screenshot({path:'artifacts/reviews/metro-arrivals/'+to.id+'.png'});
    }
    await page.keyboard.down('w');
    try{await page.waitForFunction(([x,z])=>{
      const [px,,pz]=JSON.parse(document.querySelector('#game canvas').dataset.reviewPose).position.local;
      return Math.hypot(px-x,pz-z)>.55;
    },[x,z],{timeout:5000});}finally{await page.keyboard.up('w');}
    console.log('PASS',from,'→',to.id,x,z);
    from=to.id;
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
