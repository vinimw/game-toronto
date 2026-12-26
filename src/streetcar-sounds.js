// Spec 0173: the streetcar's own sounds, made with the Web Audio API (no files to download): the electric whine of the motor that rises with
// speed over a low rumble of the wheels, and the doors (a hiss of air, a thunk, and the warning beeps before they close).
// The cars of both lines (St Clair and Spadina) are heard when near her; aboard, the car she rides is heard from inside.
import {audioOutput,loudness} from './audio-output.js';

export const CRUISE=28;   // m/s: the speed at which the whine reaches its top pitch
export const HEARD=110;   // metres: a car further than this makes no sound
export const VOICES=3;    // motors sounding at once (the nearest cars)
export const GAINS={motor:.075,rumble:.2,door:.34,aboard:.7};

const clamp01=v=>Math.max(0,Math.min(1,v));
// The pitch of the motor's whine (Hz) at speed `v`: a drive that climbs while the car picks up speed.
export const motorPitch=v=>110+clamp01(v/CRUISE)*330;
// How loud a car is from `distance` metres (1 right beside it, fading to 0 at HEARD); `aboard` is inside the car.
export function carLoudness(distance,aboard=false){
  if(aboard)return GAINS.aboard;
  const near=1/(1+(distance/14)**2),edge=clamp01((HEARD-distance)/30);
  return near*edge;
}
// How much of the motor's whine and rumble there is at speed `v`: nothing when it stands, the rumble comes in first.
export const motorLevel=v=>({whine:clamp01((v-.4)/6)**1.2*(.35+.65*clamp01(v/CRUISE)),rumble:clamp01(v/9)});
// What a car does with its doors between two frames: 'open' when they start to open, 'close' when they start to close, else null.
export const doorCue=(before,now)=>now===before?null:now==='opening'?'open':now==='closing'?'close':null;

export function createStreetcarSounds(){
  const audio=audioOutput();
  if(!audio)return null;
  let master=null,voices=null,noise=null,level=0,states=new Map(),near=[];
  const makeNoise=()=>{ // one second of white noise, and a brown one that repeats without a seam
    const {context}=audio,white=context.createBuffer(1,context.sampleRate,context.sampleRate),brown=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
    const w=white.getChannelData(0),b=brown.getChannelData(0);let last=0;
    for(let i=0;i<w.length;i++)w[i]=Math.random()*2-1;
    for(let i=0;i<b.length;i++){last=(last+.02*(Math.random()*2-1))/1.02;b[i]=last*3.5;}
    return {white,brown};
  };
  const build=()=>{
    const {context}=audio;
    master=context.createGain();master.gain.value=level;master.connect(context.destination);
    noise=makeNoise();
    voices=Array.from({length:VOICES},()=>{
      const saw=context.createOscillator(),tri=context.createOscillator(),tone=context.createGain(),cut=context.createBiquadFilter(),whine=context.createGain();
      saw.type='sawtooth';tri.type='triangle';tone.gain.value=.55;cut.type='lowpass';cut.Q.value=3;whine.gain.value=0;
      saw.connect(cut);tri.connect(tone).connect(cut);cut.connect(whine).connect(master);saw.start();tri.start();
      const rumble=context.createBufferSource(),low=context.createBiquadFilter(),rumbleGain=context.createGain();
      rumble.buffer=noise.brown;rumble.loop=true;low.type='lowpass';low.frequency.value=160;rumbleGain.gain.value=0;
      rumble.connect(low).connect(rumbleGain).connect(master);rumble.start();
      return {saw,tri,cut,whine,rumbleGain};
    });
  };
  const glide=(param,value,seconds=.12)=>param.setTargetAtTime(value,audio.context.currentTime,seconds);
  // A burst of air: filtered noise with a quick attack and a longer fade.
  function hiss(gain,seconds,from,to,wait=0){
    const {context}=audio,t=context.currentTime+wait,source=context.createBufferSource(),band=context.createBiquadFilter(),amount=context.createGain();
    source.buffer=noise.white;band.type='bandpass';band.Q.value=.8;band.frequency.setValueAtTime(from,t);band.frequency.exponentialRampToValueAtTime(to,t+seconds);
    amount.gain.setValueAtTime(0,t);amount.gain.linearRampToValueAtTime(gain,t+.03);amount.gain.exponentialRampToValueAtTime(.001,t+seconds);
    source.connect(band).connect(amount).connect(master);source.start(t,Math.random()*.4,seconds+.05);
  }
  const thunk=(gain,wait=0)=>{ // the door reaching its end: a short low knock
    const {context}=audio,t=context.currentTime+wait,osc=context.createOscillator(),amount=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(120,t);osc.frequency.exponentialRampToValueAtTime(48,t+.14);
    amount.gain.setValueAtTime(gain,t);amount.gain.exponentialRampToValueAtTime(.001,t+.16);
    osc.connect(amount).connect(master);osc.start(t);osc.stop(t+.2);
  };
  const beep=(gain,wait)=>{ // the warning tone before the doors close
    const {context}=audio,t=context.currentTime+wait,osc=context.createOscillator(),amount=context.createGain();
    osc.type='square';osc.frequency.value=1040;
    amount.gain.setValueAtTime(0,t);amount.gain.linearRampToValueAtTime(gain*.16,t+.01);amount.gain.setValueAtTime(gain*.16,t+.11);amount.gain.linearRampToValueAtTime(0,t+.13);
    const soft=context.createBiquadFilter();soft.type='lowpass';soft.frequency.value=2600;
    osc.connect(amount).connect(soft).connect(master);osc.start(t);osc.stop(t+.16);
  };
  const doors=(cue,gain)=>{
    if(cue==='open'){hiss(gain*.9,.55,3200,1400);thunk(gain*.7,.5);}
    else{beep(gain,0);beep(gain,.22);beep(gain,.44);hiss(gain*.8,.5,2600,1200,.62);thunk(gain,1.05);}
  };
  return {
    get state(){return {context:audio.context?.state??'none',level,heard:near.map(n=>({id:n.id,v:+n.v.toFixed(1),distance:Math.round(n.distance)}))};},
    setVolume(sound){level=loudness(sound);if(master)glide(master.gain,level,.03);},
    // Once per frame. `services`: the streetcar services of the scene; `position`: [x, z] of the avatar; `aboard`: the car she rides, or null.
    update(dt,{services=[],position=null,aboard=null,active=true}={}){
      if(!audio.running)return;
      if(!master){if(!level)return;build();}
      const candidates=[],seen=new Set();
      if(active&&position)services.forEach((service,index)=>{
        if(!service)return;
        for(const car of service.sim.cars){
          const key=index+':'+car.id,ridden=car===aboard;seen.add(key);
          const before=states.get(key);states.set(key,car.state);
          if(car.hidden)continue;
          const p=service.line.route.at(car.s),distance=ridden?0:Math.hypot(p.x-position[0],p.z-position[1]);
          if(distance>=HEARD)continue;
          candidates.push({id:key,v:car.v,distance,ridden});
          const cue=before===undefined?null:doorCue(before,car.state);
          if(cue&&level)doors(cue,GAINS.door*carLoudness(distance,ridden));
        }
      });
      for(const key of states.keys())if(!seen.has(key))states.delete(key);
      near=candidates.sort((a,b)=>a.distance-b.distance).slice(0,VOICES);
      voices.forEach((voice,i)=>{
        const car=near[i],m=car?motorLevel(car.v):{whine:0,rumble:0},loud=car?carLoudness(car.distance,car.ridden):0;
        if(car){
          glide(voice.saw.frequency,motorPitch(car.v),.15);glide(voice.tri.frequency,motorPitch(car.v)*2,.15);
          glide(voice.cut.frequency,(car.ridden?700:1300)+car.v*40,.2);
        }
        glide(voice.whine.gain,GAINS.motor*m.whine*loud,.15);
        glide(voice.rumbleGain.gain,GAINS.rumble*m.rumble*loud*(car?.ridden?1.4:1),.25);
      });
    },
  };
}
