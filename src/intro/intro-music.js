// Spec 0242: reuse the project's approved Evening piano loop, quietly, until the journey begins.
import {audioOutput,loudness} from '../audio-output.js';
import {assetUrl} from '../asset-url.js';
import {MUSIC} from '../street-sounds.js';
export const INTRO_MUSIC_GAIN=.10;
const loadMusic=async()=>{
 const response=await fetch(assetUrl('assets/audio/'+MUSIC.file));
 if(!response.ok)throw Error('HTTP '+response.status);
 return new OfflineAudioContext(2,1,MUSIC.rate).decodeAudioData(await response.arrayBuffer());
};
export function createIntroMusic({volume=()=>.4,enabled=()=>true,output=audioOutput,load=loadMusic}={}){
 const audio=output();let asked=false,buffer=null,source=null,gain=null,level=null,stopped=false;
 function stop(){
  if(!source)return;
  const node=source,bus=gain,now=audio.context.currentTime;source=null;gain=null;level=null;
  bus.gain.cancelScheduledValues(now);bus.gain.setTargetAtTime(0,now,.06);
  node.onended=()=>{node.disconnect();bus.disconnect();};node.stop(now+.4);
 }
 return {
  update(){
   if(stopped)return;
   const target=enabled()?INTRO_MUSIC_GAIN*loudness(volume()):0;
   if(!target){stop();return;}
   if(!audio?.running)return;
   if(!asked){asked=true;void load().then(value=>{if(!stopped)buffer=value;},()=>{});}
   if(!buffer)return;
   const {context}=audio,now=context.currentTime;
   if(!source){
    source=context.createBufferSource();gain=context.createGain();source.buffer=buffer;source.loop=true;
    [source.loopStart,source.loopEnd]=MUSIC.loop;
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(target,now+1.5);
    source.connect(gain).connect(context.destination);source.start(0,MUSIC.loop[0]);level=target;
   }else if(level!==target){gain.gain.setTargetAtTime(target,now,.15);level=target;}
  },
  dispose(){if(stopped)return;stopped=true;stop();buffer=null;},
 };
}
