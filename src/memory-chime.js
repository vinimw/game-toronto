// Spec 0152: the chime that says "a memory is near". A soft run of glass bells (tools/art/build_memory_chime.mjs) that repeats while a closed
// memory is close: far away it is faint and rare, and it grows louder and more frequent as she walks up to the spot, so hearing it is enough to know.
// It follows the Sounds switch and the Sound volume of the Config, and it is not the postcard's sound (spec 0123).
import {audioOutput,loudness} from './audio-output.js';
import {assetUrl} from './asset-url.js';

export const CHIME_PATH='assets/audio/memory-chime.mp3';
const GAIN=.5,RATE=44100,START=.06;
// Seconds until the next chime, and how loud it is, for a screen strength from 0 (far) to 1 (arrived).
export const chimeEvery=strength=>6.5-3.3*Math.min(1,Math.max(0,strength));
export const chimeGain=strength=>.18+.82*Math.min(1,Math.max(0,strength))**1.4;

export function createMemoryChime(){
  const audio=audioOutput();
  if(!audio)return null;
  let buffer=null,loading=null,master=null,volume=0,wait=0;
  const load=()=>loading??=(async()=>{
    const response=await fetch(assetUrl(CHIME_PATH));
    if(!response.ok)throw Error('HTTP '+response.status);
    buffer=await new OfflineAudioContext(2,1,RATE).decodeAudioData(await response.arrayBuffer());
  })().catch(error=>{console.warn('The memory chime is not available:',error);});
  return {
    setVolume(value){volume=loudness(value);if(master)master.gain.setTargetAtTime(volume*GAIN,audio.context.currentTime,.03);},
    // Call it every frame with the strength of the screen filter (0 when no closed memory is near or the game is paused).
    update(dt,strength){
      if(strength<START||!volume){wait=0;return;}
      void load();
      if(!buffer||!audio.running)return;
      if((wait-=dt)>0)return;
      wait=chimeEvery(strength);
      const {context}=audio;
      if(!master){master=context.createGain();master.gain.value=volume*GAIN;master.connect(context.destination);}
      const source=context.createBufferSource(),level=context.createGain();
      level.gain.value=chimeGain(strength);source.buffer=buffer;source.connect(level).connect(master);
      source.onended=()=>level.disconnect();source.start();
    },
  };
}
