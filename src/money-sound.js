// Spec 0231: the sound of getting paid ("cha-ching"), made of a few bright notes and a little shimmer (no files): two quick coin notes, then a
// rising run of high notes. Same rules as the tip sounds: the game's one audio output, its sound volume and switch, silent until the browser
// lets the page make sound.
import {audioOutput,loudness} from './audio-output.js';

function note(context,{at,freq,length,peak,type='triangle'}){
  const osc=context.createOscillator(),gain=context.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,at);
  gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(peak,at+.008);gain.gain.exponentialRampToValueAtTime(.0001,at+length);
  osc.connect(gain).connect(context.destination);osc.start(at);osc.stop(at+length+.05);
}
// B5 and E6 (the register-bell "cha-ching"), then a quick shimmer of E7, G#7 and B7.
export const MONEY_NOTES=Object.freeze([
  {freq:987.77,length:.12,delay:0},{freq:1318.51,length:.5,delay:.09},
  {freq:2637,length:.18,delay:.2,gain:.45},{freq:3322.4,length:.18,delay:.26,gain:.4},{freq:3951,length:.3,delay:.32,gain:.35},
]);

export function createMoneySound({volume=()=>.55,enabled=()=>true,output=audioOutput}={}){
  return {
    play(){
      const out=output();if(!out?.running||!enabled())return false;
      const level=loudness(volume())*.22;if(level<=0)return false;
      const now=out.context.currentTime+.01;
      for(const n of MONEY_NOTES)note(out.context,{at:now+n.delay,freq:n.freq,length:n.length,peak:level*(n.gain??1)});
      return true;
    },
  };
}
