// Spec 0231: the courier's offer. Walking up to a Special Deliveries stand and pressing the action key brings up the tip card (spec 0182) with the
// courier speaking and two answers: Accept (the job starts) and Decline (nothing happens). It never blocks the game; walking away from the stand
// withdraws it, like the money tip (spec 0183). The words are his, built from the job's own offer (delivery-jobs.js), so nothing here invents a job.
import {createTipCard} from './tutorial/tip-card.js';
import {createTipSounds} from './tutorial/tip-sounds.js';

export const OFFER_AWAY_METRES=18;
export const ACCEPT_LABEL='Accept',DECLINE_LABEL='Decline';

// `offer`: delivery-jobs.js offerFor(). His voice: the story's title and request (the customer's own words, with the pay), then where it goes.
export function deliveryOfferTip(offer){
  const metres=Math.max(10,Math.round(offer.metres/10)*10);
  return {id:'delivery-offer',who:'delivery',pose:'guy',side:'left',hint:true,button:ACCEPT_LABEL,
    text:[`**${offer.title}**`,offer.request,
      `Drop it at **${offer.receiverName}** in ${offer.district}, about **${metres} m** on foot. The item: **${offer.itemName}**. Pays **$${offer.reward}**. Deal?`]};
}

// The other end of the delivery: the receiver answers, in the same card (the hooded figure), when the parcel is handed over.
export function deliveryReplyTip({response,reward}){
  return {id:'delivery-reply',who:'delivery',pose:'receiver',side:'left',hint:true,button:'Got it',
    text:[response,`Delivery completed · **+$${reward}**`]};
}

export function createDeliveryOffer({root,touch=false,volume,soundsOn,sounds=createTipSounds({volume,enabled:soundsOn}),card=createTipCard(root)}){
  let shown=false,replying=false,anchor=[0,0],answers={};
  const close=answer=>{
    if(!shown)return;
    shown=false;card.hide();sounds.dismiss();
    const run=answers[answer];answers={};if(run)run();
  };
  return {
    card,
    get visible(){return shown;},
    // Shows the offer (asking again while it is up only swaps the answers). `position`: where the stand is.
    offer(offer,{position=[0,0],onAccept,onDecline}={}){
      anchor=position;answers={accept:onAccept,decline:onDecline};
      const fresh=!shown;shown=true;
      card.show(deliveryOfferTip(offer),{touch,showSkip:true,handlers:{next:()=>close('accept'),skip:()=>close('decline')}});
      card.element.querySelector('.tip-skip').textContent=DECLINE_LABEL;
      card.element.classList.remove('hidden');
      if(fresh)sounds.appear();
      return true;
    },
    // The receiver's answer. It stays until she presses "Got it" (`onClose` runs then), so nothing else speaks over it.
    reply({response,reward},{onClose}={}){
      anchor=[0,0];answers={accept:onClose,decline:onClose};
      const fresh=!shown;shown=true;replying=true;
      card.show(deliveryReplyTip({response,reward}),{touch,showSkip:false,handlers:{next:()=>{replying=false;close('accept');},skip:()=>{}}});
      card.element.classList.remove('hidden');
      if(fresh)sounds.appear();
      return true;
    },
    // Every frame: walking away withdraws the offer (nothing is set).
    update(position){
      if(shown&&!replying&&Math.hypot(position[0]-anchor[0],position[1]-anchor[1])>OFFER_AWAY_METRES)close('away');
    },
    hide(){replying=false;close('away');},
  };
}
