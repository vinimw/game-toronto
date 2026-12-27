// Spec 0197: the sounds of the city around her, made with the Web Audio API (no files to download): cars passing (tyres, engine, the pass-by
// sweep), a light bed of city air under everything, and the noise of the building sites. The cars are the ones drawn (the scene's `carsNear`),
// so what is heard is what is seen: a car 12 m away on her left is on her left, and one far down the avenue is a soft wash.
import {audioOutput,loudness} from './audio-output.js';

export const HEARD=95;       // metres: a car further than this makes no sound of its own (it only adds to the bed)
export const VOICES=4;       // cars sounding at once (the nearest)
export const BED_RADIUS=170; // metres: the cars within this add to the wash of traffic
export const SITE_HEARD=170; // metres from a site's edge: further than this a building site is silent
export const GAINS={car:.7,tyre:.5,engine:.2,bed:.07,traffic:.09,site:.7,idle:.07};
// Building sites: the open ground of the Redpath Ave tower with its crane and the excavations the elevation data caught open (spec 0078, 0082, 0085,
// 0127). World metres (x east, z south): the centre of each and its half-size.
export const CONSTRUCTION_SITES=Object.freeze([
  {id:'redpath-tower',x:5733,z:-6329,r:24,crane:true},
  {id:'redpath-excavation',x:5606,z:-6402,r:40},
  {id:'yonge-soudan',x:5450,z:-5828,r:40},
  {id:'clarendon-77',x:4753,z:-3330,r:36},
  {id:'yonge-gerrard',x:6744,z:-694,r:60},
]);

const clamp01=v=>Math.max(0,Math.min(1,v));
// How loud a car is from `distance` metres: 1 beside it, fading to nothing at HEARD.
export const carLoudness=distance=>1/(1+(distance/12)**2)*clamp01((HEARD-distance)/30);
// How much a moving car sounds at speed `v` (m/s): a car that stands only idles.
export const carDrive=v=>.18+.82*clamp01(v/11);
// Where a sound at [x, z] is for a listener at [lx, lz] looking along `yaw` (the camera looks to -z at yaw 0): -1 left to 1 right, softened near.
export function panOf([x,z],[lx,lz],yaw){
  const dx=x-lx,dz=z-lz,distance=Math.hypot(dx,dz);
  return distance<1?0:.85*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(distance,7);
}
// The nearest `count` cars within HEARD of `position`, each with its distance, speed along the view (positive = going away) and pan.
export function nearestCars(cars,position,yaw,count=VOICES){
  return cars.map(c=>{
    const dx=c.x-position[0],dz=c.z-position[1],distance=Math.hypot(dx,dz);
    return {key:c.key,v:c.v,distance,away:distance>.5?(c.dx*dx+c.dz*dz)/distance*c.v:0,pan:panOf([c.x,c.z],position,yaw)};
  }).filter(c=>c.distance<HEARD).sort((a,b)=>a.distance-b.distance).slice(0,count);
}
// The wash of traffic as a whole: 0 for an empty street, up to about 1 for an avenue with cars along it.
export const trafficWash=(cars,position)=>clamp01(cars.reduce((sum,c)=>{
  const d=Math.hypot(c.x-position[0],c.z-position[1]);return d<BED_RADIUS?sum+.22*(1-d/BED_RADIUS)**2*carDrive(c.v):sum;
},0));
// The nearest building site to `position`: {site, distance (from its edge), level 0..1, pan}, or null when none is heard.
export function nearestSite(position,yaw,sites=CONSTRUCTION_SITES){
  let best=null;
  for(const site of sites){
    const distance=Math.max(0,Math.hypot(site.x-position[0],site.z-position[1])-site.r);
    if(distance<SITE_HEARD&&(!best||distance<best.distance))best={site,distance};
  }
  if(!best)return null;
  const {site,distance}=best;
  return {site,distance,level:1/(1+(distance/28)**2)*clamp01((SITE_HEARD-distance)/50),pan:panOf([site.x,site.z],position,yaw)};
}
// What the workers do next, and when: a hammer on steel, a drill or impact wrench, a clang, and a lorry reversing. Pure: `random` can be seeded.
export const SITE_EVENTS={hammer:{every:[3.5,8]},drill:{every:[7,15]},clang:{every:[5,13]},beeper:{every:[22,45]}};
export function createSiteClock(random=Math.random){
  const wait=Object.fromEntries(Object.entries(SITE_EVENTS).map(([name,{every}])=>[name,every[0]*random()+1]));
  return (dt,crane=false)=>{
    const due=[];
    for(const [name,{every}] of Object.entries(SITE_EVENTS)){
      if((wait[name]-=dt)>0)continue;
      wait[name]=every[0]+random()*(every[1]-every[0]);
      due.push({name,variant:random()});
    }
    if(crane&&random()<dt*.02)due.push({name:'clang',variant:random()}); // a crane and its load add the odd clank
    return due;
  };
}

export function createCitySounds({output=audioOutput()}={}){
  const audio=output;
  if(!audio)return null;
  let master=null,noise=null,bed=null,wash=null,rumble=null,cars=null,level=0,heard=[],site=null,siteClock=createSiteClock(),assigned=new Array(VOICES).fill(null),played=[],washLevel=0,bedLevel=0;
  const makeNoise=()=>{ // a second of white noise, and a brown one that repeats without a seam
    const {context}=audio,white=context.createBuffer(1,context.sampleRate,context.sampleRate),brown=context.createBuffer(1,context.sampleRate*4,context.sampleRate);
    const w=white.getChannelData(0),b=brown.getChannelData(0);let last=0;
    for(let i=0;i<w.length;i++)w[i]=Math.random()*2-1;
    for(let i=0;i<b.length;i++){last=(last+.02*(Math.random()*2-1))/1.02;b[i]=last*3.5;}
    // The brown noise has to meet itself: fade its last half second into its first.
    const fade=Math.round(context.sampleRate*.5);
    for(let i=0;i<fade;i++){const k=i/fade,tail=b.length-fade+i;b[tail]=b[tail]*(1-k)+b[i]*k;}
    return {white,brown};
  };
  const loop=(buffer,node)=>{const source=audio.context.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(node);source.start(0,Math.random()*buffer.duration*.5);return source;};
  const build=()=>{
    const {context}=audio;
    master=context.createGain();master.gain.value=level;master.connect(context.destination);
    noise=makeNoise();
    // The air of the city: a deep wash that is always there, and a thin hiss of tyres and wind that rises with the traffic.
    const low=context.createBiquadFilter();low.type='lowpass';low.frequency.value=260;bed=context.createGain();bed.gain.value=0;
    loop(noise.brown,low);low.connect(bed).connect(master);
    const band=context.createBiquadFilter();band.type='bandpass';band.frequency.value=900;band.Q.value=.45;wash=context.createGain();wash.gain.value=0;
    loop(noise.white,band);band.connect(wash).connect(master);
    // One car voice: a low rumble of tyres on the road, a hiss of tread, and an engine that rises with speed.
    cars=Array.from({length:VOICES},()=>{
      const side=context.createStereoPanner(),mix=context.createGain();side.pan.value=0;mix.gain.value=0;mix.connect(side).connect(master);
      const roll=context.createBiquadFilter();roll.type='bandpass';roll.frequency.value=300;roll.Q.value=.6;const rollGain=context.createGain();rollGain.gain.value=0;
      loop(noise.brown,roll);roll.connect(rollGain).connect(mix);
      const tread=context.createBiquadFilter();tread.type='bandpass';tread.frequency.value=1400;tread.Q.value=.5;const treadGain=context.createGain();treadGain.gain.value=0;
      loop(noise.white,tread);tread.connect(treadGain).connect(mix);
      const engine=context.createOscillator(),engineCut=context.createBiquadFilter(),engineGain=context.createGain();
      engine.type='sawtooth';engine.frequency.value=48;engineCut.type='lowpass';engineCut.frequency.value=220;engineCut.Q.value=1.2;engineGain.gain.value=0;
      engine.connect(engineCut).connect(engineGain).connect(mix);engine.start();
      return {mix,side,roll,rollGain,tread,treadGain,engine,engineCut,engineGain};
    });
    // The site: the idle of a diesel (noise made to throb) under the knocks and the drill.
    const idle=context.createBiquadFilter();idle.type='lowpass';idle.frequency.value=150;const idleGain=context.createGain();idleGain.gain.value=0;
    const throb=context.createOscillator(),throbDepth=context.createGain(),pulse=context.createGain(),side=context.createStereoPanner();
    pulse.gain.value=.6;throb.frequency.value=11;throbDepth.gain.value=.4;throb.connect(throbDepth).connect(pulse.gain);throb.start();
    loop(noise.brown,idle);idle.connect(pulse).connect(idleGain).connect(side).connect(master);
    rumble={idleGain,side};
  };
  const glide=(param,value,seconds=.12)=>param.setTargetAtTime(value,audio.context.currentTime,seconds);
  // One short event of the site, from `pan` and at `gain`.
  function site_(name,gain,pan,variant){
    const {context}=audio,t=context.currentTime,side=context.createStereoPanner();side.pan.value=pan;side.connect(master);
    const burst=(start,seconds,from,to,peak,q=1.2)=>{
      const src=context.createBufferSource(),band=context.createBiquadFilter(),amount=context.createGain();
      src.buffer=noise.white;band.type='bandpass';band.Q.value=q;band.frequency.setValueAtTime(from,start);band.frequency.exponentialRampToValueAtTime(to,start+seconds);
      amount.gain.setValueAtTime(0,start);amount.gain.linearRampToValueAtTime(peak,start+.004);amount.gain.exponentialRampToValueAtTime(.001,start+seconds);
      src.connect(band).connect(amount).connect(side);src.start(start,Math.random()*.4,seconds+.05);
    };
    const ring=(start,f,seconds,peak,partials=[[1,1],[2.76,.5],[5.4,.25],[8.9,.12]])=>{ // struck metal: inharmonic partials that fade at different rates
      for(const [k,w] of partials){
        const osc=context.createOscillator(),amount=context.createGain();osc.type='sine';osc.frequency.value=f*k;
        amount.gain.setValueAtTime(peak*w,start);amount.gain.exponentialRampToValueAtTime(.0005,start+seconds/k**.5);
        osc.connect(amount).connect(side);osc.start(start);osc.stop(start+seconds+.05);
      }
    };
    let end=t+1;
    if(name==='hammer'){ // a hammer on steel: three to six knocks, a little uneven
      const count=3+Math.floor(variant*4);let at=t;
      for(let i=0;i<count;i++){burst(at,.07,2600,1500,gain*(.7+.3*Math.random()),2);ring(at,820+variant*160,.22,gain*.35,[[1,1],[2.4,.4]]);at+=.34+.08*Math.random();}
      end=at+.4;
    }else if(name==='drill'){ // an impact wrench or drill: a buzz that gates on and off, and a whine over it
      const seconds=.7+variant*.9,saw=context.createOscillator(),gate=context.createGain(),cut=context.createBiquadFilter(),amount=context.createGain();
      saw.type='sawtooth';saw.frequency.setValueAtTime(130+variant*50,t);saw.frequency.linearRampToValueAtTime(190+variant*60,t+seconds*.25);saw.frequency.setValueAtTime(190+variant*60,t+seconds*.8);saw.frequency.linearRampToValueAtTime(110,t+seconds);
      cut.type='bandpass';cut.frequency.value=1500;cut.Q.value=.9;
      gate.gain.value=.55;const lfo=context.createOscillator(),depth=context.createGain();lfo.frequency.value=24+variant*10;depth.gain.value=.45;lfo.connect(depth).connect(gate.gain);
      amount.gain.setValueAtTime(0,t);amount.gain.linearRampToValueAtTime(gain*.5,t+.05);amount.gain.setValueAtTime(gain*.5,t+seconds-.1);amount.gain.linearRampToValueAtTime(0,t+seconds);
      saw.connect(cut).connect(gate).connect(amount).connect(side);saw.start(t);lfo.start(t);saw.stop(t+seconds+.05);lfo.stop(t+seconds+.05);
      burst(t,seconds,1800,1200,gain*.25,.8);end=t+seconds+.1;
    }else if(name==='clang'){ // a plank or a bar dropped on the pile
      ring(t,420+variant*380,.9,gain*.5);burst(t,.05,3000,1200,gain*.5,1.5);end=t+1;
    }else if(name==='beeper'){ // a lorry reversing: a hard beep, a beep, a beep...
      const osc=context.createOscillator(),amount=context.createGain();osc.type='square';osc.frequency.value=1000;
      const cut=context.createBiquadFilter();cut.type='lowpass';cut.frequency.value=2200;amount.gain.setValueAtTime(0,t);
      const beeps=6+Math.floor(variant*4);
      for(let i=0;i<beeps;i++){const a=t+i*.9;amount.gain.setValueAtTime(gain*.07,a);amount.gain.setValueAtTime(gain*.07,a+.45);amount.gain.setValueAtTime(0,a+.46);}
      osc.connect(cut).connect(amount).connect(side);osc.start(t);osc.stop(t+beeps*.9+.1);end=t+beeps*.9+.2;
    }
    setTimeout(()=>side.disconnect(),Math.max(1200,(end-t+.5)*1000));
    played.push(name);if(played.length>40)played.shift();
  }
  return {
    get state(){return {context:audio.context?.state??'none',level,heard:heard.map(c=>({key:c.key,v:+c.v.toFixed(1),distance:Math.round(c.distance)})),wash:+washLevel.toFixed(2),bed:+bedLevel.toFixed(2),site:site?{id:site.site.id,distance:Math.round(site.distance),level:+site.level.toFixed(2)}:null,played:[...played]};},
    setVolume(sound){level=loudness(sound);if(master)glide(master.gain,level,.03);},
    // Once per frame. `cars`: the moving cars near her ({key, x, z, dx, dz, v}); `position`: [x, z]; `yaw`: where the camera looks; `active`: false indoors,
    // on the loading screen or on a ride (no city sound); `park`: under the trees, where the city is further away.
    update(dt,{cars:near=[],position=null,yaw=0,active=true,park=false,sites=CONSTRUCTION_SITES}={}){
      if(!audio.running)return;
      if(!master){if(!level)return;build();}
      const on=active&&position&&level>0;
      heard=on?nearestCars(near,position,yaw):[];
      const flow=on?trafficWash(near,position):0,airy=park?.45:1;
      bedLevel=on?GAINS.bed*airy:0;washLevel=flow*GAINS.traffic*airy;
      glide(bed.gain,bedLevel,.8);glide(wash.gain,washLevel,.5);
      // Each voice keeps its car while that car is among the nearest, so a voice does not jump from one car to another.
      const keys=new Set(heard.map(c=>c.key));
      assigned=assigned.map(k=>keys.has(k)?k:null);
      for(const c of heard)if(!assigned.includes(c.key)){const i=assigned.indexOf(null);if(i>=0)assigned[i]=c.key;}
      cars.forEach((voice,i)=>{
        const car=heard.find(c=>c.key===assigned[i]);
        if(!car){glide(voice.mix.gain,0,.15);return;}
        const loud=GAINS.car*carLoudness(car.distance),drive=carDrive(car.v),doppler=1-3*car.away/343,speed=car.v;
        glide(voice.mix.gain,loud,.08);glide(voice.side.pan,car.pan,.08);
        glide(voice.rollGain.gain,.9*drive,.1);glide(voice.roll.frequency,230+speed*18,.15);
        glide(voice.treadGain.gain,GAINS.tyre*clamp01(speed/9)**1.4*.4,.12);glide(voice.tread.frequency,900+speed*70,.15);
        glide(voice.engineGain.gain,GAINS.engine*(speed<.5?.35:.2+.6*clamp01(speed/11)),.12);glide(voice.engine.frequency,(38+speed*3.6)*doppler,.1);
        glide(voice.engineCut.frequency,160+speed*26,.15);
      });
      // The building sites.
      site=on?nearestSite(position,yaw,sites):null;
      glide(rumble.idleGain.gain,site?GAINS.idle*site.level:0,.5);if(site)glide(rumble.side.pan,site.pan,.3);
      if(site&&site.level>.02){for(const {name,variant} of siteClock(dt,Boolean(site.site.crane))){
        site_(name,GAINS.site*site.level,site.pan,variant);
      }}
    },
  };
}
