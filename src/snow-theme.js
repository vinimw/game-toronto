// Spec 0172: the snow theme. Snow is a theme of the world, not a permanent state: it can be on or off for a while, and without it the
// city looks as it always did. This file only decides WHETHER it snows and how much (0 to 1, fading in and out); src/snow.js draws it.
//
// What turns the snow on or off is not decided yet (the owner will choose, probably from the memories found). Until then the only
// switches are the "Snow" setting in Config and the test link `?snow=1` / `?snow=0`. When a rule exists, write it in SNOW_RULE.

// (state) => true | false | null. `state` is the saved game state (gameState.state: unlockedMemories, ...). null leaves the choice
// to the player's setting. Example for later: state=>state.unlockedMemories.includes('memory-012')?false:null
export const SNOW_RULE=null;

// "1", "on", "true" or "yes" turn the snow on; "0", "off", "false" or "no" turn it off; anything else is no choice (null).
export function parseSnowFlag(text){
  const word=String(text??'').trim().toLowerCase();
  if(['1','on','true','yes'].includes(word))return true;
  if(['0','off','false','no'].includes(word))return false;
  return null;
}
// The test link wins, then the rule, then the player's setting.
export function wantsSnow({setting=false,link=null,rule=SNOW_RULE,state=null}={}){
  if(typeof link==='boolean')return link;
  const ruled=typeof rule==='function'?rule(state):null;
  if(typeof ruled==='boolean')return ruled;
  return Boolean(setting);
}

export function createSnowTheme({fadeSeconds=3}={}){
  let target=0,amount=0;
  return {
    get amount(){return amount;},
    get target(){return target;},
    get enabled(){return target>0;},
    // `instant` skips the fade (the first choice at load, a test link).
    set(on,{instant=false}={}){target=on?1:0;if(instant)amount=target;},
    // Once a frame, with the seconds that passed. The snow comes and goes over `fadeSeconds`, never in a flash.
    advance(seconds){
      if(!(seconds>0)||amount===target)return amount;
      const step=seconds/fadeSeconds;
      amount=target>amount?Math.min(target,amount+step):Math.max(target,amount-step);
      return amount;
    },
  };
}
export const snowTheme=createSnowTheme();
