// Spec 0241: reuse the hint's appearance chime, retaining only the current page until audio is allowed.
import {audioOutput} from '../audio-output.js';
import {createTipSounds} from '../tutorial/tip-sounds.js';
export function createIntroSounds({volume=()=>.55,enabled=()=>true,output=audioOutput,events=globalThis,sounds=createTipSounds({volume,enabled,output})}={}){
 const out=output(); // Register audio unlock before the player's next gesture.
 let pending=false,stopped=false,context=null;
 const flush=()=>{
  if(stopped||!pending)return;
  if(!enabled()||volume()<=0){pending=false;return;}
  if(!out?.running)return;
  pending=false;sounds.appear();
 };
 const watch=()=>{
  if(context!==out?.context){context?.removeEventListener('statechange',flush);context=out?.context;context?.addEventListener('statechange',flush);}
  flush();
 };
 const wake=event=>{
  // A first gesture on Next/Back/Skip belongs to the new page, not an old queued chime.
  if(event.target?.closest?.('.il button, .selection-start')||event.type==='keydown'&&['ArrowRight','ArrowLeft','Enter'].includes(event.key))pending=false;
  queueMicrotask(()=>{if(!stopped)watch();});
 };
 for(const type of ['pointerup','touchend','keydown'])events.addEventListener(type,wake,{capture:true,passive:true});
 return {
  appear(){if(stopped)return;pending=true;watch();},
  dispose(){stopped=true;pending=false;context?.removeEventListener('statechange',flush);for(const type of ['pointerup','touchend','keydown'])events.removeEventListener(type,wake,{capture:true});},
 };
}
