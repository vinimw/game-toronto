// Spec 0182: the tip card. One reusable piece: a drawing of her or him (a pose), words that change, and a side of the screen (left, right or
// top). It never blocks the game: only the card itself takes clicks. Words are set with textContent; `**bold**` becomes <b> element by element.
import {assetUrl} from '../asset-url.js';

const ART=(who,pose)=>assetUrl(`assets/tutorial/tip-${who}-${pose}.webp`);

function paragraph(text){
  const p=document.createElement('p');
  text.split('**').forEach((part,i)=>{if(!part)return;if(i%2){const b=document.createElement('b');b.textContent=part;p.append(b);}else p.append(part);});
  return p;
}

export function createTipCard(parent){
  const card=document.createElement('aside');
  card.className='tip-card hidden';card.setAttribute('role','status');card.setAttribute('aria-live','polite');
  card.innerHTML=`<div class="tip-art"><img alt="" decoding="async" draggable="false"></div>
    <div class="tip-body"><div class="tip-words"></div><div class="tip-picture" hidden></div>
    <div class="tip-foot"><button class="tip-skip" type="button">Skip tutorial</button><span class="tip-count"></span><button class="tip-next" type="button"></button></div></div>`;
  parent.append(card);
  const $=s=>card.querySelector(s),art=$('img'),words=$('.tip-words'),picture=$('.tip-picture'),next=$('.tip-next'),skip=$('.tip-skip'),count=$('.tip-count');
  let current=null,onNext=()=>{},onSkip=()=>{};
  next.addEventListener('click',()=>onNext());skip.addEventListener('click',()=>onSkip());
  return {
    element:card,
    get tip(){return current;},
    // `waiting`: the tip asks the player to do something first (the button is replaced by a nudge until it is done).
    show(tip,{touch=false,position,waiting=false,showSkip=true,handlers={}}={}){
      onNext=handlers.next??onNext;onSkip=handlers.skip??onSkip;
      const changed=current?.id!==tip.id;current=tip;
      card.className=`tip-card tip-${tip.side}`+(tip.flip?' tip-flip':'')+(waiting?' tip-waiting':'');
      card.dataset.tip=tip.id;
      if(changed){
        art.src=ART(tip.who,tip.pose);card.dataset.who=tip.who;
        words.replaceChildren(...(touch&&tip.touch?tip.touch:tip.text).map(paragraph));
        picture.hidden=true;picture.dataset.picture=tip.picture??'';
        picture.replaceChildren();
        if(tip.picture){ // a picture that is not there yet (or fails) leaves no empty frame
          const img=new Image();img.alt='';img.decoding='async';
          img.onload=()=>{picture.hidden=false;};img.onerror=()=>{picture.hidden=true;};
          img.src=assetUrl(`assets/tutorial/${tip.picture}.webp`);picture.append(img);
        }
        count.textContent=position&&!tip.hint?`${position.index+1} / ${position.total}`:'';
        card.classList.remove('tip-in');void card.offsetWidth;card.classList.add('tip-in');
      }
      next.textContent=tip.button??(tip.waitFor&&waiting?'Try it…':'Next');next.disabled=waiting;
      skip.hidden=!showSkip||Boolean(tip.last);
    },
    hide(){card.classList.add('hidden');current=null;},
    destroy(){card.remove();},
  };
}
