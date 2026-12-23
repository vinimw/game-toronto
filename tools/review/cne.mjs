// Spec 0131: stills of Exhibition Place, Fort York and Bathurst Quay (Billy Bishop terminal) through the review camera.
//   node tools/review/cne.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront} from './waterfront-views.mjs';
// Sankofa Square and downtown stream heavy sectors: a software renderer needs longer than the shared 2 minutes.
const settle=async page=>{await page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:290000});await page.waitForTimeout(2500);};

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-drop-off',at:[5452,2020],eye:[-8,2.6,-14],look:[2,4,40]},
  {name:'02-terminal-aerial',at:[5452,2040],eye:[60,50,-60],look:[-10,0,10]},
  {name:'03-bmo-field',at:[3698,2046],eye:[-14,3,-10],look:[34,9,68]},
  {name:'03b-bmo-aerial',at:[3730,2114],eye:[-150,130,-150],look:[0,0,0]},
  {name:'04-coliseum',at:[3998,1802],eye:[-12,3,-8],look:[34,9,26]},
  {name:'04b-coliseum-aerial',at:[3998,1802],eye:[-60,70,-70],look:[40,0,30]},
  {name:'05-princes-gates',at:[4461,1959],eye:[-22,3.2,8],look:[40,6,-34]},
  {name:'06-cne-aerial',at:[4100,1950],eye:[-100,420,380],look:[0,0,-40]},
  {name:'07-enercare',at:[4183,1707],eye:[-16,3,-6],look:[18,10,60]},
  {name:'08-fort-york',at:[4948,1462],eye:[-10,3,4],look:[50,3,-6]},
];
const [base='http://127.0.0.1:5293',out='out',profile='desktop-balanced',only]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--headless=new']});
const views=only?VIEWS.filter(v=>only.split(',').some(n=>v.name.startsWith(n))):VIEWS,stats=[];
const s=await openWaterfront(browser,base,profile,views[0].at);
for(const v of views){
  try{
    // `at` may sit inside a building or off the walkable ground: stand on the nearest spot she can walk to.
    v.at=await s.page.evaluate(([x,z])=>{
      for(let r=0;r<=40;r+=2)for(let a=0;a<Math.max(1,r*2);a++){const t=a/Math.max(1,r*2)*Math.PI*2,p=[x+Math.cos(t)*r,z+Math.sin(t)*r];
        try{window.stageCameraReview(p,0);return p;}catch(e){}}
      return [x,z];},v.at);
    await s.page.evaluate(view=>{const [x,z]=view.at,g=window.groundingReviewHeight(x,z);
      window.setReviewCamera([x+view.eye[0],g+view.eye[1],z+view.eye[2]],[x+view.look[0],g+view.look[1],z+view.look[2]]);},v);
    await settle(s.page);await s.page.screenshot({path:join(out,v.name+'.png')});
    const info=await s.page.evaluate(()=>JSON.parse(document.querySelector('canvas').dataset.resources||'{}'));
    stats.push({view:v.name,calls:info.calls,triangles:info.triangles,textures:info.textures,geometries:info.geometries,errors:s.errors.slice(0,3)});console.log(JSON.stringify(stats.at(-1)));
  }catch(e){console.log(v.name,'FAILED',e.message.split('\n')[0]);}
}
await writeFile(join(out,'stats.json'),JSON.stringify(stats,null,1));
await browser.close();
