// Spec 0240: mandatory city introduction, enrolled only when a new journey starts at home.
// IDs stay those of the approved art. Availability is not collection: finishing releases the remaining memories' own rules.
import {EC_ENGLISH_MEMORY} from '../ec-english-memory.js';
import {REFERENCE_LIBRARY_MEMORY} from '../reference-library-memory.js';
import {MUJAE_MEMORY} from '../mujae-memory.js';
import {THE_PARKER_MEMORY} from '../the-parker-memory.js';
export const CITY_INTRO_PREFIX='city-intro:';
export const INTRO_REMINDER_MS=10000;
export const STREET_GIFT_ID=CITY_INTRO_PREFIX+'street-grill-gift-v1';
export const CITY_INTRO_STEPS=Object.freeze([
 {id:'ec-english',name:'EC English',go:{at:EC_ENGLISH_MEMORY}},
 {id:'reference-library',name:'Toronto Reference Library',go:{at:REFERENCE_LIBRARY_MEMORY}},
 {id:'street-grill',name:'Street Grill Bar',go:{anchor:'street-grill-bar:entrance'}},
 {id:'mujae',name:'MUJAE',go:{at:MUJAE_MEMORY}},
 {id:'the-parker',name:'The Parker',go:{at:THE_PARKER_MEMORY}},
]);
// A pre-existing save with even an empty tutorial/location is legacy. clearSave's version-only record begins a new journey.
export const cityIntroEnrollmentAllowed=saved=>!saved||Object.keys(saved).every(key=>key==='version');
const HOURS={1:19.5,2:21.5,3:1,4:10}; // after closing library, Street Grill, MUJAE, Parker
export function createCityIntro({progress,save,isUnlocked=()=>false}){
 const raw=()=>{const p=progress().cityIntro;return p&&p.version===1&&['pending','active','completed'].includes(p.status)&&Number.isInteger(p.step)&&p.step>=0&&p.step<=5&&(p.status==='completed'?p.step===5:p.step<5)?p:null;};
 const active=()=>raw()?.status==='active';
 const api={
  enrolled:()=>Boolean(raw()),active,completed:()=>raw()?.status==='completed',
  hintsLocked:()=>Boolean(raw())&&raw().status!=='completed',
  phase:()=>raw()?.phase??null,
  step:()=>active()?CITY_INTRO_STEPS[raw().step]??null:null,
  index:()=>raw()?.step??-1,
  enroll(){if(raw())return false;progress().cityIntro={version:1,status:'pending',step:0,phase:'offer',unlockedThrough:0,giftGiven:false};save();return true;},
  start(){if(raw()?.status!=='pending')return false;raw().status='active';save();api.reconcile();return true;},
  allowed(memory){
   if(!active()||isUnlocked(memory.id))return true;
   const index=CITY_INTRO_STEPS.findIndex(step=>step.id===memory.id);
   return index>=0&&index<=raw().unlockedThrough;
  },
  accept(){if(!active())return false;raw().phase='travel';raw().unlockedThrough=raw().step;save();return true;},
  nextMessage(){
   const p=raw();if(!p)return false;
   if(p.phase==='ec-success')p.phase='offer';
   else if(p.status==='completed'&&p.phase==='complete')p.phase='outro';
   else if(p.status==='completed'&&p.phase==='outro')p.phase='finished';
   else return false;
   save();return true;
  },
  needsCompletion:()=>raw()?.status==='completed'&&['complete','outro'].includes(raw().phase),
  closeMemory(id){
   const p=raw();if(!active()||api.step()?.id!==id||!isUnlocked(id))return false;
   const index=p.step;p.step++;
   if(index in HOURS)p.pendingHour=HOURS[index];
   if(p.step===CITY_INTRO_STEPS.length){p.status='completed';p.phase='complete';}
   else p.phase=index===0?'ec-success':'offer';
   save();return true;
  },
  reconcile(){ // A reload/import closes the old memory screen. Never run this between payment and presentation.
   let changed=false;
   while(active()&&api.step()&&isUnlocked(api.step().id))changed=api.closeMemory(api.step().id)||changed;
   return changed;
  },
  pendingHour:()=>Number.isFinite(raw()?.pendingHour)?raw().pendingHour:null,
  acknowledgeHour(){if(api.pendingHour()===null)return false;delete raw().pendingHour;save();return true;},
  streetMenu:()=>active()&&api.step()?.id==='street-grill'&&!isUnlocked('street-grill'),
  giftGiven:()=>Boolean(raw()?.giftGiven),
  giveStreetGift(credit){
   if(!api.streetMenu()||api.giftGiven())return {ok:false,code:'not-needed'};
   const result=credit(10,STREET_GIFT_ID);
   if(result.ok||result.code==='duplicate'){raw().giftGiven=true;save();}
   return result;
  },
  objective(resolve){
   const step=api.step();if(!step)return null;const at=resolve(step.go);if(!at)return null;
   return {id:CITY_INTRO_PREFIX+step.id,place:{id:CITY_INTRO_PREFIX+step.id,name:step.name,text:`Introduction · find the memory at ${step.name}`,destination:at.slice(),arrivalRadius:4,completeOn:'memory',
    reached:`You are at ${step.name}. Find and open our memory to continue the introduction.`}};
  },
 };
 api.reconcile();
 return api;
}

export function cityIntroMessage(intro){
 const phase=intro.phase(),step=intro.step();
 if(phase==='complete')return {id:'city-intro-complete',kind:'next',pose:'thumb',text:['Congratulations! You have completed the introduction, and you can explore on your own now. If you need a clue, remember the light bulb: hints are available now.']};
 if(phase==='outro')return {id:'city-intro-outro',kind:'next',pose:'wave',text:['There are many memories scattered around Toronto. Try to find them all to unlock the ending of our game!']};
 if(phase==='ec-success')return {id:'city-intro-first-memory',kind:'next',pose:'thumb',text:['Well done! You have just found your first memory in Toronto. Now I will help you find the next ones in our introduction.']};
 if(!step)return null;
 const texts={
  'ec-english':['I will be your guide for this introduction. Let us follow the first steps so you can explore freely afterward.',
   'Complete this first part to make all the other memories available. Let us find our first Toronto memory at EC English!'],
  'reference-library':['Our next memory is somewhere unforgettable. Shall we go to the library on Yonge Street?'],
  'street-grill':['Hmmm, it looks like night has fallen. Shall we make the most of it and have dinner at your favourite place? Let us go to Street Grill Bar!'],
  mujae:['Hmmm, I heard you like going somewhere else after dinner. How about visiting a really lovely place?', 'I will guide you somewhere perfect: MUJAE. Shall we go?'],
  'the-parker':['And finally, let us go somewhere we can rest. Follow me to The Parker.'],
 };
 return {id:CITY_INTRO_PREFIX+step.id,kind:'route',pose:'point',text:texts[step.id]};
}
