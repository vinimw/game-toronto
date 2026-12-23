// Spec 0119: stills of downtown east of University Ave (Yonge-Dundas, Bloor-Yonge, the Prince Edward Viaduct) through the review camera.
//   node tools/review/downtown-east.mjs <base-url> <out-dir> [profile] [view-name,...]
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront} from './waterfront-views.mjs';
// Sankofa Square and downtown stream heavy sectors: a software renderer needs longer than the shared 2 minutes.
const settle=async page=>{await page.waitForFunction(()=>window.inspectWorldStreaming().streaming.pending.length===0,null,{timeout:290000});await page.waitForTimeout(2500);};

// at: where she stands (sectors stream around her); eye/look: offsets [x, height, z] from `at`.
export const VIEWS=[
  {name:'01-sankofa-square',at:[6828,-398],eye:[-16,2.8,24],look:[40,14,-50]},
  {name:'01b-sankofa-north',at:[6828,-398],eye:[10,2.8,30],look:[-20,16,-40]},
  {name:'02-dundas-from-yonge',at:[6783,-430],eye:[-20,2.6,30],look:[60,8,-30]},
  {name:'02b-eaton-centre',at:[6783,-430],eye:[10,2.8,20],look:[-70,10,-20]},
  {name:'03-yonge-north-of-dundas',at:[6745,-520],eye:[0,2.6,10],look:[-20,8,-80]},
  {name:'04-yonge-bloor',at:[6409,-2028],eye:[-26,2.8,2],look:[40,8,-4]},
  {name:'05-bloor-east',at:[6577,-2061],eye:[-30,2.6,5],look:[60,4,-15]},
  {name:'06-bloor-west-yorkville',at:[6190,-1950],eye:[30,2.6,0],look:[-60,5,0]},
  {name:'07-bloor-viaduct',at:[7860,-2290],eye:[-40,3,10],look:[80,3,-25]},
  {name:'08-viaduct-sunset',at:[8100,-2420],eye:[-30,3,12],look:[70,5,-20]},
  {name:'13-queen-door',at:[6905,-30],eye:[-6,2.6,14],look:[-10,2.5,-14]},
  {name:'14-eaton-yonge-west',at:[6905,-250],eye:[10,3,22],look:[-60,10,-20]},
  {name:'15-eaton-fascia',at:[6822,-330],eye:[8,3,12],look:[-50,7,-6]},
  {name:'16-viaduct-stain',at:[8230,-2571],eye:[-14,6,10],look:[40,2,-8]},
  {name:'09-queen-yonge',at:[6880,-30],eye:[10,2.6,20],look:[-10,8,-70]},
  {name:'10-king-yonge',at:[6990,365],eye:[10,2.6,20],look:[-15,8,-70]},
  {name:'11-aerial-yonge',at:[6700,-900],eye:[300,260,420],look:[-90,0,-200]},
  {name:'12-aerial-valley',at:[7600,-2200],eye:[-300,160,380],look:[200,0,-250]},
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
