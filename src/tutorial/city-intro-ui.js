// Spec 0240: one guide card, optional routes and ten-second reminders. Purchases remain the shop's own UI.
import {createHintDialog} from '../hints/hint-dialog.js';
import {INTRO_REMINDER_MS,cityIntroMessage} from './city-intro.js';
export function createCityIntroUi({root,intro,ready,hasRoute,route,shopId,position,credit,onGift,volume,soundsOn,now=()=>performance.now(),
 dialog=createHintDialog({root,volume,soundsOn})}){
 let key=null,nextAt=0,wasVisible=false,menuMode=null;
 const hide=()=>{dialog.hide();wasVisible=false;};
 const recommend=()=>{menuMode='beer';dialog.show({id:'city-intro-matcha-beer',who:'him',pose:'playful',overModal:true,position:position(),
  text:['The best tip for tonight is a cold beer, and there is something new here: **Matcha Beer**. Why not give it a try?'],primary:{label:'Let me try',run:()=>{menuMode=null;}}});};
 return {
  card:dialog.card,
  shopOpened(id){
   if(id!=='street-grill-bar'||!intro.streetMenu())return;
   hide();const first=!intro.giftGiven(),gift=intro.giveStreetGift(credit);if(gift.ok)onGift();
   if(first&&intro.giftGiven()){
    menuMode='gift';dialog.show({id:'city-intro-dinner-gift',who:'him',pose:'thumb',overModal:true,position:position(),
     text:['Let me help you make a good choice! First you will need some money, so your first **$10 are on me**.'],primary:{label:'Thank you!',run:recommend}});
   }else recommend();
  },
  hide(){menuMode=null;hide();nextAt=now()+INTRO_REMINDER_MS;},
  update(){
   const time=now();
   if(menuMode){if(shopId()!=='street-grill-bar'||!intro.streetMenu()){menuMode=null;hide();}else return;}
   const message=cityIntroMessage(intro),nextKey=message?.id??null;
   if(nextKey!==key){key=nextKey;hide();nextAt=time+400;}
   if(!message||!ready()){if(dialog.visible){hide();nextAt=time+INTRO_REMINDER_MS;}return;}
   if(message.kind==='route'&&hasRoute()){if(dialog.visible)hide();nextAt=time+INTRO_REMINDER_MS;return;}
   if(wasVisible&&!dialog.visible)nextAt=time+INTRO_REMINDER_MS;
   wasVisible=dialog.visible;
   if(dialog.visible){dialog.update(position());return;}
   if(time<nextAt)return;
   dialog.show({id:message.id,who:'him',pose:message.pose,position:position(),text:message.text,
    primary:{label:message.kind==='route'?'Accept and show route':message.id==='city-intro-outro'?'Let us explore':'OK',run:()=>{
     wasVisible=false;nextAt=now()+INTRO_REMINDER_MS;
     if(message.kind==='route'){if(intro.accept())route();}else intro.nextMessage();
    }},secondary:message.kind==='route'?{label:'Not now',run:()=>{wasVisible=false;nextAt=now()+INTRO_REMINDER_MS;}}:null});
   wasVisible=true;
  },
 };
}
