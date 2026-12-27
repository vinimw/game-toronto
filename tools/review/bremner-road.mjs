// Spec 0205: stills of Bremner Blvd where the road, kerb, sidewalk and low wall meet.
//   node tools/review/bremner-road.mjs <base-url> <out-dir> [profile]
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openWaterfront,settle,shoot} from './waterfront-views.mjs';

const AT=[6169,1329];
export const VIEWS=[
  {name:'01-northeast',at:AT,eye:[-9,1.7,9],look:[0,1,0]},
  {name:'02-northeast-low',at:AT,eye:[-5,1.0,5],look:[0,0.6,0]},
  {name:'03-aerial',at:AT,eye:[-12,30,22],look:[0,0,0]},
  {name:'04-aerial-wide',at:AT,eye:[-40,90,70],look:[0,0,0]},
  {name:'08-player-view',at:AT,eye:[-5,2.4,6],look:[9,.8,-9]},
  {name:'05-wall-top',at:[6180,1325],eye:[0,22,3],look:[0,0,0]},
  {name:'06-east-top',at:[6212,1306],eye:[0,22,3],look:[0,0,0]},
  {name:'07-west-top',at:[6150,1333],eye:[0,22,3],look:[0,0,0]},
];
const [base='http://127.0.0.1:5391',out='out',profile='desktop-balanced']=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const s=await openWaterfront(browser,base,profile,AT);
await settle(s.page);
await s.page.addStyleTag({content:'#app>*:not(#game){visibility:hidden!important}#app:after{display:none!important}'});
for(const v of VIEWS){await shoot(s.page,v,join(out,v.name+'.png'));console.log(v.name);}
console.log('errors',s.errors.slice(0,3));
await browser.close();
