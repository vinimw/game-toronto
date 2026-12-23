// Spec 0118 (V20): stills of the apartment at 6 Parkwood Ave, from the player's camera (g-*) and at eye level (v-*).
//   node tools/review/parkwood-home.mjs <dev-base-url> <out-dir> [name,name] [scale]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {ANCHORS,HOME_ID,HOME_SPAWN,MEMORY_SPOTS,toWorld} from '../../src/home/home-layout.js';

const N=0,W=Math.PI/2,S=Math.PI,E=-Math.PI/2;
const PLAYER={
  spawn:[HOME_SPAWN.position,N],hall:[toWorld([3.35,8.8]),N],coffee:[toWorld(ANCHORS.coffee.at),W],stove:[toWorld(ANCHORS.stove.at),W],
  table:[toWorld([2.1,1.75]),E],bath:[toWorld(MEMORY_SPOTS.bathtub.at),W],bathOut:[toWorld([1.3,11.1]),E],bed:[toWorld(MEMORY_SPOTS.bed.at),W],balcony:[toWorld(MEMORY_SPOTS.balcony.at),N],
  living:[toWorld([2,2.8]),S],door:[toWorld([3,12.2]),S],bedOut:[toWorld([2.1,6.4]),S],outside:[toWorld([2.4,-1.2]),N],
};
const EYE={ // plan metres: eye, look
  entry:[[3.1,1.55,12.6],[3.2,1.2,8]],living:[[3.3,1.55,7.6],[2,1,0]],kitchen:[[3,1.55,4.6],[.3,1,1.6]],table:[[1.2,1.6,3.6],[3.2,.8,1.4]],
  sofa:[[1.2,1.5,2],[3.8,.9,4.2]],bed:[[2.6,1.6,5.4],[.5,.7,7]],tub:[[2.3,1.6,11.1],[-.3,.8,11.3]],vanity:[[.7,1.6,10.9],[1.9,.8,12]],
  balcony:[[2.3,1.55,-.2],[.9,.5,-1.6]],view:[[2.4,1.6,-.8],[2,-.5,-14]],
};
const [base='http://127.0.0.1:5173',out='out',only,scale='1']=process.argv.slice(2),wanted=only?.split(',');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await (await browser.newContext({viewport:{width:800,height:520},deviceScaleFactor:Number(scale),reducedMotion:'reduce'})).newPage();
page.on('pageerror',e=>{console.log('PAGE ERROR',e.message);process.exitCode=1;});
await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
await page.goto(new URL('/?review=1&character=woman&spawn=home',base).href);
await page.waitForFunction(id=>document.querySelector('#app').dataset.region===id&&document.querySelector('#app').getAttribute('aria-busy')==='false',HOME_ID,{timeout:180000});
await page.addStyleTag({content:'#app>*:not(#game){visibility:hidden!important}'});
const shoot=async name=>{if(wanted&&!wanted.includes(name))return;await page.waitForTimeout(name.includes("lcony")||name.includes("outside")?7000:1500);await page.screenshot({path:join(out,name+'.png')});};
for(const [name,[at,yaw]] of Object.entries(PLAYER)){if(wanted&&!wanted.includes('g-'+name))continue;await page.evaluate(([at,yaw])=>window.homeReview.place(at,yaw),[at,yaw]);await shoot('g-'+name);}
await page.evaluate(()=>{window.torontoGame.avatar.root.visible=false;});
for(const [name,pose] of Object.entries(EYE)){if(wanted&&!wanted.includes('v-'+name))continue;await page.evaluate(([eye,look])=>window.setReviewCamera(eye,look),pose.map(([x,y,z])=>{const [wx,wz]=toWorld([x,z]);return [wx,y*1.2,wz];}));await shoot('v-'+name);}
console.log(await page.evaluate(()=>JSON.stringify({render:window.homeReview.info().render,memory:window.homeReview.info().memory})));
await browser.close();
