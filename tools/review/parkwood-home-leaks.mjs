// Spec 0118, revision 5: looks for gaps between the walls of the apartment. Renders the empty rooms from every spot where she or the camera
// can be, with the outside painted magenta and the windows closed, and lists where magenta shows through.
// Usage: node tools/review/parkwood-home-leaks.mjs [url of the dev server]
import {chromium} from 'playwright-core';

const [base='http://127.0.0.1:5173']=process.argv.slice(2);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage();page.on('pageerror',e=>console.log('PAGE ERROR',e.message));
await page.route('**/leaks.html',r=>r.fulfill({contentType:'text/html',body:'<script type="module" src="/tools/review/parkwood-home-leaks-page.js"></script>'}));
await page.goto(new URL('/leaks.html',base).href,{waitUntil:'commit'});
await page.waitForFunction(()=>window.result,null,{timeout:150000});
const {spots,bad,leaks}=await page.evaluate(()=>window.result);
console.log(`${bad} of ${spots} spots see through a wall`);
for(const [where,{pixels,from}] of leaks.slice(0,45))console.log(String(pixels).padStart(6),where,'seen from',from.join(', '));
if(bad)process.exitCode=1;
await browser.close();
