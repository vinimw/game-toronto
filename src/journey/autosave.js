// Spec 0126: when to save. The browser every few seconds; the cloud every two minutes, soon after a milestone and when the page is
// left, always only if something changed. Timers and page events come from outside so that tests can drive it.
export const LOCAL_SECONDS=5;
export const CLOUD_SECONDS=120;
export const MILESTONE_SECONDS=3; // things found together leave in one save
export const AWAY_SECONDS=60; // away longer than this, she may have played on another device

const size=value=>value&&typeof value==='object'?Object.keys(value).length:0;
// Changes when she finds a memory, earns an achievement, reaches a place or completes a delivery.
export const milestoneOf=state=>[state.unlockedMemories.length,size(state.achievements),size(state.progress.arrivals),state.progress.jobs?.completed??0].join('/');

export function createAutosave({gameState,journey,place=()=>undefined,notice=()=>{},now=()=>Date.now()}){
  let milestone=milestoneOf(gameState.state),cloudAt=now(),milestoneAt=null,hiddenAt=null,offline=false;
  let seen='';
  const usesCloud=()=>journey.online&&Boolean(journey.code);
  function saveHere(){
    const at=place(); // undefined: not a place to come back to (a ride, a trip); the last one stays
    if(at)gameState.state.progress.location=at;
    gameState.save();
  }
  async function saveThere(options){
    cloudAt=now();milestoneAt=null;
    try{
      const result=await journey.sync(options);offline=false;
      if(result!=='same'&&result!=='off')notice(result);
      return result;
    }catch(error){
      console.warn('Journey not saved online:',error);
      if(!offline)notice('offline'); // said once, until it works again
      offline=true;return 'offline';
    }
  }
  return {
    tick(){
      // Time played only runs while something happens, so a forgotten tab does not count (and does not save).
      const {playSeconds=0,...progress}=gameState.state.progress,doing=JSON.stringify([place(),gameState.state.wallet,gameState.state.inventory,progress]);
      if(seen&&doing!==seen)gameState.state.progress.playSeconds=playSeconds+LOCAL_SECONDS;
      seen=doing;
      saveHere();
      const reached=milestoneOf(gameState.state);
      if(reached!==milestone){milestone=reached;milestoneAt??=now();if(!usesCloud()){milestoneAt=null;notice('saved');}}
      if(!usesCloud())return null;
      const due=milestoneAt!==null&&now()-milestoneAt>=MILESTONE_SECONDS*1000||now()-cloudAt>=CLOUD_SECONDS*1000;
      return due?saveThere():null;
    },
    leave(){
      if(hiddenAt===null)hiddenAt=now();
      saveHere();return usesCloud()?saveThere({keepalive:true}):null;
    },
    comeBack(){
      const away=hiddenAt===null?0:now()-hiddenAt;hiddenAt=null;
      return usesCloud()&&away>=AWAY_SECONDS*1000?saveThere({pull:true}):null;
    },
    reconnect:()=>offline&&usesCloud()?saveThere():null,
  };
}
