// Spec 0125: photographs the places of the memories inside the game, for the thumbnails of the album.
//   node tools/review/memory-covers.mjs <dev-base-url> <out-dir>
// Then `python3 tools/art/build_memory_album.py <out-dir>` turns the PNG files into the published covers.
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {HOME_ID,toWorld} from '../../src/home/home-layout.js';

const home=([x,y,z])=>{const [wx,wz]=toWorld([x,z]);return [wx,y*1.2,wz];}; // plan metres
const PLACES=[ // where to open the game, then each photo: eye, look
  {query:'spawn=home-bathtub',region:HOME_ID,views:{
    'home-bathtub':[[1.9,1.55,11.35],[-.1,.55,10.9]].map(home),
    'home-balcony':[[2.3,1.55,-.2],[.9,.5,-1.6]].map(home),
  }},
  {query:'at=93.23,102.6,0',region:'high-park',views:{'memory-001':[[86,2.6,98],[100,2,106]]}},
];
const [base='http://127.0.0.1:5173',out='out']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await Promise.all(PLACES.map(async({query,region,views})=>{
  const page=await (await browser.newContext({viewport:{width:1000,height:700},reducedMotion:'reduce'})).newPage();
  page.on('pageerror',e=>{console.log('PAGE ERROR',e.message);process.exitCode=1;});
  await page.goto(new URL('/?review=1&character=woman&'+query,base).href);
  await page.waitForFunction(id=>document.querySelector('#app').dataset.region===id&&document.querySelector('#app').getAttribute('aria-busy')==='false',region,{timeout:240000});
  await page.addStyleTag({content:'#app>*:not(#game){visibility:hidden!important}#app:after{display:none!important}'});
  // The place alone: without the character and the golden glow.
  await page.evaluate(()=>{
    let scene=window.torontoGame.avatar.root;scene.visible=false;
    while(scene.parent)scene=scene.parent;
    scene.traverse(item=>{if(item.name.startsWith('memory:'))item.visible=false;});
  });
  for(const [name,view] of Object.entries(views)){
    await page.evaluate(([eye,look])=>window.setReviewCamera(eye,look),view);
    await page.waitForTimeout(7000);
    await page.screenshot({path:join(out,name+'.png')});
    console.log(name);
  }
}));
await browser.close();
