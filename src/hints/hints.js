// Spec 0188: paid hints. A pure state machine over the saved game: no DOM, no scene. A hint costs PRICES.hint. With the money she pays and gets the hint
// of the first memory (in the order of hint-list.js) she has not found; without it she may take a delivery job for it, which is a mission that suggests
// work while it is active. Only one hint mission at a time: a mission "for money" or a paid hint that is still unfound.
//   progress.hints = {phase:'idle'|'work'|'active', memoryId?}   'work': earning the money · 'active': paid, the memory is not found yet
import {PRICES} from '../economy.js';
import {HINTS} from './hint-list.js';

export const HINT_PRICE=PRICES.hint;
export const HINT_MISSION_PREFIX='hint:'; // ids of main objectives that belong to this system: `hint:work` and `hint:<memoryId>`
export const WORK_MISSION_ID=HINT_MISSION_PREFIX+'work';

// His words, in English (the owner's lines, with the spelling fixed).
export const LINES=Object.freeze({
  pay:()=>['Hmmm, so you need a hint? Then you should know that hints are not free.',`That will be **$${HINT_PRICE}**. Want to pay?`],
  work:({missing})=>[`Every hint costs **$${HINT_PRICE}**, and you are **$${Math.max(1,Math.ceil(missing))} short**. You will have to work for it.`,'Want me to mark the closest place to start a delivery?'],
  stillWorking:({missing})=>[`You still need **$${Math.max(1,Math.ceil(missing))} more** for a hint. Keep delivering!`,'Want me to mark the closest pickup again?'],
  enough:()=>[`Now you have the money you needed for a hint. Want to spend **$${HINT_PRICE}** and get one?`],
  blocked:({place})=>[`You can only have one active hint. Finish the last one, **${place}**, to ask for a new one.`,'I told you I would not always be nice. Hahaha.'],
  none:()=>['You have found every memory I know about. I have nothing left to tell you.'],
  given:({text})=>[text,'I marked the place on your map.'],
  gaveUp:()=>['Fine, forget the hint. Ask again whenever you change your mind.'],
});

export function createHints({progress,save,isUnlocked=()=>false,balance=()=>0,spend=()=>({ok:false}),list=HINTS,exists=()=>true,enabled=()=>true}){
  const raw=()=>{const h=progress().hints;return h&&typeof h==='object'&&!Array.isArray(h)&&['work','active'].includes(h.phase)?h:null;};
  const sequence=()=>list.filter(hint=>exists(hint.memory));
  const hintOf=memoryId=>list.find(hint=>hint.memory===memoryId)??null;
  const set=value=>{if(value)progress().hints=value;else delete progress().hints;save();};
  // The hint she would get now: the first memory of the sequence that is not found yet.
  const next=()=>sequence().find(hint=>!isUnlocked(hint.memory))??null;
  const missing=()=>Math.max(0,HINT_PRICE-balance());
  const api={
    phase:()=>enabled()?raw()?.phase??'idle':'idle',
    next:()=>enabled()?next():null,
    // The hint she paid for and has not found (null while idle or earning).
    activeHint:()=>{if(!enabled())return null;const h=raw();return h?.phase==='active'?hintOf(h.memoryId):null;},
    price:HINT_PRICE,
    // She tapped the hint button. What to say and offer; nothing changes yet.
    request(){
      if(!enabled())return {kind:'disabled'};
      const h=raw();
      if(h?.phase==='active')return {kind:'blocked',hint:hintOf(h.memoryId)};
      if(!next())return {kind:'none'};
      if(missing()===0)return {kind:'pay'};
      return h?.phase==='work'?{kind:'still-working',missing:missing()}:{kind:'work',missing:missing()};
    },
    // She accepts working for it: the mission starts. (Idempotent.)
    startWork(){
      if(!enabled())return false;
      if(raw()?.phase==='active'||!next())return false;
      set({phase:'work'});return true;
    },
    // She leaves the mission: it stops suggesting work. Gives back nothing: nothing was paid.
    cancelWork(){if(raw()?.phase!=='work')return false;set(null);return true;},
    // She pays. Returns {ok:true,hint} or {ok:false,code}. Never charges without a hint to give, never twice for one request.
    pay(eventId){
      if(!enabled())return {ok:false,code:'disabled'};
      const h=raw();
      if(h?.phase==='active')return {ok:false,code:'blocked',hint:hintOf(h.memoryId)};
      const hint=next();if(!hint)return {ok:false,code:'none'};
      if(missing()>0)return {ok:false,code:'funds'};
      const paid=spend(HINT_PRICE,eventId);if(!paid.ok)return {ok:false,code:paid.code??'funds'};
      set({phase:'active',memoryId:hint.memory});
      return {ok:true,hint};
    },
    // Gives up a paid hint (no refund) so a new one can be asked for.
    giveUp(){if(raw()?.phase!=='active')return false;set(null);return true;},
    // After a delivery (or any credit): has she got what the mission was for?
    readyToPay:()=>enabled()&&raw()?.phase==='work'&&Boolean(next())&&missing()===0,
    // Every now and then: the memory of a paid hint was found, so the mission is over. Returns the finished hint once.
    finished(){
      if(!enabled())return null;
      const h=raw();if(h?.phase!=='active')return null;
      if(!isUnlocked(h.memoryId))return null;
      const hint=hintOf(h.memoryId);set(null);return hint??{memory:h.memoryId};
    },
    // The place of a hint, as a main objective (id, place) once `resolve(go)` found where it is ([x,z]); null when it cannot be placed.
    missionFor(hint,resolve){
      if(!enabled())return null;
      const at=resolve(hint.go);if(!at)return null;
      return {id:HINT_MISSION_PREFIX+hint.memory,place:{name:hint.place,text:`Find the memory: ${hint.place}`,destination:at,arrivalRadius:hint.go.radius??10,
        reached:'You are close. Look around: the memory is waiting right here.'}};
    },
    // The pickup where a delivery starts, as a main objective.
    workMission({name,at}){
      if(!enabled())return null;
      return {id:WORK_MISSION_ID,place:{name,text:`Earn $${HINT_PRICE} for a hint: start a delivery at ${name}`,destination:at,arrivalRadius:12,
        reached:`You are at ${name}. Walk up to the Special Deliveries stand to take a parcel.`}};
    },
  };
  return api;
}
