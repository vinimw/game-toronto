// Spec 0188: his card for the hint system. It reuses the tip card (a drawing, words, a side) with two answers: the button (`primary`) and the small
// link (`secondary`, optional). A card stays until it is answered, or until she walks `HINT_AWAY_METRES` from where it came up (nothing is set then).
import {createTipCard} from '../tutorial/tip-card.js';
import {createTipSounds} from '../tutorial/tip-sounds.js';

export const HINT_AWAY_METRES=40;

export function createHintDialog({root,touch=false,volume,soundsOn,sounds=createTipSounds({volume,enabled:soundsOn}),card=createTipCard(root)}){
  let shown=false,anchor=[0,0],answers={};
  const close=answer=>{
    if(!shown)return;
    shown=false;card.hide();sounds.dismiss();
    const run=answers[answer];answers={};if(run)run();
  };
  return {
    card,
    get visible(){return shown;},
    // `text`: paragraphs (`**bold**` allowed). `primary`/`secondary`: {label,run}. `who`/`pose`: the drawing.
    show({id='hint',text,primary,secondary=null,who='him',pose='explain',position=[0,0],overModal=false}){
      anchor=position;answers={primary:primary?.run,secondary:secondary?.run};
      const fresh=!shown;shown=true;
      card.show({id,who,pose,side:'left',hint:true,button:primary?.label??'Got it',text},
        {touch,showSkip:Boolean(secondary),handlers:{next:()=>close('primary'),skip:()=>close('secondary')}});
      const skip=card.element.querySelector('.tip-skip');if(skip&&secondary)skip.textContent=secondary.label;
      card.element.classList.toggle('tip-over-modal',overModal);
      card.element.classList.remove('hidden');
      if(fresh)sounds.appear();
      return true;
    },
    update(position){
      if(shown&&Math.hypot(position[0]-anchor[0],position[1]-anchor[1])>HINT_AWAY_METRES)close('away');
    },
    hide(){close('away');},
  };
}
