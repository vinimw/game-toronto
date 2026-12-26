// Spec 0173: the streetcar's own sounds, made with the Web Audio API (no files to download): the electric drone of the motor that climbs with
// speed over the rumble of the wheels, the bell as it slows into a stop, and the doors (a hiss of air, a thunk, the warning chime before they close).
// The cars of both lines (St Clair and Spadina) are heard when near her; aboard, the car she rides is heard from inside.
import {audioOutput,loudness} from './audio-output.js';

export const CRUISE=28;   // m/s: the speed at which the whine reaches its top pitch
export const HEARD=110;   // metres: a car further than this makes no sound
export const VOICES=3;    // motors sounding at once (the nearest cars)
export const GAINS={motor:.075,rumble:.2,door:.34,aboard:.7};
// Three takes at the same sounds, to be compared by ear (spec 0173, round 2). Measured on the TTC reference: the real car is mostly a broad
// noise between 150 and 450 Hz with the clatter of the track over it, a low bell, a brake squeal that falls from about 2.3 to 1.5 kHz, and a
// pulsing chime made of 1.05 and 1.55 kHz with their harmonics. `a`: the tonal drone of round 1. `b`: led by the noise, the clatter and the squeal.
// `c`: `b` with a faint high electric whine that climbs with speed.
export const PROFILES={
  a:{drone:{lo:130,hi:330,gain:.075,cut:900},rumble:{center:330,q:.5,gain:.2},whine:null,clatter:null,squeal:null,
    bell:{partials:[[190,1],[287,.8],[366,.6],[425,.4]],decay:.45,strikes:[0,.17],gain:.5},chime:{tones:[[1550,1],[3390,.3]],pulse:.16,count:8}},
  b:{drone:{lo:130,hi:330,gain:.02,cut:700},rumble:{center:290,q:.35,gain:.65},whine:null,clatter:{every:7,gain:.09},squeal:{from:2300,to:1500,gain:.035},
    bell:{partials:[[114,1],[188,.9],[287,.7],[366,.5],[425,.3]],decay:.32,strikes:[0],gain:.7},chime:{tones:[[1050,1],[1545,1],[2700,.35],[3400,.3],[4100,.2]],pulse:.16,count:8}},
  c:{drone:{lo:130,hi:330,gain:.02,cut:700},rumble:{center:290,q:.35,gain:.55},whine:{lo:500,hi:1800,gain:.01},clatter:{every:7,gain:.07},squeal:{from:2300,to:1500,gain:.03},
    bell:{partials:[[114,1],[188,.9],[287,.7],[366,.5],[425,.3]],decay:.32,strikes:[0],gain:.7},chime:{tones:[[1050,1],[1545,1],[2700,.35],[3400,.3],[4100,.2]],pulse:.16,count:8}},
};
export const DEFAULT_PROFILE='b';

const clamp01=v=>Math.max(0,Math.min(1,v));
// The pitch of the motor's drone (Hz) at speed `v`.
// Measured on the TTC reference (spec 0173, round 1): a steady mid tone near 310 to 340 Hz while cruising, lower when slowing.
export const motorPitch=(v,{lo,hi}={lo:130,hi:330})=>lo+clamp01(v/CRUISE)**.6*(hi-lo);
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

export function createStreetcarSounds({profile=DEFAULT_PROFILE,output=audioOutput()}={}){
  const audio=output;
  if(!audio)return null;
  const P=PROFILES[profile]??PROFILES[DEFAULT_PROFILE];
  let master=null,voices=null,noise=null,level=0,states=new Map(),rung=new Set(),squealt=new Set(),near=[],travelled=0;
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
      rumble.buffer=noise.brown;rumble.loop=true;low.type='bandpass';low.frequency.value=P.rumble.center;low.Q.value=P.rumble.q;rumbleGain.gain.value=0;
      rumble.connect(low).connect(rumbleGain).connect(master);rumble.start();
      let electric=null;
      if(P.whine){const o=context.createOscillator(),g=context.createGain();o.type='sine';g.gain.value=0;o.connect(g).connect(master);o.start();electric={o,g};}
      return {saw,tri,cut,whine,rumbleGain,electric};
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
  // The warning before the doors close: a fast pulsing chime (pulse rate and pitches measured, its length estimated).
  const chime=(gain,wait)=>{
    const {context}=audio,t=context.currentTime+wait,{tones,pulse,count}=P.chime,amount=context.createGain(),end=t+count*pulse+.1;
    amount.gain.setValueAtTime(0,t);
    for(let k=0;k<count;k++){const a=t+k*pulse;amount.gain.linearRampToValueAtTime(gain*.2/Math.sqrt(tones.length),a+.012);amount.gain.linearRampToValueAtTime(gain*.04,a+pulse*.62);amount.gain.linearRampToValueAtTime(0,a+pulse*.94);}
    amount.connect(master);
    for(const [f,w] of tones){const o=context.createOscillator(),g=context.createGain();o.type='sine';o.frequency.value=f;g.gain.value=w;o.connect(g).connect(amount);o.start(t);o.stop(end);}
  };
  // The bell: a metal bell struck once or twice, with the partials measured on the reference.
  const bell=gain=>{
    const {context}=audio,{partials,decay,strikes,gain:level_}=P.bell;
    for(const wait of strikes)for(const [f,w] of partials){
      const t=context.currentTime+wait,osc=context.createOscillator(),amount=context.createGain();
      osc.type='sine';osc.frequency.value=f;amount.gain.setValueAtTime(gain*level_*w,t);amount.gain.exponentialRampToValueAtTime(.001,t+decay);
      osc.connect(amount).connect(master);osc.start(t);osc.stop(t+decay+.05);
    }
  };
  // One knock of the wheels over a joint or a switch: a short burst of noise.
  const tick=gain=>{
    const {context}=audio,t=context.currentTime,source=context.createBufferSource(),band=context.createBiquadFilter(),amount=context.createGain();
    source.buffer=noise.white;band.type='bandpass';band.Q.value=.7;band.frequency.value=700+Math.random()*1600;
    amount.gain.setValueAtTime(gain*(.5+Math.random()),t);amount.gain.exponentialRampToValueAtTime(.001,t+.05);
    source.connect(band).connect(amount).connect(master);source.start(t,Math.random()*.5,.06);
  };
  // The squeal of the brakes: a thin tone that falls as the car slows.
  const squeal=(gain,seconds=1.8)=>{
    const {context}=audio,{from,to}=P.squeal,t=context.currentTime,osc=context.createOscillator(),lfo=context.createOscillator(),depth=context.createGain(),amount=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+seconds);
    lfo.frequency.value=9;depth.gain.value=18;lfo.connect(depth).connect(osc.frequency);
    amount.gain.setValueAtTime(0,t);amount.gain.linearRampToValueAtTime(gain,t+.3);amount.gain.linearRampToValueAtTime(gain*.7,t+seconds*.7);amount.gain.linearRampToValueAtTime(0,t+seconds);
    osc.connect(amount).connect(master);osc.start(t);lfo.start(t);osc.stop(t+seconds+.05);lfo.stop(t+seconds+.05);
  };
  const doors=(cue,gain)=>{
    if(cue==='open'){hiss(gain*.9,.55,3200,1400);thunk(gain*.7,.5);}
    else{chime(gain,0);hiss(gain*.8,.5,2600,1200,P.chime.count*P.chime.pulse+.05);thunk(gain,P.chime.count*P.chime.pulse+.5);}
  };
  return {
    get state(){return {context:audio.context?.state??'none',profile,level,heard:near.map(n=>({id:n.id,v:+n.v.toFixed(1),distance:Math.round(n.distance)}))};},
    setVolume(sound){level=loudness(sound);if(master)glide(master.gain,level,.03);},
    // One sound on its own, for listening to it (tools/review): 'bell', 'open', 'close' or 'squeal'. Needs a running context and a volume.
    cue(name,gain=1){
      if(!audio.running)return;if(!master)build();
      if(name==='bell')bell(gain);else if(name==='squeal'&&P.squeal)squeal(P.squeal.gain*gain);else if(name==='open'||name==='close')doors(name,GAINS.door*gain);
    },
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
          if(P.squeal&&car.v>2&&car.v<13&&toStop<30&&toStop>3&&!squealt.has(key)){squealt.add(key);if(level)squeal(P.squeal.gain*carLoudness(distance,ridden)*(ridden?.8:1));}
          else if(toStop>70||car.state!=='running')squealt.delete(key);
          const cue=before===undefined?null:doorCue(before,car.state);
          if(cue&&level)doors(cue,GAINS.door*carLoudness(distance,ridden));
        }
      });
      for(const key of states.keys())if(!seen.has(key))states.delete(key);
      near=candidates.sort((a,b)=>a.distance-b.distance).slice(0,VOICES);
      if(P.clatter&&near[0]&&level){ // the knocks of the track, one every few metres travelled by the nearest car
        travelled+=near[0].v*dt;
        while(travelled>P.clatter.every){travelled-=P.clatter.every;tick(P.clatter.gain*carLoudness(near[0].distance,near[0].ridden)*clamp01(near[0].v/10));}
      }
      voices.forEach((voice,i)=>{
        const car=near[i],m=car?motorLevel(car.v):{whine:0,rumble:0},loud=car?carLoudness(car.distance,car.ridden):0;
        if(car){
          const f=motorPitch(car.v,P.drone);glide(voice.saw.frequency,f,.15);glide(voice.tri.frequency,f*2,.15);
          glide(voice.cut.frequency,(car.ridden?500:P.drone.cut)+car.v*20,.2);
          if(voice.electric)glide(voice.electric.o.frequency,P.whine.lo+clamp01(car.v/CRUISE)*(P.whine.hi-P.whine.lo),.2);
        }
        glide(voice.whine.gain,P.drone.gain*m.whine*loud,.15);
        glide(voice.rumbleGain.gain,P.rumble.gain*m.rumble*loud*(car?.ridden?1.4:1),.25);
        if(voice.electric)glide(voice.electric.g.gain,P.whine.gain*m.whine*loud,.2);
      });
    },
  };
}
