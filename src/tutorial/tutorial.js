// Spec 0182: the tutorial's state machine. No DOM, no scene: it reads and writes `progress.tutorial` of the saved game and says which tip
// is current. A tip with `waitFor` lets go only after the player did the thing (or after a few seconds, so nobody gets stuck).
//   progress.tutorial = {step, replay?, leftHome?, seen?}   absent = never started (an old save), `step` = index in tipsFor(replay); `seen` = {tipId:true} (spec 0180)
import {tipsFor,BED_MEMORY,LEAVE_HOME_TIP,MAP_TIPS,METRO_TIP,AFTER_BED_TIP} from './tips.js';

export const TUTORIAL_VERSION=2; // Spec 0239: two hint lessons inserted before the bed.
export const WAIT_FALLBACK_SECONDS=8;
export const MOVE_DISTANCE=3; // metres walked before the movement tip is satisfied

export function createTutorial({progress,save,isUnlocked=()=>false,tips=tipsFor,allowLeaveTip=()=>true}){
  const data=()=>progress();
  const raw=()=>{
    const p=data().tutorial;if(!p||typeof p!=='object'||Array.isArray(p))return null;
    // Map old numeric positions by their original card IDs, including a journey imported while the game is already open.
    if(!(p.version>=TUTORIAL_VERSION)&&tips===tipsFor){
      const current=tips(Boolean(p.replay)),legacy=current.filter(tip=>!tip.hintLesson);
      const oldStep=Number.isInteger(p.step)?Math.max(0,p.step):0;
      p.step=oldStep>=legacy.length?current.length:current.findIndex(tip=>tip.id===legacy[oldStep].id);
      p.version=TUTORIAL_VERSION;save();
    }
    return p;
  };
  raw();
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
    start({replay=false}={}){data().tutorial={version:TUTORIAL_VERSION,step:0,...(replay?{replay:true}:{})};resetWait();save();},
    get tip(){return done()?null:list()[index()]??null;},
    get position(){return {index:index(),total:list().length};},
    get replay(){return Boolean(raw()?.replay);},
    // The house stays shut (door, the five other memories) from the start until the bed memory is found. A replay never locks anything.
    locksHome:()=>Boolean(raw())&&!raw().replay&&!isUnlocked(BED_MEMORY),
    // The objective chip: shown while the bed memory is the thing to do.
    bedObjective:()=>Boolean(raw())&&!raw().replay&&!isUnlocked(BED_MEMORY),
    // Spec 0180: the one-shot tips (map, subway trip, after the bed). `seen` is saved with the tutorial; an old save has no tutorial, so none shows.
    seen:id=>Boolean(raw()?.seen?.[id]),
    markSeen(id){if(!raw()||api.seen(id))return;data().tutorial.seen={...(raw().seen??{}),[id]:true};save();},
    // The tip of a view: 'map' (the tutorial's subway map), 'travel' (the trip diagram) or 'home' (back in the house, bed memory found).
    sideTip(view){
      if(!raw())return null;
      if(view==='map')return MAP_TIPS.find(tip=>!api.seen(tip.id))??null;
      if(view==='travel')return api.seen(METRO_TIP.id)?null:METRO_TIP;
      if(view==='home')return !raw().replay&&isUnlocked(BED_MEMORY)&&!api.seen(AFTER_BED_TIP.id)?AFTER_BED_TIP:null;
      return null;
    },
    // Spec 0181: the tip for the first walk out of the house, once the bed memory is found. Never in a replay or for a save with no tutorial.
    leaveTip:()=>allowLeaveTip()&&raw()&&!raw().replay&&!raw().leftHome&&isUnlocked(BED_MEMORY)?LEAVE_HOME_TIP:null,
    finishLeaveTip(){if(!raw())return;data().tutorial.leftHome=true;save();},
    // After the balcony memory: a hint about what is still missing at home (cooking, coffee, delivery). Once, and only for the tutorial's player.
    get hint(){
      const p=raw();if(!p||p.replay||p.homeHint||api.tip||!isUnlocked(BED_MEMORY)||!isUnlocked('home-balcony'))return null;
      const text=homeHintText(HOME_THINGS.filter(thing=>!isUnlocked(thing.memory)).map(thing=>thing.phrase));
      return text?{id:'home-hint',hint:true,who:'him',pose:'explain',side:'left',button:'Got it',last:true,text:[text]}:null;
    },
    dismissHint(){if(!raw())return;data().tutorial.homeHint=true;save();},
    // The tutorial consumes its own light-bulb click. No paid-hint state is touched.
    useHintButton(){
      const tip=api.tip;if(!tip?.hintLesson)return false;
      if(tip.waitFor==='hint-button')api.advance();
      return true;
    },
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
      if(tip.waitFor==='hint-button')return false;
      return true;
    },
    // Called every frame: what the player did. Returns true when the tip should move on by itself.
    update(dt,{movedMetres=0,looking=false,modalOpen=false}={}){
      const tip=api.tip;if(!tip?.waitFor&&!tip?.completeOnOpen)return false;
      waited+=dt;
      if(movedMetres>=MOVE_DISTANCE)seen.moved=true;
      if(looking)seen.looked=true;
      if(modalOpen)seen.albumOpened=true;
      seen.modalNow=modalOpen;
      // A tip about a panel is done as soon as the panel was opened and closed (waitFor 'album' also needs it, completeOnOpen does not).
      return tip.waitFor==='album'||tip.completeOnOpen?(seen.albumOpened&&!modalOpen):false;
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

// What can still be done at home for a memory, in the words of the hint after the balcony memory.
export const HOME_THINGS=[{memory:'home-kitchen',phrase:'cook'},{memory:'home-coffee',phrase:'make coffee'},{memory:'home-delivery',phrase:'order delivery'}];
export function homeHintText(phrases){
  if(!phrases.length)return null;
  const list=phrases.length===1?phrases[0]:phrases.length===2?`${phrases[0]} or ${phrases[1].startsWith('order')?'even ':''}${phrases[1]}`:`${phrases[0]}, ${phrases[1]} or even ${phrases[2]}`;
  return `Congratulations! Did you know you can ${list}? Look around the house and try to find all the memories.`;
}
// A brand new player starts with an empty wallet (the owner's rule) and the tutorial. Returns whether it started.
export function beginJourney(tutorial,state,{force=false}={}){
  const fresh=tutorial.isNewPlayer(state);
  if(fresh)state.wallet=0;
  if(fresh||force){tutorial.start();return true;}
  return false;
}
