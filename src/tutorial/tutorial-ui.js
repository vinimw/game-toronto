// Spec 0173: ties the tutorial (state), the tip card (picture and words) and the game together. It asks the game only a few questions,
// each a function, so it stays out of main.js: where she is, whether she is dragging the camera, whether a panel is open.
import {createTipCard} from './tip-card.js';
import {OBJECTIVE_TEXT} from './tips.js';

export function createTutorialUi({root,tutorial,touch=false,atHome,position,looking,modalOpen,mapOpen,loading,subwayView=()=>null,byId=id=>document.getElementById(id)}){
  const card=createTipCard(root);
  const chip=document.createElement('div');
  chip.className='objective tutorial-objective hidden';chip.setAttribute('role','status');
  chip.innerHTML='<span aria-hidden="true">◎</span><span class="tutorial-objective-text"></span>';
  chip.querySelector('.tutorial-objective-text').textContent=OBJECTIVE_TEXT;
  root.append(chip);
  let lit=null,tipId=null,anchor=null,acknowledged=false,hidden=true,lastTime=null;
  const light=target=>{
    if(lit===target)return;
    if(lit)byId(lit)?.classList.remove('tutorial-spotlight');
    lit=target;
    if(lit)byId(lit)?.classList.add('tutorial-spotlight');
  };
  const handlers={
    next(){
      const tip=tutorial.tip;if(!tip||!tutorial.canContinue())return;
      if(tip.last){acknowledged=true;return;}
      tutorial.advance();
    },
    skip(){tutorial.skip();acknowledged=false;},
  };
  // Spec 0180: the one-shot tips. `Next` only remembers that this one was read; the next unread one takes its place.
  const sideHandlers={next(){const id=card.tip?.id;if(id)tutorial.markSeen(id);},skip(){}};
  let sideId=null;
  return {
    card,
    // Called every frame. The wait is counted in real seconds (the frame time is clamped when the device is slow).
    update(){
      const now=performance.now(),dt=lastTime===null?0:Math.min(2,(now-lastTime)/1000);lastTime=now;
      const covered=modalOpen()||mapOpen()||loading();
      // A one-shot tip of the subway map or trip diagram (a modal), or the one back in the house; it never shares the screen with the main tip.
      const view=loading()?null:subwayView();
      const side=loading()?null:tutorial.sideTip(view??(atHome()&&!covered?'home':null));
      if(side){
        light(null);chip.classList.add('hidden');
        card.show(side,{touch,position:null,showSkip:false,handlers:sideHandlers});
        card.element.classList.add('tip-over-modal');card.element.classList.remove('hidden');hidden=false;sideId=side.id;
        return;
      }
      if(sideId){card.hide();hidden=true;sideId=null;}
      const tip=atHome()?tutorial.tip:null;
      if(tip&&tip.id!==tipId){tipId=tip.id;anchor=position();acknowledged=false;}
      if(!tip)tipId=null;
      const moved=tip&&anchor?Math.hypot(...position().map((v,i)=>v-anchor[i])):0;
      const finished=tip&&tutorial.update(dt,{movedMetres:moved,looking:looking(),modalOpen:modalOpen()});
      if(finished&&!tip.last){tutorial.advance();return;}
      const show=Boolean(tip)&&!covered&&!(tip.last&&acknowledged);
      light(show?tip.target??null:null);
      if(show){
        const waiting=Boolean(tip.waitFor)&&!tutorial.canContinue();
        card.show(tip,{touch,position:tutorial.position,waiting,handlers});
        card.element.classList.remove('hidden');hidden=false;
      }else if(!hidden){card.hide();hidden=true;}
      chip.classList.toggle('hidden',!(atHome()&&tutorial.bedObjective()&&!covered));
    },
    hideAll(){card.hide();light(null);chip.classList.add('hidden');hidden=true;},
  };
}
