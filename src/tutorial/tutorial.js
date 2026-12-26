// Spec 0182: the tutorial's state machine. No DOM, no scene: it reads and writes `progress.tutorial` of the saved game and says which tip
// is current. A tip with `waitFor` lets go only after the player did the thing (or after a few seconds, so nobody gets stuck).
//   progress.tutorial = {step, replay?}   absent = never started (an old save), `step` = index in tipsFor(replay)
import {tipsFor,BED_MEMORY} from './tips.js';

export const WAIT_FALLBACK_SECONDS=8;
export const MOVE_DISTANCE=3; // metres walked before the movement tip is satisfied

export function createTutorial({progress,save,isUnlocked=()=>false,tips=tipsFor}){
  const data=()=>progress(),raw=()=>{const p=data().tutorial;return p&&typeof p==='object'&&!Array.isArray(p)?p:null;};
  const list=()=>tips(Boolean(raw()?.replay));
  let seen={albumOpened:false,moved:false,looked:false},waited=0;
  const resetWait=()=>{seen={albumOpened:false,moved:false,looked:false};waited=0;};
  const index=()=>{const p=raw();return p&&Number.isInteger(p.step)?Math.max(0,p.step):0;};
  const done=()=>{const p=raw();return !p||index()>=list().length||(list()[index()]?.last&&isUnlocked(BED_MEMORY)&&!p.replay);};
  const api={
    // A new player: no tutorial yet, nothing found, nothing discovered. Old saves never see it.
    // Also nobody who already walked the city (an arrival other than the apartment, or a saved place outside it).
    isNewPlayer:({unlockedMemories=[],discoveredMemories=[],progress:saved={}}={})=>!raw()&&!unlockedMemories.length&&!discoveredMemories.length&&
      !Object.keys(saved.arrivals??{}).some(id=>id!=='parkwood-6')&&(!saved.location?.region||saved.location.region==='parkwood-home'),
    started:()=>Boolean(raw()),
    start({replay=false}={}){data().tutorial={step:0,...(replay?{replay:true}:{})};resetWait();save();},
    get tip(){return done()?null:list()[index()]??null;},
    get position(){return {index:index(),total:list().length};},
    get replay(){return Boolean(raw()?.replay);},
    // The house stays shut (door, the five other memories) from the start until the bed memory is found. A replay never locks anything.
    locksHome:()=>Boolean(raw())&&!raw().replay&&!isUnlocked(BED_MEMORY),
    // The objective chip: shown while the bed memory is the thing to do.
    bedObjective:()=>Boolean(raw())&&!raw().replay&&!isUnlocked(BED_MEMORY),
    advance(){if(!raw())return;data().tutorial.step=index()+1;resetWait();save();},
    // Skipping jumps to the last tip. Nothing is unlocked by it: the house stays locked until the bed memory.
    skip(){if(!raw())return;const last=list().length-1;data().tutorial.step=Math.max(0,last);resetWait();save();},
    // Can the current tip be dismissed now? A waiting tip says no until the player did the thing.
    canContinue(){
      const tip=api.tip;if(!tip)return false;
      if(!tip.waitFor)return true;
      if(waited>=WAIT_FALLBACK_SECONDS)return true;
      if(tip.waitFor==='move-and-look')return seen.moved&&seen.looked;
      if(tip.waitFor==='album')return seen.albumOpened&&!seen.modalNow;
      return true;
    },
    // Called every frame: what the player did. Returns true when the tip should move on by itself.
    update(dt,{movedMetres=0,looking=false,modalOpen=false}={}){
      const tip=api.tip;if(!tip?.waitFor)return false;
      waited+=dt;
      if(movedMetres>=MOVE_DISTANCE)seen.moved=true;
      if(looking)seen.looked=true;
      if(modalOpen)seen.albumOpened=true;
      seen.modalNow=modalOpen;
      return tip.waitFor==='album'?(seen.albumOpened&&!modalOpen):false;
    },
  };
  return api;
}

// The locked house, as pure rules (main.js only asks them). While `locked`: the bed is the only memory in the house, the door answers with
// a notice, every other home spot (stove, coffee, table, phone, balcony…) offers nothing, and the other memories' markers stay quiet.
export const LOCK_LABEL='Find your first memory at the bed';
export const LOCK_TOAST='Find your first memory at the bed before you go out.';
export const homeMemoryPoints=(points,locked)=>locked?points.filter(point=>point.memory.id===BED_MEMORY):points;
export const homeOfferWhileLocked=spotId=>spotId==='door'?{kind:'home',homeId:'door',label:LOCK_LABEL}:null;
export const markerUnlocked=(isUnlocked,locked)=>locked?id=>id!==BED_MEMORY||isUnlocked(id):isUnlocked;
