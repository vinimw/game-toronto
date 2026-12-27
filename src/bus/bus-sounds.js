// Spec 0204: the bus's own sounds, made with the Web Audio API (no files to download): the diesel engine, a low growl that climbs with speed over
// the rumble of the tyres (loud inside the bus she rides, faint from a bus passing a stop), and the air of the brakes and of the doors when a
// bus pulls in and out of a stop. It shares the game's one audio output and its sound volume.
import {audioOutput,loudness} from '../audio-output.js';

export const CRUISE=38;   // m/s: the speed at which the engine reaches its top pitch
export const HEARD=140;   // metres: a bus further than this makes no sound
export const VOICES=2;    // engines sounding at once (the nearest buses)
export const GAINS={engine:.11,rumble:.24,air:.3,aboard:.75};

const clamp01=v=>Math.max(0,Math.min(1,v));
// The pitch (Hz) of the engine's growl at speed `v`: an idle near 46 Hz that rises to about 120 Hz at full speed.
export const enginePitch=v=>46+clamp01(v/CRUISE)**.7*74;
// How much of the engine and of the tyre rumble there is at speed `v`: a bus at a stop still idles; the tyres only roar once it rolls.
export const engineLevel=v=>({engine:.35+.65*clamp01(v/CRUISE),rumble:clamp01((v-1)/16)});
// How loud a bus is from `distance` metres (1 beside it, fading to 0 at HEARD); `aboard` is inside the bus.
export function busLoudness(distance,aboard=false){
  if(aboard)return GAINS.aboard;
  return 1/(1+(distance/16)**2)*clamp01((HEARD-distance)/35);
}

export function createBusSounds({output=audioOutput()}={}){
  const audio=output;
  if(!audio)return null;
  let master=null,voices=null,white=null,level=0,near=[];
  const build=()=>{
    const {context}=audio;
    master=context.createGain();master.gain.value=level;master.connect(context.destination);
    const w=context.createBuffer(1,context.sampleRate,context.sampleRate),b=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
    const wd=w.getChannelData(0),bd=b.getChannelData(0);let last=0;
    for(let i=0;i<wd.length;i++)wd[i]=Math.random()*2-1;
    for(let i=0;i<bd.length;i++){last=(last+.02*(Math.random()*2-1))/1.02;bd[i]=last*3.5;}
    white=w;
    voices=Array.from({length:VOICES},()=>{
      const saw=context.createOscillator(),sub=context.createOscillator(),cut=context.createBiquadFilter(),engine=context.createGain(),flutter=context.createOscillator(),depth=context.createGain();
      saw.type='sawtooth';sub.type='square';cut.type='lowpass';cut.Q.value=2.5;cut.frequency.value=260;engine.gain.value=0;
      flutter.frequency.value=14;depth.gain.value=3; // the lumpy beat of a diesel
      flutter.connect(depth).connect(saw.frequency);
      saw.connect(cut);const half=context.createGain();half.gain.value=.5;sub.connect(half).connect(cut);cut.connect(engine).connect(master);
      saw.start();sub.start();flutter.start();
      const rumble=context.createBufferSource(),band=context.createBiquadFilter(),rumbleGain=context.createGain();
      rumble.buffer=b;rumble.loop=true;band.type='bandpass';band.frequency.value=180;band.Q.value=.4;rumbleGain.gain.value=0;
      rumble.connect(band).connect(rumbleGain).connect(master);rumble.start();
      return {saw,sub,cut,engine,rumbleGain};
    });
  };
  const glide=(param,value,seconds=.15)=>param.setTargetAtTime(value,audio.context.currentTime,seconds);
  // A burst of air: filtered noise with a quick attack and a longer fade (the brakes' sigh, the doors' hiss).
  function hiss(gain,seconds,from,to,wait=0){
    const {context}=audio,t=context.currentTime+wait,source=context.createBufferSource(),band=context.createBiquadFilter(),amount=context.createGain();
    source.buffer=white;band.type='bandpass';band.Q.value=.7;band.frequency.setValueAtTime(from,t);band.frequency.exponentialRampToValueAtTime(to,t+seconds);
    amount.gain.setValueAtTime(0,t);amount.gain.linearRampToValueAtTime(gain,t+.04);amount.gain.exponentialRampToValueAtTime(.001,t+seconds);
    source.connect(band).connect(amount).connect(master);source.start(t,Math.random()*.4,seconds+.05);
  }
  const thunk=(gain,wait=0)=>{ // a door reaching its end: a short low knock
    const {context}=audio,t=context.currentTime+wait,osc=context.createOscillator(),amount=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(110,t);osc.frequency.exponentialRampToValueAtTime(46,t+.14);
    amount.gain.setValueAtTime(gain,t);amount.gain.exponentialRampToValueAtTime(.001,t+.16);
    osc.connect(amount).connect(master);osc.start(t);osc.stop(t+.2);
  };
  // The bus's cues: 'arrive' is the sigh of the brakes and the doors opening, 'leave' the doors closing and the air let off as it pulls away.
  const cue=(name,gain)=>{
    if(name==='arrive'){hiss(gain,1.1,2400,700);hiss(gain*.8,.55,3200,1500,1.15);thunk(gain*.6,1.55);}
    else if(name==='leave'){thunk(gain*.6,0);hiss(gain*.7,.6,2600,1200,.1);hiss(gain*.6,.9,1800,600,.9);}
  };
  return {
    get state(){return {context:audio.context?.state??'none',level,heard:near.map(n=>({v:+n.v.toFixed(1),distance:Math.round(n.distance)}))};},
    setVolume(sound){level=loudness(sound);if(master)glide(master.gain,level,.03);},
    // One sound on its own, for listening to it: 'arrive' or 'leave'. Needs a running context and a volume.
    cue(name,gain=1){if(!audio.running)return;if(!master)build();cue(name,GAINS.air*gain);},
    // Once per frame. `buses`: [{distance, v}] of the buses within hearing (a stop's bus or the one she rides, `aboard` true); `cues`: [{name,distance}].
    update(dt,{buses=[],cues=[],active=true}={}){
      if(!audio.running)return;
      if(!master){if(!level)return;build();}
      near=(active?buses:[]).filter(b=>b.aboard||b.distance<HEARD).sort((a,b)=>(b.aboard?1:0)-(a.aboard?1:0)||a.distance-b.distance).slice(0,VOICES);
      if(active&&level)for(const c of cues)if(c.distance<HEARD)cue(c.name,GAINS.air*busLoudness(c.distance));
      voices.forEach((voice,i)=>{
        const bus=near[i],m=bus?engineLevel(bus.v):{engine:0,rumble:0},loud=bus?busLoudness(bus.distance,bus.aboard):0;
        if(bus){const f=enginePitch(bus.v);glide(voice.saw.frequency,f);glide(voice.sub.frequency,f/2);glide(voice.cut.frequency,(bus.aboard?300:220)+bus.v*14,.2);}
        glide(voice.engine.gain,GAINS.engine*m.engine*loud);
        glide(voice.rumbleGain.gain,GAINS.rumble*m.rumble*loud*(bus?.aboard?1.3:1),.25);
      });
    },
  };
}
