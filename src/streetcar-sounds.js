// Spec 0173: the streetcar's own sounds, made with the Web Audio API (no files to download): the electric drone of the motor that climbs with
// speed over the rumble of the wheels, the bell as it slows into a stop, and the doors (a hiss of air, a thunk, the warning chime before they close).
// The cars of both lines (St Clair and Spadina) are heard when near her; aboard, the car she rides is heard from inside.
import {audioOutput,loudness} from './audio-output.js';

export const CRUISE=28;   // m/s: the speed at which the whine reaches its top pitch
export const HEARD=110;   // metres: a car further than this makes no sound
export const VOICES=3;    // motors sounding at once (the nearest cars)
export const GAINS={motor:.075,rumble:.2,door:.34,aboard:.7};

const clamp01=v=>Math.max(0,Math.min(1,v));
// The pitch of the motor's drone (Hz) at speed `v`.
// Measured on the TTC reference (spec 0173, round 1): a steady mid tone near 310 to 340 Hz while cruising, lower when slowing.
export const motorPitch=v=>130+clamp01(v/CRUISE)**.6*200;
// How loud a car is from `distance` metres (1 right beside it, fading to 0 at HEARD); `aboard` is inside the car.
export function carLoudness(distance,aboard=false){
  if(aboard)return GAINS.aboard;
  const near=1/(1+(distance/14)**2),edge=clamp01((HEARD-distance)/30);
  return near*edge;
}
// How much of the motor's whine and rumble there is at speed `v`: nothing when it stands, the rumble comes in first.
export const motorLevel=v=>({whine:clamp01((v-.4)/6)**1.2*(.35+.65*clamp01(v/CRUISE)),rumble:clamp01(v/9)});
// The bell rings as a car slows into a stop: between these distances (m) to it, once.
export const BELL={from:40,to:12};
export const bellDue=(toStop,v,rung)=>!rung&&v>1.5&&toStop<BELL.from&&toStop>BELL.to;
// What a car does with its doors between two frames: 'open' when they start to open, 'close' when they start to close, else null.
export const doorCue=(before,now)=>now===before?null:now==='opening'?'open':now==='closing'?'close':null;

export function createStreetcarSounds(){
  const audio=audioOutput();
  if(!audio)return null;
  let master=null,voices=null,noise=null,level=0,states=new Map(),rung=new Set(),near=[];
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
      rumble.buffer=noise.brown;rumble.loop=true;low.type='bandpass';low.frequency.value=330;low.Q.value=.5;rumbleGain.gain.value=0;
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
  // The warning before the doors close: a fast pulsing chime near 1.55 kHz (pulse rate and pitch measured, its length estimated).
  const chime=(gain,wait)=>{
    const {context}=audio,t=context.currentTime+wait,osc=context.createOscillator(),over=context.createOscillator(),amount=context.createGain(),high=context.createGain();
    osc.type='sine';osc.frequency.value=1550;over.type='sine';over.frequency.value=3390;high.gain.value=.3;
    amount.gain.setValueAtTime(0,t);
    for(let k=0;k<8;k++){const a=t+k*.16;amount.gain.linearRampToValueAtTime(gain*.2,a+.012);amount.gain.linearRampToValueAtTime(gain*.04,a+.1);amount.gain.linearRampToValueAtTime(0,a+.15);}
    osc.connect(amount);over.connect(high).connect(amount);amount.connect(master);osc.start(t);over.start(t);osc.stop(t+1.3);over.stop(t+1.3);
  };
  // The bell: two strikes of a metal bell, partials near 190, 287, 366 and 425 Hz (measured), dying in about a third of a second.
  const bell=gain=>{
    const {context}=audio;
    for(const wait of [0,.17])for(const [f,w] of [[190,1],[287,.8],[366,.6],[425,.4]]){
      const t=context.currentTime+wait,osc=context.createOscillator(),amount=context.createGain();
      osc.type='sine';osc.frequency.value=f;amount.gain.setValueAtTime(gain*.5*w,t);amount.gain.exponentialRampToValueAtTime(.001,t+.45);
      osc.connect(amount).connect(master);osc.start(t);osc.stop(t+.5);
    }
  };
  const doors=(cue,gain)=>{
    if(cue==='open'){hiss(gain*.9,.55,3200,1400);thunk(gain*.7,.5);}
    else{chime(gain,0);hiss(gain*.8,.5,2600,1200,1.3);thunk(gain,1.75);}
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
          const stop=service.line.stops[car.next],toStop=stop&&car.state==='running'?stop.s-car.s:Infinity;
          if(bellDue(toStop,car.v,rung.has(key))){rung.add(key);if(level)bell(GAINS.door*carLoudness(distance,ridden)*.8);}
          else if(toStop>BELL.from+30||car.state!=='running')rung.delete(key);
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
          glide(voice.cut.frequency,(car.ridden?500:900)+car.v*20,.2);
        }
        glide(voice.whine.gain,GAINS.motor*m.whine*loud,.15);
        glide(voice.rumbleGain.gain,GAINS.rumble*m.rumble*loud*(car?.ridden?1.4:1),.25);
      });
    },
  };
}
