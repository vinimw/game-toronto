// Spec 0120: the sounds of the apartment, made from noise and decaying tones. No recording (only the balcony steps are one): each function returns the samples
// of one mono sound, always the same for the same seed. Pure code, so the tests and the review tool can listen to it without a browser.
import {seeded} from '../geo.js';

export const RATE=44100;
const TAU=Math.PI*2,samples=seconds=>Math.round(seconds*RATE);
const blank=seconds=>new Float32Array(samples(seconds));

// Adds decaying sines, as a struck object rings: [frequency, level, seconds to fade to a third].
function ring(out,at,modes,level=1){
  const from=samples(at);
  for(const [frequency,gain,decay] of modes){
    const n=Math.min(out.length-from,samples(decay*7)),step=TAU*frequency/RATE;
    for(let i=0;i<n;i++)out[from+i]+=Math.sin(step*i)*Math.exp(-i/(decay*RATE))*Math.min(1,i/40)*gain*level;
  }
}
// Noise through a band-pass filter. `shape(t)`: its level at t seconds from `at`.
function hiss(out,at,seconds,centre,q,shape,random){
  const w=TAU*centre/RATE,alpha=Math.sin(w)/(2*q),a0=1+alpha,b0=alpha/a0,a1=-2*Math.cos(w)/a0,a2=(1-alpha)/a0;
  const from=samples(at),n=Math.min(out.length-from,samples(seconds));let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<n;i++){const x=random()*2-1,y=b0*(x-x2)-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;out[from+i]+=y*shape(i/RATE);}
}
const burst=(attack,decay,level)=>t=>level*Math.min(1,t/attack)*Math.exp(-t/decay);
// A bubble: a short tone that climbs as it rises to the surface.
function bubble(out,at,frequency,seconds,level){
  const from=samples(at),n=Math.min(out.length-from,samples(seconds));let phase=0;
  for(let i=0;i<n;i++){const k=i/n;phase+=TAU*frequency*(1+k*.9)/RATE;out[from+i]+=Math.sin(phase)*Math.sin(Math.PI*k)**1.5*level;}
}
function level(out,peak){
  let top=0;for(const v of out)top=Math.max(top,Math.abs(v));
  if(top)for(let i=0;i<out.length;i++)out[i]*=peak/top;
  const tail=Math.min(out.length,samples(.012));for(let i=0;i<tail;i++)out[out.length-1-i]*=i/tail;
  return out;
}
// Makes [from, to] repeat without a click: what follows `to` is blended into what precedes it from the start of the loop.
function seamless(out,from,to,blend=.25){
  const a=samples(from),b=samples(to),n=samples(blend);
  for(let i=0;i<n;i++){const k=i/n;out[b-n+i]=out[b-n+i]*Math.cos(k*Math.PI/2)+out[a-n+i]*Math.sin(k*Math.PI/2);}
  return out.slice(0,b);
}

// A step: the heel, then the softer ball of the foot. Each floor has its own ring.
const FLOORS={
  wood:{modes:[[92,.8,.034],[168,.7,.026],[315,.45,.018],[640,.2,.01]],noise:[1500,.9,.011,.7],peak:.8},
  tile:{modes:[[150,.45,.018],[1180,.16,.012],[2350,.1,.008]],noise:[3400,.8,.007,.7],peak:.7},
};
export function step(floor,seed=1){
  const {modes,noise:[centre,q,decay,amount],peak}=FLOORS[floor],random=seeded(seed*97+floor.length),out=blank(.42),tune=.93+random()*.14,gap=.075+random()*.025;
  for(const [at,strength] of [[0,1],[gap,.42]]){
    ring(out,at,modes.map(([f,g,d])=>[f*tune*(at?1.12:1),g,d]),strength);
    hiss(out,at,.12,centre*tune,q,burst(.0015,decay,amount*strength*3),random);
  }
  hiss(out,.03,.14,2600,.7,burst(.03,.04,.05),random); // the sole brushing the floor
  return level(out,peak);
}

// Ding, dong: two chime bars, a third apart.
export function doorbell(){
  const out=blank(2.9),bar=f=>[[f,1,.62],[f*2.756,.32,.2],[f*5.404,.12,.07],[f*2,.1,.4]];
  ring(out,0,bar(659.3));ring(out,.62,bar(523.3),1.05);
  return level(out,.8);
}

// Spec 0193: ordering on the phone. Soft screen taps, as if typing the order, then a rising two-note "sent" chime.
export function phoneOrder(){
  const random=seeded(193),out=blank(1.75);
  let at=.04;
  for(let i=0;i<9;i++){
    const k=.7+random()*.4,pitch=1+(random()-.5)*.16;
    ring(out,at,[[1320*pitch,.5,.007],[2640*pitch,.2,.004],[190,.45,.012]],k);
    hiss(out,at,.025,3600,1.2,burst(.0004,.004,.5*k),random);
    at+=.085+random()*.07+(i===3?.12:0); // a short pause, as if thinking
  }
  ring(out,at+.12,[[1568,.55,.09],[3136,.12,.05]],.9); // the message goes out
  ring(out,at+.25,[[2093,.5,.16],[4186,.1,.07]],1);
  return level(out,.7);
}

// Cooking: a few cuts on the board, then the pan. The pan part repeats for as long as it takes.
export const COOK_LOOP=[1.6,6.1];
export function cooking(){
  const random=seeded(41),out=blank(6.5);
  for(let i=0;i<6;i++){const at=.04+i*.165+random()*.02,k=.8+random()*.3;ring(out,at,[[210,.5,.018],[480,.3,.012],[1900,.1,.006]],k*.85);hiss(out,at,.05,2900,1,burst(.001,.007,1.3*k),random);}
  let drift=.7;const wander=new Float32Array(70);for(let i=0;i<70;i++){drift+=((random()-.5)*.5+(.75-drift)*.25);wander[i]=Math.max(.4,Math.min(1.1,drift));}
  const swell=t=>{const p=t*10,i=Math.min(68,Math.floor(p)),m=wander[i]+(wander[i+1]-wander[i])*(p-i);return m*(1-Math.exp(-t/.05))*(1+1.1*Math.exp(-t/.35));};
  hiss(out,1.05,5.45,5200,.55,t=>.5*swell(t),random);hiss(out,1.05,5.45,2400,.8,t=>.16*swell(t),random);
  for(let t=1.1;t<6.45;t+=-Math.log(1-random())*.022){const loud=random()**3;hiss(out,t,.02,2200+random()*4800,2.5,burst(.0004,.0014+random()*.002,.5+loud*4),random);} // the oil crackles
  for(const at of [2.35,2.62,4.3,4.5,5.35]){ // the spatula against the pan
    ring(out,at,[[1240,.1,.05],[2870,.07,.035],[4410,.04,.02]],.8+random()*.5);hiss(out,at,.13,3300,1.4,t=>.35*Math.sin(Math.min(1,t/.13)*Math.PI),random);}
  const mixed=level(seamless(out,...COOK_LOOP),2.6);for(let i=0;i<mixed.length;i++)mixed[i]=Math.tanh(mixed[i]); // the loudest pops are rounded off
  return level(mixed,.6);
}
// Served: the plate on the table.
export function plate(){
  const out=blank(.9);
  for(const [at,k] of [[0,1],[.085,.45],[.14,.2]]){ring(out,at,[[1420,.5,.075],[2510,.4,.055],[3960,.25,.035],[230,.5,.02]],k);hiss(out,at,.03,4200,1,burst(.0006,.004,k),seeded(5));}
  return level(out,.5);
}

// Eating: the fork on the plate, then soft bites with the mouth closed, twice over.
export function eating(){
  const random=seeded(61),out=blank(3.2);
  const fork=(at,k)=>{ring(out,at,[[2140,.16,.045],[3380,.12,.03],[5120,.06,.02]],k);hiss(out,at,.03,4600,1.2,burst(.0005,.003,.5*k),random);};
  const chew=(at,k)=>{ // many small crumbs giving way, over a dull closing of the jaw
    hiss(out,at,.17,420,.8,t=>.9*k*Math.sin(Math.min(1,t/.17)*Math.PI)**2,random);
    for(let i=0;i<11;i++)hiss(out,at+random()*.12,.03,800+random()*1300,1.3,burst(.0015,.004+random()*.004,(.5+random())*k),random);
  };
  fork(.02,1);fork(.13,.55);
  [.5,.84,1.17].forEach((at,i)=>chew(at,1-i*.18));
  fork(1.62,.8);
  [2.05,2.38,2.7].forEach((at,i)=>chew(at,.95-i*.2));
  return level(out,.45);
}

// Coffee: the pump hums, water bubbles through and drips into the pot. The end of it repeats.
export const COFFEE_LOOP=[1.4,5.4];
export function coffee(){
  const random=seeded(12),out=blank(5.8);
  ring(out,.02,[[900,.25,.012],[1700,.15,.008]]); // the switch
  for(let i=samples(.15);i<out.length;i++){
    const t=i/RATE,on=1-Math.exp(-(t-.15)/.12),pulse=.75+.25*Math.sin(TAU*6*t);
    out[i]+=on*pulse*(.07*Math.sin(TAU*100*t)+.07*Math.sin(TAU*200*t+.6)+.05*Math.sin(TAU*300*t+1.1)+.025*Math.sin(TAU*500*t));
  }
  hiss(out,.2,5.6,900,.7,t=>.13*(1-Math.exp(-t/.4)),random);hiss(out,.9,4.9,3600,.6,t=>.075*(1-Math.exp(-t/.6)),random);
  for(let t=.7;t<5.7;t+=.03+random()*.1)bubble(out,t,240+random()*420,.035+random()*.05,.1+random()*.22);
  for(let t=1.1;t<5.7;t+=.11+random()*.16)bubble(out,t,950+random()*700,.022,.08+random()*.1); // drops
  return level(seamless(out,...COFFEE_LOOP),.55);
}
// Ready: the last of the water turns to steam, and the pot is empty.
export function coffeeDone(){
  const random=seeded(30),out=blank(1.5);
  hiss(out,0,1.5,3000,.6,t=>(t<.08?t/.08:Math.exp(-(t-.08)/.32))*(.7+.3*Math.sin(TAU*17*t)),random);
  for(let t=.02;t<.75;t+=.035+random()*.06)bubble(out,t,180+random()*260,.05,.35*(1-t));
  return level(out,.45);
}
// Drinking: two sips, each swallowed, and the cup back on the counter.
export function drinking(){
  const random=seeded(73),out=blank(2.9);
  const sip=(at,k)=>{
    const seconds=.42,rise=t=>Math.min(1,t/.1)*Math.min(1,(seconds-t)/.05),flutter=t=>.65+.35*Math.sin(TAU*(23+t*14)*t);
    hiss(out,at,seconds,1500,1.4,t=>k*rise(t)*flutter(t)*(1-t/seconds*.6),random);hiss(out,at,seconds,2900,1.6,t=>k*rise(t)*flutter(t)*(.25+t/seconds*.6),random); // it gets brighter as the lips close
    for(let i=0;i<5;i++)bubble(out,at+.06+random()*.3,500+random()*500,.03,.12*k);
    const gulp=at+seconds+.14;bubble(out,gulp,170,.09,.5*k);bubble(out,gulp+.1,240,.06,.32*k);hiss(out,gulp,.06,700,1,burst(.004,.012,.5*k),random);
  };
  sip(.03,.8);sip(1.12,.7);
  ring(out,2.25,[[310,.4,.022],[1650,.22,.035],[2780,.12,.025]],.7);hiss(out,2.25,.04,2400,1,burst(.0007,.005,.6),random);ring(out,2.33,[[330,.2,.02],[1700,.1,.03]],.5);
  return level(out,.45);
}
