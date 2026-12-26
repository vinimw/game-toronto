// Spec 0183: the "you need money" tip. When a purchase fails for lack of money, her voice in the tip card says how much is missing and where to
// earn it (a delivery pays PRICES.delivery). It is generic: any shop or the home delivery can call `offer({shopName,missing,...})`. It shows to every
// player (not only in the tutorial), once per visit: after it is dismissed (or has run out) it stays quiet until the player has walked away from the spot.
import {PRICES} from '../economy.js';
import {createTipCard} from './tip-card.js';
import {createTipSounds} from './tip-sounds.js';

export const MONEY_TIP_SECONDS=14;   // it goes away by itself
export const MONEY_TIP_REARM_METRES=30; // how far she walks before the same tip may come again

// The words, in English. `giverName` is the nearest place that offers a delivery (a "?" on the map); `onJob`: she already carries a parcel.
export function needMoneyTip({shopName,missing,giverName=null,onJob=false}){
  const gap=Math.max(1,Math.ceil(missing));
  const where=onJob?'Finish the delivery you carry first.':giverName?`Start one at **${giverName}**, where the **?** is on the map.`:'Look for a **?** on the map to start one.';
  return {id:'need-money',who:'her',pose:'point',side:'left',button:'Got it',last:true,hint:true,
    text:[`You need **$${gap} more** for ${shopName}.`,`Deliveries pay **$${PRICES.delivery}** each. ${where}`]};
}

export function createNeedMoneyTip({root,touch=false,volume,soundsOn,sounds=createTipSounds({volume,enabled:soundsOn}),card=createTipCard(root)}){
  let seconds=0,shown=false,quiet=null; // quiet: where the last tip was shown; no new one until she leaves it
  const hide=()=>{if(!shown)return;card.hide();shown=false;sounds.dismiss();};
  const handlers={next:hide,skip:hide};
  return {
    card,
    get visible(){return shown;},
    // Returns whether the tip was shown now (false while it is already up, or quiet after it was dismissed here).
    offer({shopName,missing,giverName=null,onJob=false,position=[0,0]}){
      if(shown||quiet)return false;
      quiet=position;seconds=0;shown=true;
      card.show(needMoneyTip({shopName,missing,giverName,onJob}),{touch,showSkip:false,handlers});
      card.element.classList.remove('hidden');sounds.appear();
      return true;
    },
    // Every frame: it runs out by itself, and walking away re-arms it.
    update(dt,position){
      if(shown){seconds+=dt;if(seconds>=MONEY_TIP_SECONDS)hide();}
      if(!shown&&quiet&&Math.hypot(position[0]-quiet[0],position[1]-quiet[1])>MONEY_TIP_REARM_METRES)quiet=null;
    },
    hide,
  };
}
