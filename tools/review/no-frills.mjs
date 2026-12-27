// Spec 0192: stills of the No Frills storefront (755 Mount Pleasant Rd) through the review camera.
//   node tools/review/no-frills.mjs <base-url> <out-dir> [profile]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,shoot} from './waterfront-views.mjs';

const DOOR=[6061.85,-6162.56];
export const VIEWS=[
  {name:'01-across-the-road',at:DOOR,eye:[-20.4,1.7,5.7],look:[0,2.7,0]},
  {name:'02-three-quarters-south',at:DOOR,eye:[-9,1.7,14],look:[0,2.8,-1]},
  {name:'03-three-quarters-north',at:DOOR,eye:[-9,1.7,-14],look:[0,2.8,1]},
  {name:'04-doors',at:DOOR,eye:[-6.5,1.6,2],look:[0,1.6,0]},
  {name:'05-aerial',at:DOOR,eye:[-30,28,22],look:[0,0,0]},
];
const [base='http://127.0.0.1:5197',out='out',profile='desktop-balanced',only='']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const s=await openWaterfront(browser,base,profile,DOOR);
// Only the store: no interface, no character and no memory marker.
await s.page.addStyleTag({content:'#app>*:not(#game){visibility:hidden!important}#app:after{display:none!important}'});
await s.page.evaluate(()=>{let scene=window.torontoGame.avatar.root;scene.visible=false;while(scene.parent)scene=scene.parent;scene.traverse(item=>{if(item.name.startsWith('memory:'))item.visible=false;});});
for(const v of VIEWS.filter(v=>!only||only.split(',').some(k=>v.name.startsWith(k)))){await shoot(s.page,v,join(out,v.name+'.png'));console.log(v.name);}
console.log('errors',s.errors.slice(0,3));
await browser.close();
