// Spec 0218: the help for the first café drink. Drinks bought in a shop wait in the inventory, so the first purchase has the character explain the
// inventory and guide her to drink one from there; after that first drink he comes back and gives one on the house. It happens once: after the
// gift is acknowledged (or after the first drink, for a save that is closed in between) it never shows again.
//   progress.coffeeHelp = {stage:'intro'|'guide'|'gift'|'done', granted?}   absent = the first café drink has not been bought yet
import {createTipCard} from './tip-card.js';
import {createTipSounds,TIP_SOUND_GAP_MS} from './tip-sounds.js';
import {isCafe,addItem} from '../inventory.js';

export const INTRO_TIP={id:'coffee-intro',who:'him',pose:'explain',side:'left',button:'Next',
  text:['Nice, your first coffee! Everything you buy goes into your **Inventory**.','There you can see all your items and use them to get bonuses.']};
export const GUIDE_TIP={id:'coffee-guide',who:'him',pose:'point',side:'left',target:'btn-bag',button:'Got it',
  text:['Let’s try it. Open your **Inventory** (**I**), pick the coffee and press **Use**.'],
  touch:['Let’s try it. Tap **Inventory**, pick the coffee and tap **Use**.']};
export const GIFT_TIP={id:'coffee-gift',who:'him',pose:'thumb',side:'left',button:'Thanks!',
  text:['Good, right? Here’s another one on the house.','You can always buy more when you need them. You can carry up to 10 drinks at a time.']};
export const BAG_HINT='Select your coffee, then press Use to drink it.';

export function createCoffeeHelp({progress,save,grant}){
  const raw=()=>{const p=progress().coffeeHelp;return p&&typeof p==='object'&&!Array.isArray(p)?p:null;};
  const set=patch=>{progress().coffeeHelp={...(raw()??{}),...patch};save();};
  let guideDismissed=false;
  return {
    get stage(){return raw()?.stage??null;},
    // The tip to show now (null once it is over, or while the guide was dismissed in this session).
    get tip(){
      switch(raw()?.stage){
        case 'intro':return INTRO_TIP;
        case 'guide':return guideDismissed?null:GUIDE_TIP;
        case 'gift':return GIFT_TIP;
        default:return null;
      }
    },
    // A café drink was bought: only the very first one starts the help.
    bought(itemId,catalogue){if(!raw()&&isCafe(itemId,catalogue))set({stage:'intro'});},
    // The button of the current tip.
    next(){
      const stage=raw()?.stage;
      if(stage==='intro')set({stage:'guide'});
      else if(stage==='guide')guideDismissed=true;
      else if(stage==='gift')set({stage:'done'});
    },
    // A café drink was drunk from the inventory: the first one earns the gift (given right away, so a reload cannot repeat it).
    drank(itemId,catalogue){
      const stage=raw()?.stage;
      if(!isCafe(itemId,catalogue)||!stage||stage==='gift'||stage==='done')return false;
      set({stage:'gift',granted:Boolean(grant(itemId))});
      return true;
    },
    // A line under the inventory while the help is on.
    bagHint:()=>{const stage=raw()?.stage;return stage==='intro'||stage==='guide'?BAG_HINT:'';},
  };
}

// The card. Shown when nothing else covers the screen; the gift sits above an open window, because it comes right after the drink.
export function createCoffeeHelpUi({root,help,touch=false,covered=()=>false,volume,soundsOn,byId=id=>document.getElementById(id),
  sounds=createTipSounds({volume,enabled:soundsOn}),card=createTipCard(root)}){
  let shownId=null,lit=null,quietUntil=0;
  const light=target=>{
    if(lit===target)return;
    if(lit)byId(lit)?.classList.remove('tutorial-spotlight');
    lit=target;
    if(lit)byId(lit)?.classList.add('tutorial-spotlight');
  };
  const handlers={next(){sounds.dismiss();quietUntil=performance.now()+TIP_SOUND_GAP_MS;help.next();},skip(){}};
  const hide=()=>{if(shownId){card.hide();shownId=null;}light(null);};
  return {
    card,
    update(){
      const tip=help.tip,over=tip?.id===GIFT_TIP.id;
      if(!tip||(covered()&&!over)||performance.now()<quietUntil){hide();return;}
      const fresh=shownId!==tip.id;
      card.show(tip,{touch,showSkip:false,handlers});
      card.element.classList.toggle('tip-over-modal',over);card.element.classList.remove('hidden');
      light(tip.target??null);
      shownId=tip.id;
      if(fresh)sounds.appear();
    },
    hide,
  };
}
