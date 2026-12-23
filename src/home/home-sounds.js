// Spec 0120: plays the sounds of the apartment with Web Audio. The browser only lets a page make sound after the first key, click or touch;
// until then everything is silent and nothing is queued.
import {RATE,COFFEE_LOOP,COOK_LOOP,coffee,coffeeDone,cooking,doorbell,plate,step} from './home-sound-synth.js';

const VARIANTS=4,FLOORS=['wood','tile','deck'];
let context=null,buffers=null; // kept between visits: a browser allows few contexts

// Which feet have just landed. Each foot is {ahead, height}: metres in front of the body and above its floor. A foot that has reached the
// front of its swing lands when it comes down to where it stands (or `patience` seconds later, on a floor that is not level).
export function createFootfalls({reach=.07,contact=.035,patience=.18}={}){
  let feet=[];
  return (now,moving,dt)=>{
    if(!moving||now.length!==feet.length){feet=now.map((f,i)=>({at:f.ahead,low:f.ahead,floor:Math.min(f.height,feet[i]?.floor??Infinity),rising:false,due:null}));return [];}
    const landed=[];
    now.forEach(({ahead,height},i)=>{
      const foot=feet[i];foot.floor=Math.min(foot.floor,height);
      if(ahead>foot.at+1e-4)foot.rising=true;
      else if(ahead<foot.at-1e-4){
        if(foot.rising&&foot.at-foot.low>reach)foot.due=0;
        foot.rising=false;foot.low=ahead;
      }
      foot.at=ahead;
      if(foot.due!==null){if(height-foot.floor<=contact||foot.due>=patience){landed.push(i);foot.due=null;}else foot.due+=dt;}
    });
    return landed;
  };
}
// How loud and on which side something is, for a listener at `position` looking along `yaw` (the camera looks to -z at yaw 0).
export function placeSound([sx,sz],[x,z],yaw,{near=2.5,least=.12}={}){
  const dx=sx-x,dz=sz-z,distance=Math.hypot(dx,dz);
  return {gain:Math.max(least,1/(1+(distance/near)**2*.35)),pan:distance<.05?0:.6*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(distance,1.5)};
}

const toBuffer=data=>{const b=new AudioBuffer({length:data.length,sampleRate:RATE,numberOfChannels:1});b.copyToChannel(data,0);return b;};
function render(){
  const steps=Object.fromEntries(FLOORS.map(floor=>[floor,Array.from({length:VARIANTS},(_,i)=>toBuffer(step(floor,i+1)))]));
  return {steps,...Object.fromEntries(Object.entries({doorbell,cooking,plate,coffee,coffeeDone}).map(([name,make])=>[name,toBuffer(make())]))};
}

// `spots`: where each sound comes from, in world metres. `floorAt([x,z])`: 'wood', 'tile' or 'deck'.
export function createHomeSounds({spots,floorAt}){
  if(typeof AudioContext==='undefined'||typeof AudioBuffer==='undefined')return null;
  buffers??=render();
  const falls=createFootfalls(),playing=new Set();
  let master=null,volume=0,work=null,lastStep=-1,listener=[0,0],yaw=0,feet=null,sinceStep=0,played=[];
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

  function play(name,buffer,{at=null,gain=1,rate=1,loop=null,least}={}){
    if(!master||context.state!=='running')return null;
    const source=context.createBufferSource(),amount=context.createGain(),pan=context.createStereoPanner();
    source.buffer=buffer;source.playbackRate.value=rate;
    if(loop){source.loop=true;[source.loopStart,source.loopEnd]=loop;}
    source.connect(amount).connect(pan).connect(master);
    const sound={source,amount,pan,at,gain,least};
    const {gain:g,pan:p}=at?placeSound(at,listener,yaw,{least}):{gain:1,pan:0};
    amount.gain.value=gain*g;pan.pan.value=p;
    playing.add(sound);source.onended=()=>{playing.delete(sound);pan.disconnect();};source.start();
    played.push(name);if(played.length>40)played.shift();
    return sound;
  }
  function stop(sound,seconds=.2){
    if(!sound||!playing.delete(sound))return;
    const now=context.currentTime;
    sound.amount.gain.cancelScheduledValues(now);sound.amount.gain.setValueAtTime(sound.amount.gain.value,now);sound.amount.gain.linearRampToValueAtTime(0,now+seconds);
    sound.source.stop(now+seconds);
  }
  // The feet of whichever character she plays: both rigs name their ankle bones "foot".
  function findFeet(root){
    const found=[];root.traverse(o=>{if(o.isBone&&/foot/i.test(o.name)&&!/toe|end/i.test(o.name))found.push(o);});
    return found.length===2?found:[];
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
    done(kind){
      if(kind==='stove')play('plate',buffers.plate,{at:spots.table,gain:.7});
      else if(kind==='coffee')play('coffee-done',buffers.coffeeDone,{at:spots.coffee,gain:.8});
      else if(kind==='delivery')play('doorbell',buffers.doorbell,{at:spots.door,gain:.95,least:.55}); // heard in every room
    },
    update(dt,root,{yaw:facing,moving}){
      listener=[root.position.x,root.position.z];yaw=facing;
      if(work&&!work.sound)work.sound=work.kind==='stove'?play('cooking',buffers.cooking,{at:spots.stove,gain:.75,loop:COOK_LOOP}):play('coffee',buffers.coffee,{at:spots.coffee,gain:.8,loop:COFFEE_LOOP});
      if(master)for(const s of playing)if(s.at){const {gain,pan}=placeSound(s.at,listener,yaw,{least:s.least});s.amount.gain.setTargetAtTime(s.gain*gain,context.currentTime,.05);s.pan.pan.setTargetAtTime(pan,context.currentTime,.05);}
      if(!feet?.length||!feet[0].parent)feet=findFeet(root);
      sinceStep+=dt;
      let landed;
      if(feet.length){
        const sin=Math.sin(root.rotation.y),cos=Math.cos(root.rotation.y);
        landed=falls(feet.map(f=>{const m=f.matrixWorld.elements;return {ahead:(m[12]-root.position.x)*sin+(m[14]-root.position.z)*cos,height:m[13]-root.position.y};}),moving,dt).length>0;
      }else landed=moving&&sinceStep>.5;
      if(!landed||sinceStep<.16)return;
      sinceStep=0;
      let i=Math.floor(Math.random()*VARIANTS);if(i===lastStep)i=(i+1)%VARIANTS;lastStep=i;
      const floor=floorAt(listener);play('step-'+floor,buffers.steps[floor][i],{gain:.3+Math.random()*.08,rate:.95+Math.random()*.1});
    },
    dispose(){
      for(const s of [...playing])stop(s,.12);
      for(const type of gestures)removeEventListener(type,unlock,{capture:true});
      document.removeEventListener('visibilitychange',onHidden);
      const last=master;master=null;if(last)setTimeout(()=>last.disconnect(),300);
    },
  };
}
