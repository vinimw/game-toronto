// Spec 0208: stills of the Toronto Reference Library (789 Yonge St) and its block through the review camera.
//   node tools/review/reference-library.mjs <base-url> <out-dir> [profile] [only]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,shoot} from './waterfront-views.mjs';

// The middle of the Yonge front of the library; offsets are [x east, height, z south].
const FRONT=[6262,-2166];
export const VIEWS=[
  {name:'01-from-across-yonge',at:FRONT,eye:[-34,1.7,2],look:[0,9,0]},
  {name:'02-street-view-angle',at:[6238,-2183],eye:[-3,2,2],look:[40,9,-8]},
  {name:'03-from-south',at:FRONT,eye:[-30,3,42],look:[10,9,-8]},
  {name:'04-from-north',at:FRONT,eye:[-26,3,-42],look:[10,9,8]},
  {name:'05-aerial-west',at:FRONT,eye:[-120,75,10],look:[30,0,0]},
  {name:'06-aerial-south-east',at:FRONT,eye:[90,70,90],look:[0,0,-20]},
  {name:'07-entrance',at:FRONT,eye:[-13,1.7,3],look:[0,4,0]},
  {name:'08-asquith-side',at:[6330,-2140],eye:[12,6,-55],look:[0,8,10]},
];
const [base='http://127.0.0.1:5199',out='out',profile='desktop-balanced',only='']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const s=await openWaterfront(browser,base,profile,FRONT);
// Only the scene: no interface, no character and no memory marker.
await s.page.addStyleTag({content:'#app>*:not(#game){visibility:hidden!important}#app:after{display:none!important}'});
await s.page.evaluate(()=>{let scene=window.torontoGame.avatar.root;scene.visible=false;while(scene.parent)scene=scene.parent;scene.traverse(item=>{if(item.name.startsWith('memory:'))item.visible=false;});});
for(const v of VIEWS.filter(v=>!only||only.split(',').some(k=>v.name.startsWith(k)))){await shoot(s.page,v,join(out,v.name+'.png'));console.log(v.name);}
console.log('errors',s.errors.slice(0,3));
await browser.close();
