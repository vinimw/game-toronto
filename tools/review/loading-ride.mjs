// Spec 0108: what the loading streetcar really does on screen during a load: frame gaps and size steps.
// node tools/review/loading-ride.mjs <url> [chrome path] [headed]
import {createRequire} from 'node:module';
const require=createRequire(process.cwd()+'/');
let chromium;try{({chromium}=require('playwright-core'));}catch{({chromium}=require('playwright'));}
const [url,exe,mode='headless']=process.argv.slice(2);
const b=await chromium.launch({headless:mode==='headless',executablePath:exe||undefined,args:exe?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:960,height:540}});
await p.addInitScript(()=>{
  window.L=[];window.P=[];
  new PerformanceObserver(l=>{for(const e of l.getEntries())L.push([performance.timeOrigin+e.startTime,e.duration]);}).observe({type:'longtask',buffered:true});
  addEventListener('DOMContentLoaded',()=>{
    const s=document.createElement('style');s.textContent='.ls-leaf,.ls-street,.ls-dusk,.ls-lamp,.ls-beacon,.loading-brand,.ls-shine,.ls-headlight{visibility:hidden!important}.transition-content{opacity:0!important}#loading-scene{background:#000!important}';document.head.append(s);
    const t=document.getElementById('scene-transition');let last='';
    new MutationObserver(()=>{const v=t.style.getPropertyValue('--p')+(t.classList.contains('hidden')?' hidden':'')+' '+document.getElementById('transition-stage').textContent;if(v!==last){last=v;P.push([Date.now(),v]);}}).observe(t,{attributes:true,subtree:true,childList:true,characterData:true});
  });
});
const c=await p.context().newCDPSession(p),F=[];
c.on('Page.screencastFrame',f=>{F.push([f.metadata.timestamp*1000,f.data]);c.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
await c.send('Page.startScreencast',{format:'jpeg',quality:60,maxWidth:960,maxHeight:540});
await p.goto(url);
await p.waitForFunction(()=>document.getElementById('scene-transition').classList.contains('hidden'),null,{timeout:90000,polling:500}).catch(()=>console.log('timeout'));
await c.send('Page.stopScreencast');
const {L,P}=await p.evaluate(()=>({L,P}));
const q=await b.newPage();await q.setContent('<canvas width=960 height=540>');
const W=[];
for(let i=0;i<F.length;i+=40)W.push(...await q.evaluate(async list=>{const x=document.querySelector('canvas').getContext('2d',{willReadFrequently:true}),out=[];
  for(const d of list){const im=new Image();im.src='data:image/jpeg;base64,'+d;await im.decode();x.drawImage(im,0,0,960,540);const a=x.getImageData(0,0,960,540).data;let lo=1e9,hi=-1;for(let k=0;k<a.length;k+=4)if(a[k]>70||a[k+1]>70){const n=(k/4)%960;if(n<lo)lo=n;if(n>hi)hi=n;}out.push(hi<0?0:hi-lo+1);}return out;},F.slice(i,i+40).map(f=>f[1])));
const t0=P[0]?.[0]??F[0][0],s=t=>((t-t0)/1000).toFixed(2);
console.log('progress');for(const [t,v] of P.filter((x,i)=>!i||x[1].split(' ')[0]!==P[i-1][1].split(' ')[0]))console.log(' ',s(t),v);
console.log('main thread blocks >150ms');for(const [t,d] of L.filter(x=>x[1]>150))console.log(' ',s(t),(d/1000).toFixed(2)+'s');
console.log('frames',F.length,'gaps >120ms on screen (from,to,seconds,width before,after)');
for(let i=1;i<F.length;i++){const g=F[i][0]-F[i-1][0];if(W[i-1]&&(g>120))console.log(' ',s(F[i-1][0]),s(F[i][0]),(g/1000).toFixed(2),W[i-1],W[i]);}
console.log('largest size steps between two frames');
F.map((f,i)=>i&&W[i-1]&&W[i]?[W[i]/W[i-1]-1,s(f[0]),W[i-1],W[i]]:[0]).sort((a,b)=>b[0]-a[0]).slice(0,6).forEach(x=>console.log(' ',(x[0]*100).toFixed(1)+'%',x.slice(1).join(' ')));
console.log('size over time');let z=-9;for(let i=0;i<F.length;i++){const t=+s(F[i][0]);if(t-z>=.4){z=t;process.stdout.write(t.toFixed(1)+':'+W[i]+' ');}}console.log();
await b.close();
