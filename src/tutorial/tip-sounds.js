// Spec 0182: two small sounds for the tip card, made of soft sine notes (no files): a rising pair when a tip appears and one falling note
// when it is dismissed. They use the game's one audio output and its sound volume; nothing plays until the browser lets the page make sound.
import {audioOutput,loudness} from '../audio-output.js';

function note(context,{at,freq,toFreq=freq,length,peak}){
  const osc=context.createOscillator(),gain=context.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(freq,at);osc.frequency.exponentialRampToValueAtTime(toFreq,at+length);
  gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(peak,at+.02);gain.gain.exponentialRampToValueAtTime(.0001,at+length);
  osc.connect(gain).connect(context.destination);osc.start(at);osc.stop(at+length+.05);
}
export const TIP_SOUND_GAP_MS=450; // the pause between a tip going away and the next one coming in

export function createTipSounds({volume=()=>.55,enabled=()=>true,output=audioOutput}={}){
  const play=notes=>{
    const out=output();if(!out?.running||!enabled())return;
    const level=loudness(volume())*.18;if(level<=0)return;
    const now=out.context.currentTime+.01;
    for(const n of notes)note(out.context,{...n,at:now+(n.delay??0),peak:level});
  };
  return {
    appear:()=>play([{freq:659.25,length:.22},{freq:880,length:.34,delay:.1}]),   // E5 then A5
    dismiss:()=>play([{freq:587.33,toFreq:440,length:.2}]),                       // D5 falling to A4
  };
}
