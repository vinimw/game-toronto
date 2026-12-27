// Spec 0120: plays the sounds of the apartment through the game's audio output (audio-output.js).
import {RATE,COFFEE_LOOP,COOK_LOOP,coffee,coffeeDone,cooking,doorbell,drinking,eating,phoneOrder,plate,step} from './home-sound-synth.js';
import {assetUrl} from '../asset-url.js';
import {STEP_CLIPS,STEP_CLIP_SECONDS,audioOutput,createStepClock,cutClips,loudness,toBuffer} from '../audio-output.js';

const VARIANTS=4,FLOORS=['wood','tile'],STEP_GAIN=.15;
let buffers=null; // kept between visits

// How loud and on which side something is, for a listener at `position` looking along `yaw` (the camera looks to -z at yaw 0).
export function placeSound([sx,sz],[x,z],yaw,{near=2.5,least=.12}={}){
  const dx=sx-x,dz=sz-z,distance=Math.hypot(dx,dz);
  return {gain:Math.max(least,1/(1+(distance/near)**2*.35)),pan:distance<.05?0:.6*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(distance,1.5)};
}

async function loadBalcony(){
  try{
    const response=await fetch(assetUrl('assets/home/balcony-steps.wav'));
    if(!response.ok)throw Error('HTTP '+response.status);
    buffers.steps.deck=cutClips(await response.arrayBuffer(),STEP_CLIPS,STEP_CLIP_SECONDS).map(({rate,data})=>toBuffer(data,rate));
  }catch(error){console.warn('The balcony keeps the steps of the tile floor:',error);}
}
function render(){
  const steps=Object.fromEntries(FLOORS.map(floor=>[floor,Array.from({length:VARIANTS},(_,i)=>toBuffer(step(floor,i+1),RATE))]));
  return {steps,...Object.fromEntries(Object.entries({doorbell,cooking,plate,eating,coffee,coffeeDone,drinking,phoneOrder}).map(([name,make])=>[name,toBuffer(make(),RATE)]))};
}

// `spots`: where each sound comes from, in world metres. `floorAt([x,z])`: 'wood', 'tile' or 'deck'.
export function createHomeSounds({spots,floorAt}){
  const audio=audioOutput();
  if(!audio)return null;
  buffers??=render();
  if(!buffers.steps.deck)void loadBalcony();
  const nextStep=createStepClock(),playing=new Set();
  let master=null,volume=0,work=null,lastStep=-1,listener=[0,0],yaw=0,played=[],closed=false;
  // The browser lets the page be heard, and this apartment has its volume control.
  const ready=()=>{
    if(closed||!audio.running)return false;
    if(!master){master=audio.context.createGain();master.gain.value=volume;master.connect(audio.context.destination);}
    return true;
  };
  function play(name,buffer,{at=null,gain=1,rate=1,loop=null,least,wait=0}={}){
    if(!ready())return null;
    const {context}=audio;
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
    const now=audio.context.currentTime;
    sound.amount.gain.cancelScheduledValues(now);sound.amount.gain.setValueAtTime(sound.amount.gain.value,now);sound.amount.gain.linearRampToValueAtTime(0,now+seconds);
    sound.source.stop(now+seconds);
  }
  return {
    get state(){return {context:audio.context?.state??'none',volume,working:work?.kind??null,playing:playing.size,played:[...played]};},
    setVolume(value){volume=loudness(value);if(master)master.gain.setTargetAtTime(volume,audio.context.currentTime,.03);},
    // What is being made now: 'stove', 'coffee' or null.
    setWork(kind){
      if((work?.kind??null)===kind)return;
      stop(work?.sound);work=null;
      if(kind)work={kind,sound:null};
    },
    // Something happened: 'stove' and 'coffee' are ready, 'order' is typed and sent on the phone, 'delivery' is at the door, 'eat' and 'drink' are her having it.
    done(kind){
      if(kind==='stove')play('plate',buffers.plate,{at:spots.table,gain:.7});
      else if(kind==='coffee')play('coffee-done',buffers.coffeeDone,{at:spots.coffee,gain:.8});
      else if(kind==='eat')play('eating',buffers.eating,{at:spots.table,gain:.6});
      else if(kind==='drink')play('drinking',buffers.drinking,{at:spots.coffee,gain:.6});
      else if(kind==='order')play('phone-order',buffers.phoneOrder,{gain:.8}); // typed on her own phone, so it is heard the same in every room
      else if(kind==='delivery')play('doorbell',buffers.doorbell,{at:spots.door,gain:.95,least:.55}); // heard in every room
    },
    update(dt,root,{yaw:facing,stride}){
      listener=[root.position.x,root.position.z];yaw=facing;
      if(work&&!work.sound)work.sound=work.kind==='stove'?play('cooking',buffers.cooking,{at:spots.stove,gain:.75,loop:COOK_LOOP}):play('coffee',buffers.coffee,{at:spots.coffee,gain:.8,loop:COFFEE_LOOP});
      if(master)for(const s of playing)if(s.at){const {gain,pan}=placeSound(s.at,listener,yaw,{least:s.least}),now=audio.context.currentTime;s.amount.gain.setTargetAtTime(s.gain*gain,now,.05);s.pan.pan.setTargetAtTime(pan,now,.05);}
      const wait=nextStep(stride,dt,audio.latency);
      if(wait===null)return;
      const floor=floorAt(listener),steps=buffers.steps[floor]??buffers.steps.tile;
      let i=Math.floor(Math.random()*steps.length);if(i===lastStep)i=(i+1)%steps.length;lastStep=i;
      play('step-'+floor,steps[i],{wait,gain:STEP_GAIN*(.85+Math.random()*.3),rate:.95+Math.random()*.1});
    },
    dispose(){
      for(const s of [...playing])stop(s,.12);
      closed=true;
      const last=master;master=null;if(last)setTimeout(()=>last.disconnect(),300);
    },
  };
}
