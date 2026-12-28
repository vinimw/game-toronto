// Spec 0106 (V17): data-driven memory and achievement triggers, exact establishment + product matching, idempotent unlocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameState} from '../src/game-state.js';
import {createEconomy} from '../src/economy.js';
import {createProgression,validateDefinitions,validateTrigger,matches,achievementsMarkup,TRIGGER_TYPES} from '../src/progression.js';
import {DEMO_MEMORIES,DEMO_ACHIEVEMENTS,demoEnabled,DEMO_BAG,grantDemoBag} from '../src/demo-fixtures.js';
import {INTERACTION_DESCRIPTORS} from '../src/interaction-descriptors.js';
import {albumMarkup} from '../src/memory-album.js';
import {memories as legacy,MEMORY_ID} from '../src/memories.js';
import {addItem} from '../src/inventory.js';

const memory=()=>{const store=new Map();return {store,getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};
// Synthetic fixtures: nothing here is real content.
const FIX_MEMORIES=[
  {id:'m-place',regionId:'toronto',title:'Fixture place',trigger:{type:'arrival',id:'fixture-place'}},
  {id:'m-object',regionId:'toronto',title:'Fixture object',trigger:{type:'interaction',objectId:'fixture-object'}},
  {id:'m-buy',regionId:'toronto',title:'Fixture purchase',trigger:{type:'purchase',locationId:'second-cup',productId:'matcha'}},
  {id:'m-item',regionId:'toronto',title:'Fixture item',trigger:{type:'item',itemId:'soft-drink',action:'consume'}},
  {id:'m-held',regionId:'toronto',title:'Fixture held',trigger:{type:'item',itemId:'fixture-key',action:'possess'}},
  {id:'m-chain',regionId:'toronto',title:'Fixture chain',trigger:{type:'memory',id:'m-place'},requires:['m-place']},
  {id:'m-pre',regionId:'toronto',title:'Fixture prerequisite',trigger:{type:'arrival',id:'fixture-late'},requires:['m-object']},
];
const FIX_ACH=[{id:'a-matcha',name:'Fixture matcha',description:'Fixture.',trigger:{type:'purchase',locationId:'second-cup',productId:'matcha'}}];
const setup=(extra={})=>{const storage=memory(),gs=createGameState(storage),eco=createEconomy(gs),prog=createProgression(gs,{memories:FIX_MEMORIES,achievements:FIX_ACH,...extra});return {storage,gs,eco,prog};};
const commit=(eco,prog,locationId,productId,id)=>{const r=eco.purchase({eventId:id,locationId,productId});return {r,out:r.ok?prog.handle(r.event):null};};

test('each trigger type unlocks only its intended memory, and it persists',()=>{
  const {gs,prog,storage}=setup();
  assert.deepEqual(TRIGGER_TYPES,['arrival','interaction','purchase','item','memory']);
  assert.deepEqual(prog.handle({type:'arrival',id:'elsewhere'}).memories,[]);
  assert.deepEqual(prog.handle({type:'arrival',id:'fixture-place'}).memories.map(m=>m.id),['m-place','m-chain'],'a prerequisite chain unlocks in the same pass');
  assert.deepEqual(prog.handle({type:'interaction',objectId:'fixture-object'}).memories.map(m=>m.id),['m-object']);
  assert.deepEqual(prog.handle({type:'item',action:'possess',itemId:'fixture-key'}).memories.map(m=>m.id),['m-held']);
  assert.deepEqual(prog.handle({type:'item',action:'consume',itemId:'fixture-key'}).memories,[],'possess is not consume');
  assert.deepEqual(prog.handle({type:'item',action:'consume',itemId:'soft-drink'}).memories.map(m=>m.id),['m-item']);
  const reloaded=createGameState(storage);
  assert.deepEqual([...reloaded.state.unlockedMemories].sort(),['m-chain','m-held','m-item','m-object','m-place']);
});

test('prerequisite memories gate an unlock until they are unlocked',()=>{
  const {prog}=setup();
  assert.deepEqual(prog.handle({type:'arrival',id:'fixture-late'}).memories,[],'m-object not unlocked yet');
  prog.handle({type:'interaction',objectId:'fixture-object'});
  assert.deepEqual(prog.handle({type:'arrival',id:'fixture-late'}).memories.map(m=>m.id),['m-pre']);
});

test('repeat actions never unlock or notify twice',()=>{
  const {gs,prog}=setup();
  assert.equal(prog.handle({type:'arrival',id:'fixture-place'}).memories.length,2);
  for(let i=0;i<3;i++){const again=prog.handle({type:'arrival',id:'fixture-place'});assert.deepEqual(again,{memories:[],achievements:[]});}
  assert.equal(gs.state.unlockedMemories.filter(id=>id==='m-place').length,1);
});

test('purchase triggers need the exact establishment AND product',()=>{
  const {gs,eco,prog}=setup();gs.state.wallet=100;
  assert.equal(commit(eco,prog,'second-cup','coffee','t1').out.memories.length,0,'another drink at the right branch');
  assert.equal(commit(eco,prog,'second-cup-other-branch','matcha','t2').out.achievements.length,0,'the same drink at another branch');
  assert.equal(commit(eco,prog,'sake-bar-kushi','beer','t3').out.memories.length,0);
  assert.equal(prog.hasAchievement('a-matcha'),false);
  const hit=commit(eco,prog,'second-cup','matcha','t4').out;
  assert.deepEqual(hit.memories.map(m=>m.id),['m-buy']);assert.deepEqual(hit.achievements.map(a=>a.id),['a-matcha']);
  assert.ok(gs.state.inventory.includes('matcha'),'spec 0218: the drink is in the inventory, and the purchase alone unlocks');
  assert.equal(gs.state.achievements['a-matcha'].eventId,'t4','the unlock keeps the event identity');
  const again=commit(eco,prog,'second-cup','matcha','t5').out;assert.deepEqual(again,{memories:[],achievements:[]},'a repeat purchase pays but never unlocks or notifies twice');
  assert.equal(gs.state.wallet,100-3-3-4-3-3);
});

test('failed purchases, replays and previews never unlock',()=>{
  const {gs,eco,prog}=setup();gs.state.wallet=2;
  const failed=eco.purchase({eventId:'x1',locationId:'second-cup',productId:'matcha'});assert.equal(failed.ok,false);
  assert.deepEqual(prog.handle({type:'purchase',transactionId:'x1',locationId:'second-cup',productId:'matcha',status:'failed'}),{memories:[],achievements:[]});
  assert.deepEqual(prog.handle({type:'purchase',transactionId:'x2',locationId:'second-cup',productId:'matcha'}),{memories:[],achievements:[]},'no committed status');
  gs.state.wallet=10;
  const ok=eco.purchase({eventId:'x3',locationId:'second-cup',productId:'matcha'});
  assert.equal(prog.handle(ok.event).achievements.length,1);
  assert.deepEqual(prog.handle(ok.event),{memories:[],achievements:[]},'the same transaction replayed after a reload');
  assert.equal(prog.handle({type:'purchase',transactionId:'x4',locationId:'second-cup',productId:'matcha',status:'committed'}).achievements.length,0);
});

test('unlocks and achievements survive a reload and work through the economy event bridge',()=>{
  const {gs,eco,prog,storage}=setup();
  eco.subscribe(e=>{if(e.type==='purchase')prog.handle(e);});
  eco.purchase({eventId:'b1',locationId:'second-cup',productId:'matcha'});
  const gs2=createGameState(storage);
  assert.ok(gs2.state.unlockedMemories.includes('m-buy'));assert.ok(gs2.state.achievements['a-matcha']);
  assert.equal(createProgression(gs2,{memories:FIX_MEMORIES,achievements:FIX_ACH}).handle({type:'purchase',transactionId:'b1',locationId:'second-cup',productId:'matcha',status:'committed'}).achievements.length,0);
});

test('data validation: bad triggers and unknown prerequisites are reported, good data is clean',()=>{
  assert.deepEqual(validateDefinitions({memories:FIX_MEMORIES,achievements:FIX_ACH}),[]);
  assert.match(validateTrigger({type:'purchase',locationId:'x'}),/productId/,'a purchase trigger needs both ids');
  assert.match(validateTrigger({type:'purchase',productId:'x'}),/locationId/);
  assert.match(validateTrigger({type:'teleport'}),/unknown trigger/);assert.match(validateTrigger({type:'item',itemId:'a',action:'eat'}),/possess or consume/);
  const bad=validateDefinitions({memories:[{id:'a',requires:['ghost']},{id:'a'}],achievements:[{id:'z',trigger:{type:'arrival',id:'x'}}]});
  assert.ok(bad.some(p=>/ghost/.test(p)));assert.ok(bad.some(p=>/duplicate/.test(p)));assert.ok(bad.some(p=>/English name/.test(p)));
  assert.equal(matches({type:'purchase',locationId:'a',productId:'b'},{type:'purchase',status:'committed',locationId:'a',productId:'c'}),false);
  assert.deepEqual(validateDefinitions({memories:[...legacy,...DEMO_MEMORIES],achievements:DEMO_ACHIEVEMENTS}),[],'the shipped data is valid');
});

test('the old memory and its progress are preserved; old saves migrate',()=>{
  const storage=memory();
  storage.setItem('toronto-live-progress-v1',JSON.stringify({version:2,unlockedMemories:[MEMORY_ID],discoveredMemories:[MEMORY_ID],inventory:[],progress:{}}));
  const gs=createGameState(storage);
  assert.deepEqual(gs.state.unlockedMemories,[MEMORY_ID]);assert.deepEqual(gs.state.achievements,{});
  assert.equal(createProgression(gs,{memories:legacy}).handle({type:'arrival',id:'anything'}).memories.length,0,'the proximity memory has no trigger and keeps its own flow');
});

test('album: locked and unlocked states, replay of unlocked entries, achievements list',()=>{
  const gs=createGameState(memory());
  const html=albumMarkup([...legacy,...DEMO_MEMORIES],gs.state);
  assert.match(html,/Locked memory/);assert.ok(!/data-(open|select)-memory/.test(html),'nothing to replay yet');
  gs.unlockMemory('demo-location-memory');
  assert.match(albumMarkup(DEMO_MEMORIES,gs.state,{selected:'demo-location-memory'}),/data-open-memory="demo-location-memory"/,'unlocked entries can be replayed');
  assert.match(achievementsMarkup([],gs.state),/No achievements yet/);
  assert.match(achievementsMarkup(DEMO_ACHIEVEMENTS,gs.state),/Locked achievement/);
  gs.state.achievements['demo-matcha-at-second-cup']={at:'now'};
  assert.match(achievementsMarkup(DEMO_ACHIEVEMENTS,gs.state),/Demo · Matcha at Second Cup/);
});

test('demo fixtures are off unless asked for and are labelled synthetic',()=>{
  assert.equal(demoEnabled(''),false);assert.equal(demoEnabled('?demo-fixtures=1'),true);assert.equal(demoEnabled('?demo-fixtures=0'),false);
  for(const m of DEMO_MEMORIES){assert.equal(m.synthetic,true);assert.match(m.title,/^Demo ·/);assert.match(m.narrative,/synthetic/);}
  for(const a of DEMO_ACHIEVEMENTS){assert.equal(a.synthetic,true);assert.match(a.name,/^Demo ·/);}
  const gs=createGameState(memory());
  assert.equal(grantDemoBag(gs,id=>addItem(gs.state.inventory,id)),true);assert.equal(gs.state.inventory.length,DEMO_BAG.length);
  assert.equal(grantDemoBag(gs,id=>addItem(gs.state.inventory,id)),false,'once only');
});

test('interaction descriptors cover The Parker, Broadway, Parkwood, Chinatown and the objects at home, with no story content',()=>{
  const ids=INTERACTION_DESCRIPTORS.map(d=>d.id);
  for(const need of ['the-parker','parkwood-6','chinatown','home-coffee-machine','home-stove','home-uber-eats'])assert.ok(ids.includes(need),need);
  assert.ok(ids.some(id=>id.startsWith('broadway')));
  for(const d of INTERACTION_DESCRIPTORS){assert.equal(d.free,!['home-uber-eats','kream-ddujjonku','second-cup-iced-coffee'].includes(d.id));assert.equal(validateTrigger(d.kind==='object'?{type:'interaction',objectId:'x'}:d.event),null,d.id);}
  assert.ok(!INTERACTION_DESCRIPTORS.some(d=>d.narrative||d.dialogue));
});
