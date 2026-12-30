// Spec 0126: when to save. The browser every few seconds; the cloud every two minutes, soon after a milestone and when the page is
// left, always only if something changed. Timers and page events come from outside so that tests can drive it.
export const LOCAL_SECONDS=5;
export const CLOUD_SECONDS=120;
export const MILESTONE_SECONDS=3; // things found together leave in one save
export const AWAY_SECONDS=60; // away longer than this, she may have played on another device

const size=value=>value&&typeof value==='object'?Object.keys(value).length:0;
// Changes when she finds a memory, earns an achievement, reaches a place, completes a delivery, or when her money or her bag changes
// (a coffee, a ticket, a parcel picked up).
export const milestoneOf=state=>[state.unlockedMemories.length,size(state.achievements),size(state.progress.arrivals),state.progress.jobs?.completed??0,
  state.wallet,...state.inventory].join('/');
// When she last ate or drank something, free food at home included. An effect that runs out is not a milestone.
const lastMeal=state=>Math.max(0,...Object.values(state.progress.effects??{}).map(effect=>Number(effect?.startedAt)||0));

export function createAutosave({gameState,journey,place=()=>undefined,notice=()=>{},stamp=()=>{},now=()=>Date.now()}){
  let milestone=milestoneOf(gameState.state),meal=lastMeal(gameState.state),cloudAt=now(),milestoneAt=null,hiddenAt=null,offline=false;
  let seen='',paused=false,localSaved=true,stale=false;
  const usesCloud=()=>journey.online&&Boolean(journey.code);
  function stopped(){
    if(paused)return true;
    if(journey.isCurrent?.()===false){
      if(!stale)notice('stale');
      stale=true;
      return true;
    }
    return false;
  }
  function saveHere(){
    const at=place(); // undefined: not a place to come back to (a ride, a trip); the last one stays
    if(at)gameState.state.progress.location=at;
    stamp(); // the game clock (spec 0153)
    const ok=gameState.save()!==false&&!journey.storage?.volatile;
    if(!ok&&localSaved&&!usesCloud())notice('unsaved');
    localSaved=ok;
    return ok;
  }
  async function saveThere(options){
    cloudAt=now();milestoneAt=null;
    try{
      const result=await journey.sync(options);offline=false;
      if(result!=='same'&&result!=='off')notice(result);
      return result;
    }catch(error){
      console.warn('Journey not saved online:',error);
      if(!offline)notice(!localSaved?'unsaved':'offline'); // said once, until it works again
      offline=true;return 'offline';
    }
  }
  return {
    pause(){paused=true;},
    async flush(){
      if(stopped())return 'unsaved';
      saveHere();
      return usesCloud()?saveThere():localSaved?'local':'unsaved';
    },
    tick(){
      if(stopped())return null;
      // Time played only runs while something happens, so a forgotten tab does not count (and does not save).
      const {playSeconds=0,clock:_clock,...progress}=gameState.state.progress,doing=JSON.stringify([place(),gameState.state.wallet,gameState.state.inventory,progress]);
      if(seen&&doing!==seen)gameState.state.progress.playSeconds=playSeconds+LOCAL_SECONDS;
      seen=doing;
      saveHere();
      const reached=milestoneOf(gameState.state),ate=lastMeal(gameState.state);
      if(reached!==milestone||ate>meal){milestone=reached;meal=Math.max(meal,ate);milestoneAt??=now();if(!usesCloud()){milestoneAt=null;if(localSaved)notice('saved');}}
      if(!usesCloud())return null;
      const due=milestoneAt!==null&&now()-milestoneAt>=MILESTONE_SECONDS*1000||now()-cloudAt>=CLOUD_SECONDS*1000;
      return due?saveThere():null;
    },
    leave(){
      if(stopped())return null;
      if(hiddenAt===null)hiddenAt=now();
      saveHere();return usesCloud()?saveThere({keepalive:true}):null;
    },
    // Another window came to the front, maybe the same journey on another browser: it should find her where she is now.
    lookAway(){if(stopped())return null;saveHere();return usesCloud()?saveThere():null;},
    comeBack(){
      if(stopped())return null;
      const away=hiddenAt===null?0:now()-hiddenAt;hiddenAt=null;
      return usesCloud()&&away>=AWAY_SECONDS*1000?saveThere({pull:true}):null;
    },
    reconnect:()=>!stopped()&&offline&&usesCloud()?saveThere():null,
  };
}
