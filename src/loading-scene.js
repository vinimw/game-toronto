// Spec 0107: the picture behind the loading screen. A 512 streetcar drives towards the player from
// the end of the street, as far as the measured progress. The street and the streetcar are two
// images placed in index.html, so the browser asks for them before any script; this file only adds
// the falling leaves, the tips and the progress. Everything moves with transform/opacity, so it
// keeps moving while the world is built on the main thread.
import {STEP,planRide,restAt,rideScale,rideSway,stateAt} from './loading-ride.js';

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

let root=null,car=null,body=null,calm=null;
let ride=null; // {states, progress, startedAt, animations}
let fraction=0,replan=0;
const PLAN_EVERY=200;
const now=()=>document.timeline.currentTime??performance.now();

// Plans the way from where the streetcar is now to the measured progress and starts it.
function drive(){
  clearTimeout(replan);replan=0;
  const style=getComputedStyle(root),from=Number(style.getPropertyValue('--from')),to=Number(style.getPropertyValue('--to'));
  const scale=x=>`scale(${rideScale(x,from,to).toFixed(5)})`;
  const startedAt=now();
  let state=ride?stateAt(ride.states,(startedAt-ride.startedAt)/1000):{...restAt(0),v:.03};
  if(calm.matches||fraction<state.x-.1)state=restAt(fraction); // a new load starts over
  for(const animation of ride?.animations??[])animation.cancel();
  car.style.transform=scale(state.x);
  if(calm.matches){ride=null;return;}
  const states=planRide(state,fraction),options={duration:(states.length-1)*STEP*1000,fill:'forwards'};
  const animations=[
    car.animate(states.map(({x})=>({transform:scale(x)})),options),
    body.animate(states.map(item=>{const {lift,roll}=rideSway(item);return {transform:`translateY(${lift.toFixed(3)}%) rotate(${roll.toFixed(3)}deg)`};}),options),
  ];
  // A fixed start leaves no gap between two plans.
  for(const animation of animations)animation.startTime=startedAt;
  ride={states,progress:fraction,startedAt,animations};
}
// Adds the moving details once. Safe to call again.
export function mountLoadingScene(){
  const host=document.getElementById('loading-scene');
  if(!host||root)return;
  root=document.getElementById('scene-transition');
  const mobile=matchMedia('(pointer: coarse)').matches;
  calm=matchMedia('(prefers-reduced-motion: reduce)');
  car=host.querySelector('.ls-car');body=host.querySelector('.ls-body');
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
  addEventListener('resize',()=>{if(!root.classList.contains('hidden'))drive();});
  paintLoadingScene(0);
}

// `fraction` is the measured progress (0 to 1).
export function paintLoadingScene(value){
  if(!root)return;
  fraction=Math.min(1,Math.max(0,value));
  root.style.setProperty('--p',fraction.toFixed(4));
  if(!ride||calm.matches)drive();
  // A big step is often followed by a long block of the main thread: plan it at once.
  else if(Math.abs(fraction-ride.progress)>.03)drive();
  else if(fraction!==ride.progress&&!replan)replan=setTimeout(drive,Math.max(0,PLAN_EVERY-(now()-ride.startedAt)));
}
