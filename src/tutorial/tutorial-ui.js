// Spec 0182: ties the tutorial (state), the tip card (picture and words) and the game together. It asks the game only a few questions,
// each a function, so it stays out of main.js: where she is, whether she is dragging the camera, whether a panel is open.
import {createTipCard} from './tip-card.js';
import {createTipSounds,TIP_SOUND_GAP_MS} from './tip-sounds.js';
import {OBJECTIVE_TEXT} from './tips.js';

export function createTutorialUi({root,tutorial,touch=false,atHome,position,looking,modalOpen,mapOpen,loading,volume,soundsOn,onLeaveTip=()=>{},subwayView=()=>null,guidedCity=()=>false,
  byId=id=>document.getElementById(id),sounds=createTipSounds({volume,enabled:soundsOn})}){
  const card=createTipCard(root);
  const chip=document.createElement('div');
  chip.className='objective tutorial-objective hidden';chip.setAttribute('role','status');
  chip.innerHTML='<span aria-hidden="true">◎</span><span class="tutorial-objective-text"></span>';
  chip.querySelector('.tutorial-objective-text').textContent=OBJECTIVE_TEXT;
  root.append(chip);
  let lit=null,tipId=null,anchor=null,acknowledged=false,hidden=true,lastTime=null,outside=0,quietUntil=0,wasCovered=false;
  const light=target=>{
    if(lit===target)return;
    if(lit)byId(lit)?.classList.remove('tutorial-spotlight');
    lit=target;
    if(lit)byId(lit)?.classList.add('tutorial-spotlight');
  };
  // A tip leaves with a sound, and the next one waits a moment so the two sounds do not run into each other.
  const leave=()=>{sounds.dismiss();quietUntil=performance.now()+TIP_SOUND_GAP_MS;};
  const current=()=>tutorial.tip??tutorial.hint;
  const cityContext=tip=>!guidedCity()?tip:tip.id==='after-bed'?{...tip,text:[
    'You found your first memory at home! When you leave the house, I will guide you through your first memories in Toronto. The light bulb will unlock after we finish that introduction.'
  ]}:tip.id==='hints-how'?{...tip,text:[...tip.text,'Paid hints unlock after the guided introduction in Toronto. This preview is free.']}:tip;
  const handlers={
    next(){
      // Spec 0181: the tip outside the house lets go with its button and gives the main objective.
      if(!atHome()&&tutorial.leaveTip()){const tip=tutorial.leaveTip();leave();tutorial.finishLeaveTip();onLeaveTip(tip);return;}
      const tip=current();if(!tip||!(tip.hint||tutorial.canContinue()))return;
      leave();
      if(tip.hint){tutorial.dismissHint();return;}
      if(tip.last){acknowledged=true;return;}
      tutorial.advance();
    },
    skip(){leave();tutorial.skip();acknowledged=false;},
  };
  // Spec 0180: the one-shot tips. `Next` only remembers that this one was read; the next unread one takes its place.
  const sideHandlers={next(){const id=card.tip?.id;if(id){sounds.dismiss();tutorial.markSeen(id);}},skip(){}};
  let sideId=null;
  return {
    card,
    hintButton(){
      if(!atHome()||loading()||modalOpen()||mapOpen())return false;
      const before=tutorial.tip?.id;
      if(tutorial.useHintButton()){
        if(tutorial.tip?.id!==before){leave();card.hide();light(null);hidden=true;}
        return true;
      }
      // Using the real hint button also dismisses its post-bed reminder, so two character cards never overlap.
      if(card.tip?.id==='after-bed'){tutorial.markSeen('after-bed');card.hide();hidden=true;sideId=null;}
      return false;
    },
    // Called every frame. The wait is counted in real seconds (the frame time is clamped when the device is slow).
    update(){
      const now=performance.now(),dt=lastTime===null?0:Math.min(2,(now-lastTime)/1000);lastTime=now;
      const panel=modalOpen()||mapOpen(),covered=panel||loading();
      // The main tip is followed even while a side tip is on screen (opening the map completes the map tip).
      // Outside, the tip waits a moment after the city appears, so it does not land on the loading screen's last frame.
      outside=!atHome()&&!covered?outside+dt:0;
      const main=atHome()?current():outside>1.2?tutorial.leaveTip():null;
      if(main&&main.id!==tipId){tipId=main.id;anchor=position();acknowledged=false;}
      if(!main)tipId=null;
      const moved=main&&anchor?Math.hypot(...position().map((v,i)=>v-anchor[i])):0;
      // Opening the panel a tip talks about completes it: the card goes away with its sound, the next one comes when the panel closes.
      if(main&&!main.hint&&(main.completeOnOpen||main.waitFor==='album')&&panel&&!wasCovered)sounds.dismiss();
      wasCovered=panel;
      const finished=main&&!main.hint&&tutorial.update(dt,{movedMetres:moved,looking:looking(),modalOpen:panel});
      const advanced=Boolean(finished&&!main.last);
      if(advanced){tutorial.advance();quietUntil=now+TIP_SOUND_GAP_MS;}
      // A one-shot tip of the subway map or trip diagram (a modal), or the one back in the house; it never shares the screen with the main tip.
      const view=loading()?null:subwayView();
      const side=loading()?null:tutorial.sideTip(view??(atHome()&&!covered?'home':null));
      if(side){
        light(null);chip.classList.add('hidden');
        const fresh=hidden||card.tip?.id!==side.id;
        card.show(cityContext(side),{touch,position:null,showSkip:false,handlers:sideHandlers});
        card.element.classList.add('tip-over-modal');card.element.classList.remove('hidden');hidden=false;sideId=side.id;
        if(fresh)sounds.appear();
        return;
      }
      if(sideId){card.hide();hidden=true;sideId=null;}
      if(advanced)return;
      const tip=main;
      const show=Boolean(tip)&&!covered&&!(tip.last&&acknowledged)&&now>=quietUntil;
      light(show?tip.target??null:null);
      if(show){
        const waiting=Boolean(tip.waitFor)&&!tutorial.canContinue();
        const fresh=hidden||card.tip?.id!==tip.id;
        card.show(cityContext(tip),{touch,position:atHome()?tutorial.position:undefined,waiting,showSkip:atHome(),handlers});
        card.element.classList.remove('hidden');hidden=false;
        if(fresh)sounds.appear();
      }else if(!hidden){card.hide();hidden=true;}
      chip.classList.toggle('hidden',!(atHome()&&tutorial.bedObjective()&&!covered&&!tip?.hintLesson));
    },
    hideAll(){card.hide();light(null);chip.classList.add('hidden');hidden=true;},
  };
}
