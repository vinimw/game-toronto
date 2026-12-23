// Specs 0120 and 0121: the one Web Audio output of the game, shared by the streets and the apartment (a browser allows few of them).
// A browser only lets a page make sound after the first key, click or touch; until then `running` is false and nothing is played.
let output=null;
export function audioOutput(){
  if(typeof AudioContext==='undefined'||typeof AudioBuffer==='undefined')return null;
  if(output)return output;
  let context=null;
  const resume=()=>{if(context.state!=='running')void context.resume().catch(()=>{});};
  const unlock=()=>{
    if(document.hidden)return;
    try{context??=new AudioContext({latencyHint:'interactive'});resume();}
    catch(error){console.warn('Sound is not available:',error);}
  };
  for(const type of ['pointerup','touchend','keydown'])addEventListener(type,unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(!context)return;if(document.hidden)void context.suspend();else resume();});
  if(navigator.userActivation?.hasBeenActive)unlock();
  return output={
    get context(){return context;},
    get running(){return context?.state==='running';},
    // Seconds between asking for a sound and hearing it.
    get latency(){return Math.min(.3,context?.outputLatency||context?.baseLatency||0);},
  };
}
// How loud a slider at `value` (0 to 1) is: the ear needs more than half to hear half.
export const loudness=value=>Math.max(0,Math.min(1,value))**1.5;
export const toBuffer=(data,sampleRate)=>{const b=new AudioBuffer({length:data.length,sampleRate,numberOfChannels:1});b.copyToChannel(data,0);return b;};
// The steps of a 16-bit mono WAV that holds `count` of them, one after the other, `seconds` each.
export function cutClips(file,count,seconds){
  const rate=new DataView(file).getUint32(24,true),pcm=new Int16Array(file,44),length=Math.round(seconds*rate);
  if(pcm.length<length*count)throw Error('The steps are incomplete');
  return Array.from({length:count},(_,n)=>({rate,data:Float32Array.from(pcm.subarray(n*length,(n+1)*length),v=>v/32768)}));
}
// The five steps of the balcony (spec 0120), cut from a CC0 recording (docs/art/asset-licenses.md); the streets walk on them too.
export const STEP_CLIPS=5,STEP_CLIP_SECONDS=.16;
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
