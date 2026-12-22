// Spec 0108: the picture behind the loading screen. A 512 streetcar drives towards the player from
// the end of the street, as far as the measured progress. The street and the streetcar are two
// images placed in index.html, so the browser asks for them before any script; this file only adds
// the falling leaves, the tips and the progress. Everything moves with transform/opacity, and
// the streetcar is drawn by a worker, so both keep moving while the world is built on the main thread.
import {AREA} from './loading-car.js';
import {restAt,rideScale,stepRide} from './loading-ride.js';

const LEAF='M12 2l2 4 2.4-1.2-.9 6 3.3-3.4.8 2.2 3-.5-1.4 4.4 1.3 1-5.3 4.3.6 2.1-4.6-.7.2 3.8h-.8l.2-3.8-4.6.7.6-2.1L3.5 14.5l1.3-1L3.4 9.1l3 .5.8-2.2 3.3 3.4-.9-6L12 6z';
const PETAL='M12 21C4 15 5 6 10 3l2 3 2-3c5 3 6 12-2 18z';

function leaves(count){
  const between=(low,high)=>low+Math.random()*(high-low);
  return Array.from({length:count},()=>{
    const seconds=between(8,17);
    return `<i class="ls-leaf" style="left:${between(4,118).toFixed(1)}%;--size:${between(12,30).toFixed(0)}px;--turn:${Math.random()<.5?-1:1};animation-duration:${seconds.toFixed(1)}s;animation-delay:-${between(0,seconds).toFixed(1)}s"><svg viewBox="0 0 24 24"><path class="leaf" d="${LEAF}"/><path class="petal" d="${PETAL}"/></svg></i>`;
  }).join('');
}

// Text between asterisks is highlighted.
export const loadingTips=mobile=>[
  mobile?'*Swipe* the scene to look around.':'Move the *mouse* to look around. *Scroll* to zoom.',
  mobile?'Tap the *arrow button* to switch to running.':'Hold *Shift* to run.',
  'The *512* streetcar runs along *St Clair Ave*. You can get on at a stop.',
  mobile?'Open the *map* and pick a place to get a walking route.':'Press *M* for the map, then pick a place to get a walking route.',
  'The gate on *Bloor St W* leads into *High Park*.',
  '*Subway stations* take you across the city in one trip.',
  'A *ferry* crosses the harbour to the *Toronto Islands*.',
];
function showTip(element,tip){
  element.replaceChildren(...tip.split('*').map((text,index)=>{
    if(index%2===0)return text;
    const mark=document.createElement('b');mark.textContent=text;return mark;
  }));
}

let root=null,car=null,calm=null,worker=null,fraction=0;
const range=()=>{
  const style=getComputedStyle(root);
  return {from:Number(style.getPropertyValue('--from')),to:Number(style.getPropertyValue('--to'))};
};

// Hands the streetcar to a worker. The image in the page stays until the worker has drawn its own.
function startCar(host){
  if(calm.matches||typeof HTMLCanvasElement.prototype.transferControlToOffscreen!=='function')return startCarHere();
  try{
    const [x,y,width,height]=AREA,picture=host.querySelector('.ls-picture'),shown=picture.clientWidth/1672*devicePixelRatio;
    const density=Math.min(1.5,Math.max(.6,shown));
    const canvas=document.createElement('canvas');
    canvas.className='ls-canvas';
    canvas.width=Math.round(width*density);canvas.height=Math.round(height*density);
    canvas.style.cssText=`left:${x/16.72}%;top:${y/9.41}%;width:${width/16.72}%;height:${height/9.41}%`;
    picture.append(canvas);
    worker=new Worker(new URL('./loading-car-worker.js',import.meta.url),{type:'module'});
    const giveUp=()=>{worker?.terminate();worker=null;canvas.remove();car.style.visibility='';startCarHere();};
    worker.onerror=giveUp;
    worker.onmessage=({data})=>{if(data==='ready')car.style.visibility='hidden';else giveUp();};
    const offscreen=canvas.transferControlToOffscreen();
    worker.postMessage({canvas:offscreen,density,range:range(),image:car.querySelector('img').src,progress:fraction},[offscreen]);
    // It rests while the character selection or the game is on screen.
    const app=document.getElementById('app');
    const watch=new MutationObserver(()=>worker?.postMessage({visible:!root.classList.contains('hidden')&&!app.inert}));
    watch.observe(root,{attributes:true,attributeFilter:['class']});
    watch.observe(app,{attributes:true,attributeFilter:['inert']});
    addEventListener('resize',()=>worker?.postMessage({range:range()}));
  }catch(error){console.warn('Loading streetcar worker unavailable:',error);worker=null;startCarHere();}
}
// Without a worker the image itself is moved, one frame at a time. It waits while the page is busy,
// and goes on from there.
let local=null;
function startCarHere(){
  local={state:restAt(fraction),aimed:fraction,previous:null};
  const place=()=>{const {from,to}=range();car.style.transform=`scale(${rideScale(local.state.x,from,to).toFixed(5)})`;};
  local.place=place;place();
  if(calm.matches)return;
  const tick=time=>{
    requestAnimationFrame(tick);
    if(root.classList.contains('hidden')){local.previous=null;return;}
    if(fraction<local.aimed-.02)local.state=restAt(fraction);
    local.aimed=fraction;
    local.state=stepRide(local.state,fraction,local.previous===null?0:(time-local.previous)/1000);
    local.previous=time;
    place();
  };
  requestAnimationFrame(tick);
}
// Adds the moving details once. Safe to call again.
export function mountLoadingScene(){
  const host=document.getElementById('loading-scene');
  if(!host||root)return;
  root=document.getElementById('scene-transition');
  const mobile=matchMedia('(pointer: coarse)').matches;
  calm=matchMedia('(prefers-reduced-motion: reduce)');
  car=host.querySelector('.ls-car');
  host.insertAdjacentHTML('beforeend',leaves(mobile?9:14));
  const tips=loadingTips(mobile),tip=document.getElementById('transition-tip');
  let index=Math.floor(Math.random()*tips.length);
  showTip(tip,tips[index]);
  setInterval(()=>{
    if(root.classList.contains('hidden')||document.hidden)return;
    index=(index+1)%tips.length;
    showTip(tip,tips[index]);
    if(!calm.matches)tip.animate([{opacity:0},{opacity:1}],{duration:500});
  },6000);
  startCar(host);
  paintLoadingScene(0);
}

// `value` is the measured progress (0 to 1).
export function paintLoadingScene(value){
  if(!root)return;
  fraction=Math.min(1,Math.max(0,value));
  root.style.setProperty('--p',fraction.toFixed(4));
  worker?.postMessage({progress:fraction});
  if(local&&calm.matches){local.state=restAt(fraction);local.place();}
}
