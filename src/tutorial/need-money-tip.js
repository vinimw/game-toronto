// Spec 0183: the "you need money" offer. When a purchase fails for lack of money, her voice in the tip card says how much is missing, that a delivery pays
// PRICES.delivery, and offers to show the way to where one starts. Two buttons: "Show me the way" (`onAccept`) and "Not now" (`onDecline`). It is generic: any
// shop or the home delivery can call `offer({shopName,missing,giverName,...})`. The caller decides whether to offer at all (never with an objective already
// active); every failed attempt offers again. The card stays until it is answered, or she walks `MONEY_TIP_AWAY_METRES` away from where it came up.
import {PRICES} from '../economy.js';
import {createTipCard} from './tip-card.js';
import {createTipSounds} from './tip-sounds.js';

export const MONEY_TIP_AWAY_METRES=30;
export const ACCEPT_LABEL='Show me the way',DECLINE_LABEL='Not now';

// The words, in English.
export function needMoneyTip({shopName,missing,giverName}){
  const gap=Math.max(1,Math.ceil(missing));
  return {id:'need-money',who:'her',pose:'point',side:'left',hint:true,button:ACCEPT_LABEL,
    text:[`You need **$${gap} more** for ${shopName}.`,`A delivery pays **$${PRICES.delivery}**. Start one at **${giverName}**, where the **?** is on the map. Want me to show you the way?`]};
}

export function createNeedMoneyTip({root,touch=false,volume,soundsOn,sounds=createTipSounds({volume,enabled:soundsOn}),card=createTipCard(root)}){
  let shown=false,anchor=null,answers={};
  const close=answer=>{
    if(!shown)return;
    shown=false;card.hide();sounds.dismiss();
    const run=answers[answer];answers={};if(run)run();
  };
  return {
    card,
    get visible(){return shown;},
    // Shows the offer (again, if it is already up it only changes its answers). Returns true.
    offer({shopName,missing,giverName,position=[0,0],onAccept,onDecline}){
      anchor=position;answers={accept:onAccept,decline:onDecline};
      const fresh=!shown;shown=true;
      card.show(needMoneyTip({shopName,missing,giverName}),{touch,showSkip:true,handlers:{next:()=>close('accept'),skip:()=>close('decline')}});
      card.element.querySelector('.tip-skip').textContent=DECLINE_LABEL;
      card.element.classList.remove('hidden');
      if(fresh)sounds.appear();
      return true;
    },
    // Every frame: walking away withdraws the offer (nothing is set).
    update(position){
      if(shown&&Math.hypot(position[0]-anchor[0],position[1]-anchor[1])>MONEY_TIP_AWAY_METRES)close('away');
    },
    hide(){close('away');},
  };
}
