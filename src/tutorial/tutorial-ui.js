// Spec 0173: ties the tutorial (state), the tip card (picture and words) and the game together. It asks the game only a few questions,
// each a function, so it stays out of main.js: where she is, whether she is dragging the camera, whether a panel is open.
import {createTipCard} from './tip-card.js';
import {OBJECTIVE_TEXT} from './tips.js';

export function createTutorialUi({root,tutorial,touch=false,atHome,position,looking,modalOpen,mapOpen,loading,onLeaveTip=()=>{},byId=id=>document.getElementById(id)}){
  const card=createTipCard(root);
  const chip=document.createElement('div');
  chip.className='objective tutorial-objective hidden';chip.setAttribute('role','status');
  chip.innerHTML='<span aria-hidden="true">◎</span><span class="tutorial-objective-text"></span>';
  chip.querySelector('.tutorial-objective-text').textContent=OBJECTIVE_TEXT;
  root.append(chip);
  let lit=null,tipId=null,anchor=null,acknowledged=false,hidden=true,lastTime=null,outside=0;
  const light=target=>{
    if(lit===target)return;
    if(lit)byId(lit)?.classList.remove('tutorial-spotlight');
    lit=target;
    if(lit)byId(lit)?.classList.add('tutorial-spotlight');
  };
  const handlers={
    next(){
      // Spec 0179: the tip outside the house lets go with its button and gives the main objective.
      if(!atHome()&&tutorial.leaveTip()){const tip=tutorial.leaveTip();tutorial.finishLeaveTip();onLeaveTip(tip);return;}
      const tip=tutorial.tip;if(!tip||!tutorial.canContinue())return;
      if(tip.last){acknowledged=true;return;}
      tutorial.advance();
    },
    skip(){tutorial.skip();acknowledged=false;},
  };
  return {
    card,
    // Called every frame. The wait is counted in real seconds (the frame time is clamped when the device is slow).
    update(){
      const now=performance.now(),dt=lastTime===null?0:Math.min(2,(now-lastTime)/1000);lastTime=now;
      const covered=modalOpen()||mapOpen()||loading();
      // Outside, the tip waits a moment after the city appears, so it does not land on the loading screen's last frame.
      outside=!atHome()&&!covered?outside+dt:0;
      const tip=atHome()?tutorial.tip:outside>1.2?tutorial.leaveTip():null;
      if(tip&&tip.id!==tipId){tipId=tip.id;anchor=position();acknowledged=false;}
      if(!tip)tipId=null;
      const moved=tip&&anchor?Math.hypot(...position().map((v,i)=>v-anchor[i])):0;
      const finished=tip&&tutorial.update(dt,{movedMetres:moved,looking:looking(),modalOpen:modalOpen()});
      if(finished&&!tip.last){tutorial.advance();return;}
      const show=Boolean(tip)&&!covered&&!(tip.last&&acknowledged);
      light(show?tip.target??null:null);
      if(show){
        const waiting=Boolean(tip.waitFor)&&!tutorial.canContinue();
        card.show(tip,{touch,position:atHome()?tutorial.position:undefined,waiting,showSkip:atHome(),handlers});
        card.element.classList.remove('hidden');hidden=false;
      }else if(!hidden){card.hide();hidden=true;}
      chip.classList.toggle('hidden',!(atHome()&&tutorial.bedObjective()&&!covered));
    },
    hideAll(){card.hide();light(null);chip.classList.add('hidden');hidden=true;},
  };
}
