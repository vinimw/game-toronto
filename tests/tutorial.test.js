import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createTutorial,WAIT_FALLBACK_SECONDS,MOVE_DISTANCE} from '../src/tutorial/tutorial.js';
import {TIPS,tipsFor,BED_MEMORY,SIDES,POSES,MAP_TIPS,METRO_TIP,AFTER_BED_TIP} from '../src/tutorial/tips.js';

// Spec 0173.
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
