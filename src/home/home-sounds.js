// Spec 0120: plays the sounds of the apartment with Web Audio. The browser only lets a page make sound after the first key, click or touch;
// until then everything is silent and nothing is queued.
import {RATE,COFFEE_LOOP,COOK_LOOP,coffee,coffeeDone,cooking,doorbell,drinking,eating,plate,step} from './home-sound-synth.js';
import {assetUrl} from '../asset-url.js';

// The balcony uses five steps cut from a CC0 recording (docs/art/asset-licenses.md), one after the other in a 16-bit mono WAV.
export const STEP_CLIPS=5,STEP_CLIP_SECONDS=.16;
const VARIANTS=4,FLOORS=['wood','tile'],STEP_GAIN=.15;
let context=null,buffers=null; // kept between visits: a browser allows few contexts

// When the next foot lands. `stride` is {phase, rate} of the walk being shown: a foot lands each time `phase` passes 0 and .5. Audio takes
// `latency` seconds to reach the ears, so a step is booked before the foot is down. Returns the seconds to wait, once per step, or null.
export function createStepClock({ahead=.05,picture=.02}={}){ // `picture`: a frame also takes a moment to reach the screen
  let last=null,booked=false;
  return (stride,dt,latency=0)=>{
    if(!stride||!(stride.rate>0)){last=null;return null;}
    const {phase,rate}=stride,half=Math.floor(phase*2)%2;
    let landed=false;
    if(!last)booked=false;
    else if(half!==last.half){
      landed=!booked&&(phase-last.phase+1)%1<=rate*dt*2+.05; // passed between two frames; a jump to another clip is not a step
      booked=false;
    }
    last={phase,half};
    if(landed)return 0;
    if(booked)return null;
    const wait=(.5-phase%.5)/rate+picture-latency;
    if(wait>Math.max(ahead,dt*1.5))return null;
    booked=true;return Math.max(0,wait);
  };
}
// How loud and on which side something is, for a listener at `position` looking along `yaw` (the camera looks to -z at yaw 0).
export function placeSound([sx,sz],[x,z],yaw,{near=2.5,least=.12}={}){
  const dx=sx-x,dz=sz-z,distance=Math.hypot(dx,dz);
  return {gain:Math.max(least,1/(1+(distance/near)**2*.35)),pan:distance<.05?0:.6*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(distance,1.5)};
}

const toBuffer=(data,sampleRate=RATE)=>{const b=new AudioBuffer({length:data.length,sampleRate,numberOfChannels:1});b.copyToChannel(data,0);return b;};
// The steps inside the balcony file, as samples.
export function cutSteps(file){
  const rate=new DataView(file).getUint32(24,true),pcm=new Int16Array(file,44),length=Math.round(STEP_CLIP_SECONDS*rate);
  if(pcm.length<length*STEP_CLIPS)throw Error('The balcony steps are incomplete');
  return Array.from({length:STEP_CLIPS},(_,n)=>({rate,data:Float32Array.from(pcm.subarray(n*length,(n+1)*length),v=>v/32768)}));
}
async function loadBalcony(){
  try{
    const response=await fetch(assetUrl('assets/home/balcony-steps.wav'));
    if(!response.ok)throw Error('HTTP '+response.status);
    buffers.steps.deck=cutSteps(await response.arrayBuffer()).map(({rate,data})=>toBuffer(data,rate));
  }catch(error){console.warn('The balcony keeps the steps of the tile floor:',error);}
}
function render(){
  const steps=Object.fromEntries(FLOORS.map(floor=>[floor,Array.from({length:VARIANTS},(_,i)=>toBuffer(step(floor,i+1)))]));
  return {steps,...Object.fromEntries(Object.entries({doorbell,cooking,plate,eating,coffee,coffeeDone,drinking}).map(([name,make])=>[name,toBuffer(make())]))};
}

// `spots`: where each sound comes from, in world metres. `floorAt([x,z])`: 'wood', 'tile' or 'deck'.
export function createHomeSounds({spots,floorAt}){
  if(typeof AudioContext==='undefined'||typeof AudioBuffer==='undefined')return null;
  buffers??=render();
  if(!buffers.steps.deck)void loadBalcony();
  const nextStep=createStepClock(),playing=new Set();
  let master=null,volume=0,work=null,lastStep=-1,listener=[0,0],yaw=0,played=[];
  const unlock=()=>{
    if(document.hidden)return;
    try{
      context??=new AudioContext({latencyHint:'interactive'});
      if(!master){master=context.createGain();master.gain.value=volume;master.connect(context.destination);}
      if(context.state!=='running')void context.resume().catch(()=>{});
    }catch(error){console.warn('Sound is not available:',error);}
  };
  const onHidden=()=>{if(!context)return;if(document.hidden)void context.suspend();else void context.resume().catch(()=>{});};
  const gestures=['pointerup','touchend','keydown'];
  for(const type of gestures)addEventListener(type,unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',onHidden);
  if(navigator.userActivation?.hasBeenActive)unlock();

  function play(name,buffer,{at=null,gain=1,rate=1,loop=null,least,wait=0}={}){
    if(!master||context.state!=='running')return null;
    const source=context.createBufferSource(),amount=context.createGain(),pan=context.createStereoPanner();
    source.buffer=buffer;source.playbackRate.value=rate;
    if(loop){source.loop=true;[source.loopStart,source.loopEnd]=loop;}
    source.connect(amount).connect(pan).connect(master);
    const sound={source,amount,pan,at,gain,least};
    const {gain:g,pan:p}=at?placeSound(at,listener,yaw,{least}):{gain:1,pan:0};
    amount.gain.value=gain*g;pan.pan.value=p;
    playing.add(sound);source.onended=()=>{playing.delete(sound);pan.disconnect();};source.start(wait?context.currentTime+wait:0);
    played.push(name);if(played.length>40)played.shift();
    return sound;
  }
  function stop(sound,seconds=.2){
    if(!sound||!playing.delete(sound))return;
    const now=context.currentTime;
    sound.amount.gain.cancelScheduledValues(now);sound.amount.gain.setValueAtTime(sound.amount.gain.value,now);sound.amount.gain.linearRampToValueAtTime(0,now+seconds);
    sound.source.stop(now+seconds);
  }
  return {
    get state(){return {context:context?.state??'none',volume,working:work?.kind??null,playing:playing.size,played:[...played]};},
    setVolume(value){volume=Math.max(0,Math.min(1,value))**1.5;if(master)master.gain.setTargetAtTime(volume,context.currentTime,.03);},
    // What is being made now: 'stove', 'coffee' or null.
    setWork(kind){
      if((work?.kind??null)===kind)return;
      stop(work?.sound);work=null;
      if(kind)work={kind,sound:null};
    },
    // Something happened: 'stove' and 'coffee' are ready, 'delivery' is at the door, 'eat' and 'drink' are her having it.
    done(kind){
      if(kind==='stove')play('plate',buffers.plate,{at:spots.table,gain:.7});
      else if(kind==='coffee')play('coffee-done',buffers.coffeeDone,{at:spots.coffee,gain:.8});
      else if(kind==='eat')play('eating',buffers.eating,{at:spots.table,gain:.6});
      else if(kind==='drink')play('drinking',buffers.drinking,{at:spots.coffee,gain:.6});
      else if(kind==='delivery')play('doorbell',buffers.doorbell,{at:spots.door,gain:.95,least:.55}); // heard in every room
    },
    update(dt,root,{yaw:facing,stride}){
      listener=[root.position.x,root.position.z];yaw=facing;
      if(work&&!work.sound)work.sound=work.kind==='stove'?play('cooking',buffers.cooking,{at:spots.stove,gain:.75,loop:COOK_LOOP}):play('coffee',buffers.coffee,{at:spots.coffee,gain:.8,loop:COFFEE_LOOP});
      if(master)for(const s of playing)if(s.at){const {gain,pan}=placeSound(s.at,listener,yaw,{least:s.least});s.amount.gain.setTargetAtTime(s.gain*gain,context.currentTime,.05);s.pan.pan.setTargetAtTime(pan,context.currentTime,.05);}
      const wait=nextStep(stride,dt,Math.min(.3,context?.outputLatency||context?.baseLatency||0));
      if(wait===null)return;
      const floor=floorAt(listener),steps=buffers.steps[floor]??buffers.steps.tile;
      let i=Math.floor(Math.random()*steps.length);if(i===lastStep)i=(i+1)%steps.length;lastStep=i;
      play('step-'+floor,steps[i],{wait,gain:STEP_GAIN*(.85+Math.random()*.3),rate:.95+Math.random()*.1});
    },
    dispose(){
      for(const s of [...playing])stop(s,.12);
      for(const type of gestures)removeEventListener(type,unlock,{capture:true});
      document.removeEventListener('visibilitychange',onHidden);
      const last=master;master=null;if(last)setTimeout(()=>last.disconnect(),300);
    },
  };
}
