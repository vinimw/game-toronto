import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityIntro,cityIntroEnrollmentAllowed,CITY_INTRO_STEPS,STREET_GIFT_ID} from '../src/tutorial/city-intro.js';
import {createHints} from '../src/hints/hints.js';
import {createCityIntroUi} from '../src/tutorial/city-intro-ui.js';
import {createGameState} from '../src/game-state.js';
import {createEconomy} from '../src/economy.js';
import {createProgression} from '../src/progression.js';
import {memories} from '../src/memories.js';
import {collectionSlots,collectionNumber,collectionOf} from '../src/memory-collections.js';
import {albumMarkup} from '../src/memory-album.js';
import {mergeSaves} from '../src/journey/merge-saves.js';
function setup(){
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},gs=createGameState(storage),economy=createEconomy(gs);
 const make=()=>createCityIntro({progress:()=>gs.state.progress,save:gs.save,isUnlocked:id=>gs.state.unlockedMemories.includes(id)}),intro=make();
 const progression=createProgression(gs,{memories,canUnlock:intro.allowed}),found=[];economy.subscribe(e=>found.push(...progression.handle(e).memories));
 return {gs,economy,intro,make,storage,found};
}
const memory=id=>memories.find(m=>m.id===id);
function finish(s,id){s.gs.unlockMemory(id);assert.equal(s.intro.closeMemory(id),true);}
function toStreet(s){s.intro.enroll();s.intro.start();finish(s,'ec-english');s.intro.nextMessage();s.intro.accept();finish(s,'reference-library');s.intro.accept();}
test('legacy journeys stay free; only enrolling and entering Toronto locks unfound memories and paid hints',()=>{
 const s=setup();assert.equal(s.intro.enrolled(),false);assert.ok(memories.every(s.intro.allowed));assert.equal(s.intro.hintsLocked(),false);
 s.intro.enroll();assert.equal(s.intro.active(),false);assert.ok(memories.every(s.intro.allowed));assert.equal(s.intro.hintsLocked(),true);s.gs.unlockMemory('home-bed');s.intro.start();
 assert.equal(s.intro.step().id,'ec-english');assert.equal(s.intro.allowed(memory('ec-english')),true);assert.equal(s.intro.allowed(memory('home-bed')),true);
 for(const id of ['reference-library','street-grill','kushi','home-balcony'])assert.equal(s.intro.allowed(memory(id)),false,id);
 assert.equal(s.intro.closeMemory('ec-english'),false,'entering a point alone does not collect its memory');
});
test('all five steps require their own collected/closed card and acceptance; completion releases rules without collecting everything',()=>{
 const s=setup();s.intro.enroll();s.intro.start();
 for(const [i,step] of CITY_INTRO_STEPS.entries()){
  assert.equal(s.intro.step().id,step.id);if(i>0){assert.equal(s.intro.allowed(memory(step.id)),false);if(i===1){assert.equal(s.intro.phase(),'ec-success');s.intro.nextMessage();}s.intro.accept();}
  assert.equal(s.intro.allowed(memory(step.id)),true);assert.equal(s.intro.closeMemory('kushi'),false);finish(s,step.id);assert.equal(s.intro.closeMemory(step.id),false);
 }
 assert.equal(s.intro.completed(),true);assert.equal(s.intro.hintsLocked(),false);assert.ok(memories.every(s.intro.allowed));assert.equal(s.gs.state.unlockedMemories.length,5);
 assert.equal(s.intro.phase(),'complete');s.intro.nextMessage();assert.equal(s.intro.phase(),'outro');s.intro.nextMessage();assert.equal(s.intro.needsCompletion(),false);
});
test('clock transitions persist until acknowledged, and reload closes an already-collected current card exactly once',()=>{
 const s=setup();toStreet(s);assert.equal(s.intro.pendingHour(),19.5);s.intro.acknowledgeHour();assert.equal(s.make().pendingHour(),null);
 s.gs.unlockMemory('street-grill');const resumed=s.make();assert.equal(resumed.step().id,'mujae');assert.equal(resumed.pendingHour(),21.5);resumed.acknowledgeHour();assert.equal(s.make().step().id,'mujae');
 resumed.accept();s.gs.unlockMemory('mujae');resumed.closeMemory('mujae');assert.equal(resumed.pendingHour(),1);resumed.acknowledgeHour();resumed.accept();s.gs.unlockMemory('the-parker');resumed.closeMemory('the-parker');assert.equal(resumed.pendingHour(),10);
});
test('locked purchases still debit and apply boosts; an eligible Street Grill purchase unlocks its card only in that step',()=>{
 const s=setup();s.gs.state.wallet=40;s.intro.enroll();s.intro.start();
 assert.ok(s.economy.purchase({eventId:'early',locationId:'street-grill-bar',productId:'matcha-beer'}).ok);assert.equal(s.gs.state.wallet,32);assert.equal(s.economy.speedFactors().walk,2);assert.equal(s.found.length,0);
 finish(s,'ec-english');s.intro.nextMessage();s.intro.accept();finish(s,'reference-library');s.intro.accept();
 assert.ok(s.economy.purchase({eventId:'right-step',locationId:'street-grill-bar',productId:'matcha-beer'}).ok);assert.deepEqual(s.found.map(m=>m.id),['street-grill']);assert.equal(s.intro.step().id,'street-grill','payment does not advance before leaving the postcard');
});
test('the dinner gift is exactly $10 once, including a reload between credit and the guide save',()=>{
 const s=setup();s.gs.state.wallet=0;toStreet(s);const credit=(amount,eventId)=>s.economy.credit(amount,{eventId,reason:'intro'});
 assert.equal(s.intro.giveStreetGift(credit).ok,true);assert.equal(s.gs.state.wallet,10);assert.equal(s.make().giveStreetGift(credit).code,'not-needed');assert.equal(s.gs.state.wallet,10);
 s.gs.state.progress.cityIntro.giftGiven=false;assert.equal(s.intro.giveStreetGift(credit).code,'duplicate');assert.equal(s.intro.giftGiven(),true);assert.equal(s.gs.state.wallet,10);
 assert.ok(s.gs.state.progress.economy.receipts[STREET_GIFT_ID]);
});
test('each stage creates an objective that is completed by memory, not arriving at its coordinates',()=>{
 const s=setup();s.intro.enroll();s.intro.start();const objective=s.intro.objective(go=>go.at??[1,2]);assert.equal(objective.place.completeOn,'memory');assert.equal(objective.id,'city-intro:ec-english');assert.equal(s.intro.objective(()=>null),null);
});
test('the album separates home and numbers Toronto with the requested five first, preserving approved art IDs',()=>{
 const city=collectionSlots(memories,'toronto');assert.deepEqual(city.slice(0,5).map(m=>m.id),CITY_INTRO_STEPS.map(s=>s.id));assert.deepEqual(city.map(collectionNumber),Array.from({length:24},(_,i)=>i+1));
 assert.equal(collectionSlots(memories,'home').length,6);assert.equal(collectionOf(memory('mujae')),'toronto');assert.equal(memory('ec-english').number,17,'source artwork ID stays stable');
 const state={unlockedMemories:['ec-english'],memoryDates:{}};const html=albumMarkup(memories,state,{collection:'toronto',selected:'ec-english'});assert.match(html,/Toronto · Memory 1/);assert.match(html,/data-album-collection="home"/);assert.ok(html.indexOf('data-select-memory="ec-english"')>0);
});
test('cross-device merges keep the furthest introduction and the gift flag',()=>{
 const save=(step,status='active',giftGiven=false)=>({wallet:0,unlockedMemories:[],inventory:[],progress:{cityIntro:{version:1,status,step,phase:'offer',unlockedThrough:step,giftGiven}},savedAt:step});
 const merged=mergeSaves(save(3,'active',true),{...save(1),savedAt:99});assert.equal(merged.progress.cityIntro.step,3);assert.equal(merged.progress.cityIntro.giftGiven,true);
 assert.equal(mergeSaves(save(5,'completed',true),save(4)).progress.cityIntro.status,'completed');
});
function guide(s){let time=0,routed=false,shop=null,visible=true,shown=null,credits=0;const dialog={card:{element:{}},visible:false,show(data){shown=data;this.visible=true;},hide(){this.visible=false;},update(){}};
 const ui=createCityIntroUi({intro:s.intro,dialog,root:null,ready:()=>visible,hasRoute:()=>routed,route:()=>{routed=true;},shopId:()=>shop,position:()=>[0,0],credit:(n,id)=>s.economy.credit(n,{eventId:id}),onGift:()=>{credits++;},now:()=>time});
 return {ui,dialog,get shown(){return shown;},get credits(){return credits;},tick(ms=0){time+=ms;ui.update();},decline(){dialog.visible=false;shown.secondary.run();},accept(){dialog.visible=false;shown.primary.run();},setRoute:v=>{routed=v;},shop:v=>{shop=v;},blocked:v=>{visible=!v;}};
}
test('declining invites repeats at ten seconds, while the correct route or another panel suppresses reminders',()=>{
 const s=setup();s.intro.enroll();s.intro.start();const g=guide(s);g.tick();g.tick(400);assert.equal(g.shown.id,'city-intro:ec-english');assert.ok(g.dialog.visible);g.decline();g.tick(9999);assert.equal(g.dialog.visible,false);g.tick(1);assert.equal(g.dialog.visible,true);g.accept();g.tick(20000);assert.equal(g.dialog.visible,false);g.setRoute(false);g.tick(10000);assert.equal(g.dialog.visible,true);g.decline();g.blocked(true);g.tick(20000);assert.equal(g.dialog.visible,false);
});
test('Street Grill guide repeats beer advice on menu entries without repeating its gift',()=>{
 const s=setup();s.gs.state.wallet=0;toStreet(s);const g=guide(s);g.shop('street-grill-bar');g.ui.shopOpened('street-grill-bar');assert.equal(g.shown.id,'city-intro-dinner-gift');assert.equal(s.gs.state.wallet,10);assert.equal(g.credits,1);assert.equal(g.shown.overModal,true);g.accept();assert.equal(g.shown.id,'city-intro-matcha-beer');g.accept();g.shop(null);g.tick();g.shop('street-grill-bar');g.ui.shopOpened('street-grill-bar');assert.equal(g.shown.id,'city-intro-matcha-beer');assert.equal(s.gs.state.wallet,10);assert.equal(g.credits,1);
});

test('only absent or freshly cleared saves enroll; existing empty journeys remain legacy',()=>{
 assert.equal(cityIntroEnrollmentAllowed(undefined),true);assert.equal(cityIntroEnrollmentAllowed({version:3}),true);
 for(const saved of [{version:3,wallet:0},{version:3,progress:{}},{version:3,unlockedMemories:[]}])assert.equal(cityIntroEnrollmentAllowed(saved),false);
});

test('saved Churchill Park hints are suspended throughout the intro, including routes, objectives and payment',()=>{
 const s=setup();s.gs.state.progress.hints={phase:'active',memoryId:'park-bench'};let charges=0;
 const hints=createHints({progress:()=>s.gs.state.progress,save:()=>s.gs.save(),isUnlocked:()=>false,balance:()=>100,spend:()=>{charges++;return {ok:true};},enabled:()=>!s.intro.hintsLocked()});
 assert.equal(hints.activeHint().memory,'park-bench','legacy journey remains free');
 s.intro.enroll();s.intro.start();
 assert.equal(hints.phase(),'idle');assert.equal(hints.activeHint(),null);assert.equal(hints.next(),null);assert.deepEqual(hints.request(),{kind:'disabled'});
 assert.equal(hints.pay('blocked').code,'disabled');assert.equal(hints.startWork(),false);assert.equal(hints.missionFor({memory:'park-bench',go:{at:[1,2]}},go=>go.at),null);assert.equal(hints.workMission({name:'Stand',at:[1,2]}),null);assert.equal(hints.readyToPay(),false);assert.equal(hints.finished(),null);assert.equal(charges,0);
 assert.deepEqual(s.gs.state.progress.hints,{phase:'active',memoryId:'park-bench'},'do not delete a paid hint');
 s.gs.state.progress.hints={phase:'work'};assert.equal(hints.phase(),'idle');assert.equal(hints.readyToPay(),false,'saved work does not prompt for payment during intro');s.gs.state.progress.hints={phase:'active',memoryId:'park-bench'};
 for(const step of CITY_INTRO_STEPS){s.intro.accept();finish(s,step.id);}
 assert.equal(hints.phase(),'active');assert.equal(hints.activeHint().memory,'park-bench','paid hint resumes only after the introduction');
});
