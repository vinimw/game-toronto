import test from 'node:test';
import assert from 'node:assert/strict';
import {TIPS,tipsFor} from '../src/tutorial/tips.js';
import {createTutorial,TUTORIAL_VERSION,WAIT_FALLBACK_SECONDS} from '../src/tutorial/tutorial.js';
import {createGameState} from '../src/game-state.js';
import {PRICES} from '../src/economy.js';
const intro=TIPS.findIndex(t=>t.id==='hints-button');
const make=progress=>createTutorial({progress:()=>progress,save:()=>{},isUnlocked:()=>false});
test('the initial lesson locates the real bulb, then explains price, confirmation, work and map in both onboarding and replay',()=>{
 assert.equal(TIPS[intro].target,'btn-hints');assert.equal(TIPS[intro].waitFor,'hint-button');assert.match(TIPS[intro].text.join(' '),/Click.*light bulb.*wallet/);assert.match(TIPS[intro].touch.join(' '),/Tap.*light bulb/);
 const how=TIPS[intro+1];assert.equal(how.id,'hints-how');assert.match(how.text.join(' '),new RegExp(`\\$${PRICES.hint}`));assert.match(how.text.join(' '),/confirm before paying/);assert.match(how.text.join(' '),/delivery job/);assert.match(how.text.join(' '),/map/);assert.match(how.text.join(' '),/one active hint/);
 for(const replay of [false,true])assert.deepEqual(tipsFor(replay).filter(t=>t.hintLesson).map(t=>t.id),['hints-button','hints-how']);
 assert.equal(TIPS.at(-1).id,'bed');
});
test('the guided bulb opens a safe explanation, not an unrelated panel, and can be skipped after the fallback',()=>{
 const p={},t=make(p);t.start();assert.equal(t.useHintButton(),false);while(t.tip.id!=='hints-button')t.advance();
 assert.equal(t.canContinue(),false);t.update(.1,{modalOpen:true});assert.equal(t.update(.1,{modalOpen:false}),false);assert.equal(t.canContinue(),false);
 assert.equal(t.useHintButton(),true);assert.equal(t.tip.id,'hints-how');const step=p.tutorial.step;assert.equal(t.useHintButton(),true);assert.equal(p.tutorial.step,step);
 t.advance();assert.equal(t.tip.id,'bed');assert.equal(t.useHintButton(),false);
 const fallback=make({});fallback.start();for(let i=0;i<intro;i++)fallback.advance();fallback.update(WAIT_FALLBACK_SECONDS+1);assert.equal(fallback.canContinue(),true);fallback.advance();assert.equal(fallback.tip.id,'hints-how');
});
test('preview and replay leave money, memories, inventory and hint/work objectives untouched',()=>{
 const gs=createGameState(null);gs.state.wallet=0;gs.state.progress.hints={phase:'work'};gs.state.progress.mainObjective={id:'hint:work'};const tutorial=createTutorial({progress:()=>gs.state.progress,save:gs.save});
 tutorial.start({replay:true});for(let i=0;i<intro;i++)tutorial.advance();const before=structuredClone(gs.state);tutorial.useHintButton();tutorial.useHintButton();
 const {progress:beforeProgress,...beforeState}=before,{progress:afterProgress,...afterState}=gs.state;assert.deepEqual(afterState,beforeState);assert.deepEqual(afterProgress.hints,beforeProgress.hints);assert.deepEqual(afterProgress.mainObjective,beforeProgress.mainObjective);assert.equal(tutorial.locksHome(),false);
 tutorial.advance();assert.equal(tutorial.tip,null);assert.equal(tutorial.position.index,tipsFor(true).length);
});
test('old numeric saves retain their current card or finished state, and their seen flags are preserved',()=>{
 for(const replay of [false,true]){
  const legacy=tipsFor(replay).filter(t=>!t.hintLesson);
  for(let step=0;step<=legacy.length;step++){
   const p={tutorial:{step,replay,seen:{'map-subway':true},leftHome:true,homeHint:true}};let writes=0;
   const t=createTutorial({progress:()=>p,save:()=>{writes++;}});assert.equal(t.tip?.id,legacy[step]?.id,`${replay}:${step}`);assert.equal(p.tutorial.version,TUTORIAL_VERSION);assert.equal(writes,1);assert.deepEqual(p.tutorial.seen,{'map-subway':true});assert.equal(p.tutorial.leftHome,true);assert.equal(p.tutorial.homeHint,true);
   createTutorial({progress:()=>p,save:()=>{writes++;}});assert.equal(writes,1,'migration happens once');
  }
 }
 const old={};make(old);assert.equal(old.tutorial,undefined,'old journeys without a tutorial are not restarted');
});
test('a new save resumes the new hint lesson and Skip still goes to the bed without collecting it',()=>{
 const p={},t=make(p);t.start();for(let i=0;i<intro;i++)t.advance();assert.equal(make(p).tip.id,'hints-button');t.skip();assert.equal(t.tip.id,'bed');assert.equal(t.locksHome(),true);
});

test('an older journey imported while the game is open is migrated before its next card is read',()=>{
 const p={},t=make(p);t.start();p.tutorial={step:8,seen:{'after-bed':true}};assert.equal(t.tip.id,'bed');assert.equal(p.tutorial.version,TUTORIAL_VERSION);assert.equal(p.tutorial.seen['after-bed'],true);
 p.tutorial={step:8,replay:true};assert.equal(t.tip,null);assert.equal(p.tutorial.step,tipsFor(true).length);
});
