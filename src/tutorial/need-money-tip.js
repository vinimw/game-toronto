// Spec 0183: the "you need money" offer. When a purchase fails for lack of money, her voice in the tip card says how much is missing, that a delivery pays
// PRICES.delivery, and offers to show the way to where one starts. Two buttons: "Show me the way" (`onAccept`) and "Not now" (`onDecline`). It is generic: any
// shop or the home delivery can call `offer({shopName,missing,giverName,...})`. The caller decides whether to offer at all (never with an objective already
// active); every failed attempt offers again. The card stays until it is answered, or she walks `MONEY_TIP_AWAY_METRES` away from where it came up
// (unless the offer has `stay`: the ones after a delivery wait for an answer).
import {REWARD_RANGE_TEXT} from '../delivery-stories.js';
import {createTipCard} from './tip-card.js';
import {createTipSounds} from './tip-sounds.js';

export const MONEY_TIP_AWAY_METRES=30;
export const ACCEPT_LABEL='Show me the way',DECLINE_LABEL='Not now',PIN_LABEL='Mark it on the map';

// The words, in English. `kind`: 'info' (the memory is already found: only says where work is, no mission, no objective), 'first' (cannot pay at the counter), 'again' (a delivery is done and it is still not enough), 'return' (enough now).
export function needMoneyTip({shopName,missing,giverName,kind='first',productName='Ddujjonku',pin=false}){
  const gap=Math.max(1,Math.ceil(missing));
  if(kind==='info')return {id:'need-money',who:'her',pose:'point',side:'left',hint:true,button:pin?PIN_LABEL:'Got it',
    text:[`You need **$${gap} more** for ${shopName}.`,`A delivery pays **${REWARD_RANGE_TEXT}**. There is a **Special Deliveries** stand at **${giverName}**, marked on the map.${pin?' Want me to mark it for you?':''}`]};
  const text=kind==='return'
    ?['Now we have what we need.',`Let's go back to **${shopName}** and buy a **${productName}**. Want me to show you the way?`]
    :kind==='again'
      ?[`Looks like we still don't have enough to buy at **${shopName}** (a **${productName}**): we need **$${gap} more**.`,`We'll have to do one more delivery. It pays **${REWARD_RANGE_TEXT}**. Start it at **${giverName}**. Want me to show you the way?`]
      :[`You need **$${gap} more** for ${shopName}.`,`A delivery pays **${REWARD_RANGE_TEXT}**. Start one at **${giverName}**, at the **Special Deliveries** stand on the map. Want me to show you the way?`];
  return {id:'need-money',who:'her',pose:'point',side:'left',hint:true,button:ACCEPT_LABEL,text};
}

export function createNeedMoneyTip({root,touch=false,volume,soundsOn,sounds=createTipSounds({volume,enabled:soundsOn}),card=createTipCard(root)}){
  let shown=false,anchor=null,answers={},stays=false;
  const close=answer=>{
    if(!shown)return;
    shown=false;card.hide();sounds.dismiss();
    const run=answers[answer];answers={};if(run)run();
  };
  return {
    card,
    get visible(){return shown;},
    // Shows the offer (again, if it is already up it only changes its answers). Returns true.
    // `memoryLocked`: an offer (and a mission or an objective) exists only when the purchase is tied to a memory she has not unlocked yet. With
    // `memoryLocked:false` it is only a tip about where work is: 'Got it', or 'Mark it on the map' when the caller gives `onAccept` (a map pin).
    offer({shopName,missing,giverName,kind,productName,position=[0,0],stay=false,memoryLocked=true,onAccept,onDecline}){
      // Only a tip: with `onAccept` it can pin the pickup on the map (a pin, never a mission or an objective); the caller passes nothing else.
      if(!memoryLocked){kind='info';stay=false;}
      const pin=kind==='info'&&Boolean(onAccept);
      anchor=position;stays=stay;answers={accept:onAccept,decline:onDecline};
      const fresh=!shown;shown=true;
      card.show(needMoneyTip({shopName,missing,giverName,kind,productName,pin}),{touch,showSkip:kind!=='info'||pin,handlers:{next:()=>close('accept'),skip:()=>close('decline')}});
      if(kind!=='info'||pin)card.element.querySelector('.tip-skip').textContent=DECLINE_LABEL;
      card.element.classList.remove('hidden');
      if(fresh)sounds.appear();
      return true;
    },
    // Every frame: walking away withdraws the offer (nothing is set).
    update(position){
      if(shown&&!stays&&Math.hypot(position[0]-anchor[0],position[1]-anchor[1])>MONEY_TIP_AWAY_METRES)close('away');
    },
    hide(){close('away');},
  };
}
