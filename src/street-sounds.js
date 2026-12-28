// Spec 0121: the sounds outside: steps and running on pavement and grass, birds now and then, and quiet music that repeats.
// The files load after the scene is on screen and the player has touched the page, never during the loading screen; the music only if it is on.
import {audioOutput,createStepClock,cutClips,loudness,toBuffer} from './audio-output.js';
import {assetUrl} from './asset-url.js';

// street-steps.wav: these many steps of each kind, one after the other (spec 0145).
export const STEP_BANKS={walk:6,run:6,grass:6},STREET_STEP_SECONDS=.24;
// birds.mp3: one call per slot, after a short lead that absorbs the silence a decoder adds.
export const BIRDS={calls:10,slot:2,lead:.1,wait:[3.5,10]};
// The calm loops (spec 0121, options of spec 0197). Each file holds `seconds` of music in a circle plus `spare` seconds of the same circle at both ends,
// and the player loops between the two points in `loop`. `piano`: tools/art/build_street_music.mjs; `pads` and `bells`: tools/art/build_street_music_options.mjs.
export const MUSIC_TRACKS={
  piano:{label:'Evening piano',file:'street-music.mp3',seconds:80,spare:.25,rate:24000,loop:[.2,80.2]},
  pads:{label:'Slow strings',file:'street-music-pads.mp3',seconds:80,spare:.25,rate:24000,loop:[.2,80.2]},
  bells:{label:'Music box',file:'street-music-bells.mp3',seconds:64,spare:.25,rate:24000,loop:[.2,64.2]},
};
export const MUSIC=MUSIC_TRACKS.piano;
// Spec 0217: 'rotate' plays the loops one after another, each for `seconds` of music, and preloads the next one `lead` seconds before the change.
export const ROTATE={id:'rotate',label:'Rotate every 5 minutes',order:['piano','pads','bells'],seconds:300,lead:40};
// One step of the rotation: `state` is {index, elapsed}; returns {index, elapsed, load} where `load` is the loop to fetch now (or null) and the index moves on
// only when that next loop is in `loaded`, so the music never stops to wait for a download.
export function rotationStep(state,dt,loaded,{order=ROTATE.order,seconds=ROTATE.seconds,lead=ROTATE.lead}={}){
  const next=order[(state.index+1)%order.length];let {index,elapsed}=state;elapsed+=dt;
  if(elapsed>=seconds&&loaded.has(next)){index=(index+1)%order.length;elapsed=0;}
  return {index,elapsed,load:elapsed>=seconds-lead?next:null};
}
export const GAINS={walk:.125,run:.19,grass:.05,grassRun:.08,birds:.075,music:.32};
// At home the music stays, further away; there it is night, so no birds.
const HOME_MUSIC=.45;

// Which recording a step uses, and how: `surface` is 'pavement' or 'grass'.
export function stepSound(surface,running){
  if(surface==='grass')return {bank:'grass',gain:running?GAINS.grassRun:GAINS.grass,rate:running?1.08:.96};
  return running?{bank:'run',gain:GAINS.run,rate:1}:{bank:'walk',gain:GAINS.walk,rate:1};
}
// When the next bird sings, which one, how far and on which side. A park has more of them.
export function createBirds(random=Math.random){
  let wait=1.5,last=-1;
  return (dt,park=false)=>{
    if((wait-=dt)>0)return null;
    const [least,most]=BIRDS.wait;wait=(least+random()*(most-least))*(park?.6:1);
    let call=Math.floor(random()*BIRDS.calls)%BIRDS.calls;if(call===last)call=(call+1)%BIRDS.calls;last=call;
    return {call,gain:.3+.7*random()**2,pan:random()*1.6-.8,rate:.94+random()*.12};
  };
}

// `rotate` (seconds, a test link only) shortens the five minutes of the rotation.
export function createStreetSounds({rotate=ROTATE.seconds}={}){
  const audio=audioOutput();
  if(!audio)return null;
  const nextStep=createStepClock(),nextBird=createBirds(),buffers={steps:null,birds:null,music:null},tracks={},asked=new Set(),played=[];
  let sounds=null,music=null,soundLevel=0,musicLevel=0,song=null,place=1,lastStep=-1,choice=ROTATE.id,turn={index:0,elapsed:0};
  const playing=()=>choice===ROTATE.id?ROTATE.order[turn.index]:choice;
  const bus=level=>{const g=audio.context.createGain();g.gain.value=level;g.connect(audio.context.destination);return g;};
  const file=async path=>{const response=await fetch(assetUrl(path));if(!response.ok)throw Error('HTTP '+response.status);return response.arrayBuffer();};
  // Each file is asked for once; without it the game goes on without that sound.
  const load=(name,make)=>{
    if(asked.has(name))return;
    asked.add(name);make().then(value=>{buffers[name]=value;},error=>console.warn('No '+name+' sound:',error));
  };
  // A calm loop is asked for only when it is the one chosen, and kept once loaded, so going back to it is instant.
  const loadTrack=id=>{
    const name='music:'+id;if(asked.has(name))return;
    const {file:path,rate}=MUSIC_TRACKS[id];asked.add(name);
    fetchTrack(path,rate).then(buffer=>{tracks[id]=buffer;buffers.music=buffer;},error=>console.warn('No music '+id+':',error));
  };
  const fetchTrack=async(path,rate)=>decode(await file('assets/audio/'+path),2,rate);
  const decode=(data,channels,rate)=>new OfflineAudioContext(channels,1,rate).decodeAudioData(data);
  const loadSteps=async()=>{
    const total=Object.values(STEP_BANKS).reduce((a,b)=>a+b),clips=cutClips(await file('assets/audio/street-steps.wav'),total,STREET_STEP_SECONDS).map(({rate,data})=>toBuffer(data,rate));
    return Object.fromEntries(Object.entries(STEP_BANKS).map(([bank,count])=>[bank,clips.splice(0,count)]));
  };
  function play(name,buffer,{gain,rate=1,pan=0,wait=0,offset=0,duration}){
    const {context}=audio,source=context.createBufferSource(),amount=context.createGain(),side=context.createStereoPanner();
    source.buffer=buffer;source.playbackRate.value=rate;amount.gain.value=gain;side.pan.value=pan;
    source.connect(amount).connect(side).connect(sounds);source.onended=()=>side.disconnect();
    source.start(wait?context.currentTime+wait:0,offset,duration);
    played.push(name);if(played.length>40)played.shift();
  }
  function startMusic(id){
    const {context}=audio,source=context.createBufferSource(),fade=context.createGain(),{loop}=MUSIC_TRACKS[id];
    source.buffer=tracks[id];source.loop=true;[source.loopStart,source.loopEnd]=loop;
    fade.gain.setValueAtTime(0,context.currentTime);fade.gain.linearRampToValueAtTime(GAINS.music,context.currentTime+4);
    source.connect(fade).connect(music);source.start(0,loop[0]);song={source,fade,id};
  }
  function stopMusic(){
    const {source,fade}=song,now=audio.context.currentTime;song=null;
    fade.gain.cancelScheduledValues(now);fade.gain.setTargetAtTime(0,now,.15);source.stop(now+1);source.onended=()=>fade.disconnect();
  }
  const glide=(param,value,seconds)=>param.setTargetAtTime(value,audio.context.currentTime,seconds);
  return {
    get state(){return {context:audio.context?.state??'none',soundLevel,musicLevel,music:Boolean(song),track:song?.id??null,choice,turn:{...turn},rotate,tracks:Object.keys(tracks),musicGain:music?.gain.value??0,loaded:Object.keys(buffers).filter(k=>buffers[k]),played:[...played]};},
    // Both from 0 to 1, as on the sliders; 0 is off.
    setVolume(sound,song_){
      soundLevel=loudness(sound);musicLevel=loudness(song_);
      if(sounds){glide(sounds.gain,soundLevel,.03);glide(music.gain,musicLevel*place,.03);}
    },
    // Which calm loop plays (a key of MUSIC_TRACKS); the one playing fades out and the new one fades in. Unknown keys are ignored.
    setTrack(id){if(id===ROTATE.id||id in MUSIC_TRACKS)choice=id;},
    // Once per frame. `ready`: the loading screen is gone. `stride`: the avatar's, or null while she does not walk. `birds`: she is under the open sky.
    update(dt,{ready=true,stride=null,running=false,surfaceAt=()=>'pavement',birds=true,park=false,home=false}={}){
      if(!audio.running)return;
      if(!sounds){sounds=bus(soundLevel);music=bus(musicLevel*place);}
      const now=home?HOME_MUSIC:1;
      if(now!==place){place=now;glide(music.gain,musicLevel*place,.6);}
      if(ready&&soundLevel&&!home){load('steps',loadSteps);load('birds',async()=>decode(await file('assets/audio/birds.mp3'),1,22050));}
      if(musicLevel){
                if(choice===ROTATE.id&&song){const step=rotationStep(turn,dt,new Set(Object.keys(tracks)),{seconds:rotate,lead:Math.min(ROTATE.lead,rotate/3)});turn=step;if(step.load&&ready)loadTrack(step.load);}
        const id=playing();
        if(ready)loadTrack(id);
        if(song&&song.id!==id)stopMusic();
        if(tracks[id]&&!song)startMusic(id);
      }else if(song)stopMusic();
      const wait=nextStep(home?null:stride,dt,audio.latency); // the apartment has its own steps (spec 0120)
      if(!soundLevel||home)return;
      if(wait!==null&&buffers.steps){
        const {bank,gain,rate}=stepSound(surfaceAt(),running),clips=buffers.steps[bank];
        let i=Math.floor(Math.random()*clips.length);if(i===lastStep)i=(i+1)%clips.length;lastStep=i;
        play('step-'+bank,clips[i],{wait,gain:gain*(.85+Math.random()*.3),rate:rate*(.95+Math.random()*.1)});
      }
      const bird=birds&&buffers.birds?nextBird(dt,park):null;
      if(bird)play('bird-'+bird.call,buffers.birds,{gain:GAINS.birds*bird.gain,pan:bird.pan,rate:bird.rate,offset:bird.call*BIRDS.slot,duration:BIRDS.slot-.05});
    },
  };
}
