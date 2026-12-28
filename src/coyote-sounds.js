// Spec 0234: one generated two-coyote call loop, heard only during the one-time approach.
import {audioOutput,loudness} from './audio-output.js';
import {assetUrl} from './asset-url.js';
export const COYOTE_CALLS='assets/audio/coyote-calls.mp3';
export const coyoteCallGain=distance=>.2+.8/(1+(Math.max(0,distance)/32)**2);
export function createCoyoteSounds(){
  const audio=audioOutput();if(!audio)return null;
  let volume=0,pending=null,buffer=null,playing=null;
  const stop=()=>{
    if(!playing)return;
    const sound=playing;playing=null;
    const now=audio.context.currentTime;
    sound.gain.gain.cancelScheduledValues(now);sound.gain.gain.setTargetAtTime(0,now,.035);
    sound.source.stop(now+.16);
  };
  const prepare=()=>{
    if(!volume||!audio.context)return Promise.resolve(null);
    pending??=fetch(assetUrl(COYOTE_CALLS)).then(response=>{
      if(!response.ok)throw Error('Coyote calls HTTP '+response.status);
      return response.arrayBuffer();
    }).then(data=>audio.context.decodeAudioData(data)).then(value=>buffer=value).catch(error=>{console.warn('Coyote calls unavailable:',error);return null;});
    return pending;
  };
  return {
    get state(){return {loaded:Boolean(buffer),playing:Boolean(playing),volume,running:audio.running,available:Boolean(audio.context)};},
    setVolume(value){volume=loudness(value)*.45;if(!volume)stop();},
    prepare,
    update({active,paused=false,distance=90,pan=0}){
      if(!active||paused||!volume||!audio.running){stop();return;}
      if(!buffer){void prepare();return;}
      const context=audio.context;
      if(!playing){
        const source=context.createBufferSource(),gain=context.createGain(),stereo=context.createStereoPanner();
        source.buffer=buffer;source.loop=true;gain.gain.value=0;
        source.connect(gain).connect(stereo).connect(context.destination);
        source.onended=()=>{source.disconnect();gain.disconnect();stereo.disconnect();};
        source.start();playing={source,gain,stereo};
      }
      playing.gain.gain.setTargetAtTime(volume*coyoteCallGain(distance),context.currentTime,.08);
      playing.stereo.pan.setTargetAtTime(Math.max(-1,Math.min(1,pan)),context.currentTime,.08);
    },
    stop,
  };
}
