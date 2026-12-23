// Spec 0123: the sound of a memory postcard arriving: paper sliding and turning, the stamp, and a small prize melody that is richer on rarer cards.
// One file per rarity holds the whole entrance, already in time with the animation (tools/art/build_postcard_sounds.mjs).
import {audioOutput,loudness} from './audio-output.js';
import {assetUrl} from './asset-url.js';

// Seconds from the start of the entrance. They repeat the times of memory.css (`--arrive` and the stamp's animation), and a test compares them:
// when the animation changes, change them here and build the files again.
export const ARRIVE={normal:1.35,rare:2.1,legendary:3.1},STAMP_AFTER=.32;
export const soundPath=rarity=>'assets/audio/postcard-'+rarity+'.mp3';
const GAIN=.55,RATE=44100,LATEST=.6; // a file that arrives later than this many seconds into the entrance is not played

export function createPostcardSounds(){
  const audio=audioOutput();
  if(!audio)return null;
  const files=new Map(); // rarity → promise of its buffer, or of null when it could not be loaded (it is not asked for again)
  let master=null,volume=0,playing=null,turn=0;
  function load(rarity){
    if(!files.has(rarity))files.set(rarity,(async()=>{
      const response=await fetch(assetUrl(soundPath(rarity)));
      if(!response.ok)throw Error('HTTP '+response.status);
      return new OfflineAudioContext(2,1,RATE).decodeAudioData(await response.arrayBuffer());
    })().catch(error=>{console.warn('The postcard arrives without sound:',error);return null;}));
    return files.get(rarity);
  }
  function stop(seconds=.12){
    turn++;
    if(!playing)return;
    const {source,fade}=playing,now=audio.context.currentTime;playing=null;
    fade.gain.setValueAtTime(1,now);fade.gain.linearRampToValueAtTime(0,now+seconds);source.stop(now+seconds);
  }
  return {
    get state(){return {volume,playing:playing?.rarity??null,loaded:[...files.keys()]};},
    setVolume(value){volume=loudness(value);if(master)master.gain.setTargetAtTime(volume*GAIN,audio.context.currentTime,.03);},
    // Asks for the file before it is needed, so that the first sheet of paper is heard on time.
    prepare(rarity){if(volume)void load(rarity);},
    // Call it when the animation starts. A file that is a little late joins the animation where it is.
    async play(rarity){
      stop();
      if(!volume)return;
      const mine=turn,started=performance.now(),buffer=await load(rarity),late=(performance.now()-started)/1000;
      if(!buffer||mine!==turn||!audio.running||late>LATEST)return;
      const {context}=audio;
      if(!master){master=context.createGain();master.gain.value=volume*GAIN;master.connect(context.destination);}
      const source=context.createBufferSource(),fade=context.createGain(),sound={rarity,source,fade};
      source.buffer=buffer;source.connect(fade).connect(master);
      source.onended=()=>{fade.disconnect();if(playing===sound)playing=null;};
      source.start(0,late);playing=sound;
    },
    stop,
  };
}
