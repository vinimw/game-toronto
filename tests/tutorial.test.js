import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createTutorial,WAIT_FALLBACK_SECONDS,MOVE_DISTANCE} from '../src/tutorial/tutorial.js';
import {TIPS,tipsFor,BED_MEMORY,SIDES,POSES,MAP_TIPS,METRO_TIP,AFTER_BED_TIP} from '../src/tutorial/tips.js';

// Spec 0182.
const make=(unlocked=[])=>{
  const state={progress:{}};let saves=0;
  const tutorial=createTutorial({progress:()=>state.progress,save:()=>{saves++;},isUnlocked:id=>unlocked.includes(id)});
  return {state,tutorial,unlocked,saves:()=>saves};
};

test('only a player with no tutorial, no memory found and none discovered is new',()=>{
  const {tutorial}=make();
  assert.equal(tutorial.isNewPlayer({unlockedMemories:[],discoveredMemories:[]}),true);
  assert.equal(tutorial.isNewPlayer({unlockedMemories:['home-bed'],discoveredMemories:[]}),false);
  assert.equal(tutorial.isNewPlayer({unlockedMemories:[],discoveredMemories:['home-bed']}),false);
  tutorial.start();
  assert.equal(tutorial.isNewPlayer({unlockedMemories:[],discoveredMemories:[]}),false);
});

test('an old save has no tutorial and no lock',()=>{
  const {tutorial}=make();
  assert.equal(tutorial.tip,null);assert.equal(tutorial.locksHome(),false);assert.equal(tutorial.bedObjective(),false);
});

test('the tips run in order and the house is locked from the start until the bed memory is found',()=>{
  const {tutorial,unlocked,state}=make();
  tutorial.start();
  assert.equal(tutorial.tip.id,'welcome');assert.equal(tutorial.locksHome(),true);assert.equal(state.progress.tutorial.step,0);
  tutorial.advance();assert.equal(tutorial.tip.id,'move');
  tutorial.skip(); // skipping unlocks nothing: it lands on the last tip
  assert.equal(tutorial.tip.id,'bed');assert.equal(tutorial.locksHome(),true);assert.equal(tutorial.bedObjective(),true);
  unlocked.push(BED_MEMORY);
  assert.equal(tutorial.tip,null);assert.equal(tutorial.locksHome(),false);assert.equal(tutorial.bedObjective(),false);
});

test('a tip that waits lets go after the move and the look, or after a few seconds',()=>{
  const {tutorial}=make();
  tutorial.start();tutorial.advance();
  assert.equal(tutorial.tip.waitFor,'move-and-look');assert.equal(tutorial.canContinue(),false);
  tutorial.update(.1,{movedMetres:MOVE_DISTANCE+1});assert.equal(tutorial.canContinue(),false);
  tutorial.update(.1,{looking:true});assert.equal(tutorial.canContinue(),true);
  tutorial.advance();tutorial.advance(); // memories → album
  assert.equal(tutorial.tip.id,'album');assert.equal(tutorial.canContinue(),false);
  assert.equal(tutorial.update(.1,{modalOpen:true}),false);
  assert.equal(tutorial.update(.1,{modalOpen:false}),true); // the album was opened and closed
  tutorial.advance();tutorial.advance(); // map, inventory…
  const fresh=make();fresh.tutorial.start();fresh.tutorial.advance();
  fresh.tutorial.update(WAIT_FALLBACK_SECONDS+1,{});assert.equal(fresh.tutorial.canContinue(),true);
});

test('a replay ends before the bed and never locks anything',()=>{
  const {tutorial}=make([BED_MEMORY]);
  tutorial.start({replay:true});
  assert.equal(tutorial.replay,true);assert.equal(tutorial.locksHome(),false);
  const total=tutorial.position.total;assert.equal(total,tipsFor(true).length);
  for(let i=0;i<total;i++)tutorial.advance();
  assert.equal(tutorial.tip,null);
});

test('every tip has a drawing, a side, words, and a real HUD button when it points',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  for(const tip of TIPS){
    assert.ok(SIDES.includes(tip.side),tip.id);assert.ok(POSES.includes(tip.pose),tip.id);assert.ok(['her','him'].includes(tip.who),tip.id);
    assert.ok(tip.text.length&&tip.text.every(t=>t.length>0),tip.id);
    for(const who of ['her','him'])assert.ok(existsSync(new URL(`../public/assets/tutorial/tip-${who}-${tip.pose}.webp`,import.meta.url)),tip.id);
    if(tip.target)assert.ok(html.includes(`id="${tip.target}"`),tip.id+' → '+tip.target);
  }
  assert.equal(TIPS.filter(t=>t.last).length,1);assert.equal(TIPS.at(-1).last,true);
  // Narrators alternate, so the two voices take turns.
  TIPS.slice(1).forEach((tip,i)=>assert.notEqual(tip.who,TIPS[i].who,tip.id));
});

// Spec 0181: the tip when she leaves home, and the main objective it gives.
import {LEAVE_HOME_TIP} from '../src/tutorial/tips.js';
import {createMainObjective,PLACES} from '../src/tutorial/main-objective.js';

test('the leave-home tip comes once, after the bed memory, never in a replay or for a save with no tutorial',()=>{
  const old=make([BED_MEMORY]);assert.equal(old.tutorial.leaveTip(),null);
  const early=make();early.tutorial.start();assert.equal(early.tutorial.leaveTip(),null);
  const {tutorial,unlocked,state}=make();tutorial.start();unlocked.push(BED_MEMORY);
  assert.equal(tutorial.leaveTip().id,'leave-home');
  tutorial.finishLeaveTip();assert.equal(tutorial.leaveTip(),null);assert.equal(state.progress.tutorial.leftHome,true);
  const replay=make([BED_MEMORY]);replay.tutorial.start({replay:true});assert.equal(replay.tutorial.leaveTip(),null);
  assert.ok(LEAVE_HOME_TIP.objective in PLACES);assert.ok(SIDES.includes(LEAVE_HOME_TIP.side));assert.ok(POSES.includes(LEAVE_HOME_TIP.pose));
});

test('the main objective is given, routed, reached once and survives a reload',()=>{
  const progress={};let saves=0;
  const make2=()=>createMainObjective({progress:()=>progress,save:()=>{saves++;}});
  const objective=make2();
  assert.equal(objective.current(),null);assert.equal(objective.target(),null);assert.equal(objective.give('nowhere'),false);
  assert.equal(objective.give('st-clair-station'),true);
  const place=PLACES['st-clair-station'];
  assert.equal(make2().current().id,'st-clair-station'); // a new object over the same save
  assert.equal(objective.target().destination,place.destination);assert.equal(objective.target().objective,true);
  assert.equal(objective.reached([0,0]),false);
  assert.equal(objective.reached([place.destination[0]+place.arrivalRadius-1,place.destination[1]]),true);
  assert.equal(objective.complete(),true);assert.equal(objective.complete(),false);
  assert.equal(objective.current(),null);assert.equal(objective.give('st-clair-station'),false); // already reached
});

// The locked house (spec 0182), with the real memories of the game.
import {memories} from '../src/memories.js';
import {homeMemoryPoints,homeOfferWhileLocked,markerUnlocked,LOCK_LABEL} from '../src/tutorial/tutorial.js';
import {createGameState} from '../src/game-state.js';

const points=memories.filter(m=>m.regionId==='parkwood-home').map(memory=>({memory,position:[0,0]}));
const memStorage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};

test('the house has six memories; while locked only the bed is left, and after the bed all six are back',()=>{
  assert.equal(points.length,6);
  assert.deepEqual(homeMemoryPoints(points,true).map(p=>p.memory.id),[BED_MEMORY]);
  assert.equal(homeMemoryPoints(points,false).length,6);
});

test('while locked the door answers with a notice and every other spot offers nothing; the markers of the others stay quiet',()=>{
  assert.equal(homeOfferWhileLocked('door').label,LOCK_LABEL);
  for(const spot of ['stove','coffee','table','phone','balcony','bathtub','bed',undefined])assert.equal(homeOfferWhileLocked(spot),null,String(spot));
  const open=id=>false,quiet=markerUnlocked(open,true);
  assert.equal(quiet(BED_MEMORY),false);          // the bed marker still glows
  assert.equal(quiet('home-balcony'),true);       // the others show as already open (nothing to find yet)
  assert.equal(markerUnlocked(open,false)('home-balcony'),false);
});

test('a new journey is locked, skipping keeps it locked, a reload in the middle keeps the step, the bed memory opens everything',()=>{
  const storage=memStorage(),state=createGameState(storage);
  const mk=()=>createTutorial({progress:()=>state.state.progress,save:()=>state.save(),isUnlocked:id=>state.state.unlockedMemories.includes(id)});
  let tutorial=mk();
  assert.equal(tutorial.isNewPlayer(state.state),true);
  tutorial.start();tutorial.advance();tutorial.advance();
  // Reload in the middle: a new game state reads the same save.
  const again=createGameState(storage);
  tutorial=createTutorial({progress:()=>again.state.progress,save:()=>again.save(),isUnlocked:id=>again.state.unlockedMemories.includes(id)});
  assert.equal(tutorial.position.index,2);assert.equal(tutorial.locksHome(),true);
  tutorial.skip();assert.equal(tutorial.locksHome(),true);assert.equal(tutorial.tip.id,'bed');
  const third=createGameState(storage);
  const afterReload=createTutorial({progress:()=>third.state.progress,save:()=>third.save(),isUnlocked:id=>third.state.unlockedMemories.includes(id)});
  assert.equal(afterReload.tip.id,'bed');assert.equal(afterReload.locksHome(),true);
  third.unlockMemory(BED_MEMORY);
  assert.equal(afterReload.locksHome(),false);assert.equal(afterReload.tip,null);
});

test('a player with a saved journey is never locked in',()=>{
  // An old save: memories found, no tutorial key.
  const storage=memStorage();
  const first=createGameState(storage);first.unlockMemory('home-bed');first.unlockMemory('second-cup');
  const saved=createGameState(storage);
  const tutorial=createTutorial({progress:()=>saved.state.progress,save:()=>saved.save(),isUnlocked:id=>saved.state.unlockedMemories.includes(id)});
  assert.equal(tutorial.isNewPlayer(saved.state),false);assert.equal(tutorial.locksHome(),false);assert.equal(tutorial.tip,null);
  // An old save with progress but no memory yet (only arrivals): no tutorial key means it is never locked unless it is started.
  const walker=createGameState(memStorage());walker.markArrival('parkwood-6');
  const t2=createTutorial({progress:()=>walker.state.progress,save:()=>walker.save(),isUnlocked:()=>false});
  assert.equal(t2.locksHome(),false);
  // An old save with no memory but a walk through the city is not new either.
  const city=createGameState(memStorage());city.markArrival('high-park-station');
  assert.equal(t2.isNewPlayer(city.state),false);
  assert.equal(t2.isNewPlayer(walker.state),true); // only the apartment so far
  // The test link on a save that already found the bed: it restarts the tips but the house is open.
  const link=createTutorial({progress:()=>saved.state.progress,save:()=>saved.save(),isUnlocked:id=>saved.state.unlockedMemories.includes(id)});
  link.start();assert.equal(link.locksHome(),false);
});

import {homeHintText,beginJourney} from '../src/tutorial/tutorial.js';

test('a panel tip is done when the panel was opened and closed, and "Next" works without opening it',()=>{
  const {tutorial}=make();
  tutorial.start();for(let i=0;i<4;i++)tutorial.advance(); // welcome, move, memories, album → map
  assert.equal(tutorial.tip.id,'map');assert.equal(tutorial.canContinue(),true);
  assert.equal(tutorial.update(.1,{modalOpen:true}),false);
  assert.equal(tutorial.update(.1,{modalOpen:false}),true);
});

test('the hint after the balcony names only what is still missing at home, once',()=>{
  const {tutorial,unlocked}=make([BED_MEMORY]);
  tutorial.start();tutorial.skip();
  assert.equal(tutorial.hint,null); // the balcony memory is not open yet
  unlocked.push('home-balcony');
  assert.match(tutorial.hint.text[0],/cook, make coffee or even order delivery\?/);
  unlocked.push('home-kitchen','home-delivery');
  assert.match(tutorial.hint.text[0],/you can make coffee\?/);
  assert.doesNotMatch(tutorial.hint.text[0],/cook|delivery/);
  tutorial.dismissHint();assert.equal(tutorial.hint,null);
  assert.equal(homeHintText([]),null);
  assert.equal(homeHintText(['cook','order delivery']),'Congratulations! Did you know you can cook or even order delivery? Look around the house and try to find all the memories.');
  const done=make([BED_MEMORY,'home-balcony','home-kitchen','home-coffee','home-delivery']);done.tutorial.start();
  assert.equal(done.tutorial.hint,null);
});

test('a new player starts with an empty wallet; a player with progress keeps theirs; the test link does not touch it',()=>{
  const fresh=createGameState(memStorage());
  const t1=createTutorial({progress:()=>fresh.state.progress,save:()=>fresh.save(),isUnlocked:()=>false});
  assert.equal(fresh.state.wallet,10);
  assert.equal(beginJourney(t1,fresh.state),true);assert.equal(fresh.state.wallet,0);assert.equal(t1.started(),true);
  const old=createGameState(memStorage());old.unlockMemory('home-bed');
  const t2=createTutorial({progress:()=>old.state.progress,save:()=>old.save(),isUnlocked:id=>old.state.unlockedMemories.includes(id)});
  assert.equal(beginJourney(t2,old.state),false);assert.equal(old.state.wallet,10);assert.equal(t2.started(),false);
  assert.equal(beginJourney(t2,old.state,{force:true}),true);assert.equal(old.state.wallet,10);
});

// Spec 0180: the map, trip and after-bed tips.
test('the map tips come one by one, once, and are remembered in the save',()=>{
  const {tutorial,state}=make();
  assert.equal(tutorial.sideTip('map'),null); // an old save has no tutorial
  tutorial.start();
  assert.equal(tutorial.sideTip('map').id,'map-subway');
  tutorial.markSeen('map-subway');assert.equal(tutorial.sideTip('map').id,'map-missions');
  tutorial.markSeen('map-missions');assert.equal(tutorial.sideTip('map'),null);
  assert.deepEqual(state.progress.tutorial.seen,{'map-subway':true,'map-missions':true});
  assert.equal(tutorial.sideTip('travel').id,'metro-travel');tutorial.markSeen('metro-travel');assert.equal(tutorial.sideTip('travel'),null);
});

test('the after-bed tip waits for the bed memory and never shows in a replay',()=>{
  const {tutorial,unlocked}=make();
  tutorial.start();assert.equal(tutorial.sideTip('home'),null);
  unlocked.push(BED_MEMORY);assert.equal(tutorial.sideTip('home').id,'after-bed');
  tutorial.markSeen('after-bed');assert.equal(tutorial.sideTip('home'),null);
  tutorial.start({replay:true});assert.equal(tutorial.sideTip('home'),null);
});

test('the one-shot tips have words in English and a legal pose and side',()=>{
  for(const tip of [...MAP_TIPS,METRO_TIP,AFTER_BED_TIP]){
    assert.ok(SIDES.includes(tip.side)&&POSES.includes(tip.pose),tip.id);assert.ok(tip.text.every(t=>/^[\x20-\x7e]+$/.test(t)),tip.id);
  }
});

