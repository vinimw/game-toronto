import {TORONTO_ORDER} from '../src/memory-collections.js';
// Spec 0188: paid hints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHints,LINES,HINT_PRICE,WORK_MISSION_ID} from '../src/hints/hints.js';
import {HINTS} from '../src/hints/hint-list.js';
import {createHintDialog,HINT_AWAY_METRES} from '../src/hints/hint-dialog.js';
import {createMainObjective} from '../src/tutorial/main-objective.js';
import {createEconomy,PRICES} from '../src/economy.js';
import {createGameState} from '../src/game-state.js';
import {memories} from '../src/memories.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
function setup({wallet=0,found=[],list=HINTS}={}){
  const gs=createGameState({storage:store()});gs.state.wallet=wallet;
  const economy=createEconomy(gs),unlocked=new Set(found);let n=0;
  const hints=createHints({progress:()=>gs.state.progress,save:()=>gs.save(),isUnlocked:id=>unlocked.has(id),balance:()=>economy.balance(),
    spend:(a,id)=>economy.debit(a,{eventId:id}),list,exists:()=>true});
  return {gs,economy,hints,unlocked,pay:()=>hints.pay('hint#'+(++n))};
}

test('the price is $15 and lives in the economy',()=>{assert.equal(HINT_PRICE,15);assert.equal(PRICES.hint,15);});

test('there is a hint for every memory the game has, in the order of the owner\'s cards (home 1-6, then the city)',()=>{
  const ids=HINTS.map(h=>h.memory);
  for(const m of memories.filter(m=>!m.demo||m.id.startsWith('home-')))assert.ok(ids.includes(m.id),'no hint for '+m.id);
  assert.deepEqual(ids,[...memories.filter(m=>m.kind==='home').sort((a,b)=>a.number-b.number).map(m=>m.id),...TORONTO_ORDER]);
  for(const h of HINTS){assert.ok(h.text.length>20&&h.place&&h.go);assert.equal(Object.keys(h.go).filter(k=>['at','anchor','arrival'].includes(k)).length,1);}
});

test('the next hint is the first memory not found: found 15 and not 1 gives the first',()=>{
  const {hints}=setup({found:HINTS.slice(1).map(h=>h.memory)});
  assert.equal(hints.next().memory,'home-bed');
  const all=setup({found:HINTS.map(h=>h.memory)});
  assert.equal(all.hints.next(),null);assert.equal(all.hints.request().kind,'none');
});

test('with the money: pay, charged once, the hint is active and nothing else can be asked',()=>{
  const {hints,economy,pay}=setup({wallet:20});
  assert.equal(hints.request().kind,'pay');
  const r=pay();assert.equal(r.ok,true);assert.equal(r.hint.memory,'home-bed');assert.equal(economy.balance(),5);
  assert.equal(hints.phase(),'active');
  const again=hints.request();assert.equal(again.kind,'blocked');assert.equal(again.hint.memory,'home-bed');
  assert.equal(pay().ok,false);assert.equal(economy.balance(),5,'a blocked request never charges');
});

test('without the money: the work offer; accepting starts the mission; every tap after says how much is still missing',()=>{
  const {hints,economy,gs}=setup({wallet:4});
  assert.deepEqual(hints.request(),{kind:'work',missing:11});
  assert.equal(hints.startWork(),true);assert.equal(hints.phase(),'work');
  assert.deepEqual(hints.request(),{kind:'still-working',missing:11});
  assert.equal(hints.readyToPay(),false);
  economy.credit(10,{eventId:'d1'});assert.equal(hints.readyToPay(),false);
  economy.credit(10,{eventId:'d2'});assert.equal(hints.readyToPay(),true);
  assert.equal(hints.request().kind,'pay');
  assert.equal(JSON.parse(JSON.stringify(gs.state.progress.hints)).phase,'work');
});

test('leaving the mission stops the suggestions: readyToPay is false and the next tap offers work again, not a reminder',()=>{
  const {hints,economy}=setup({wallet:0});
  hints.startWork();hints.cancelWork();assert.equal(hints.phase(),'idle');
  economy.credit(15,{eventId:'x'});assert.equal(hints.readyToPay(),false);
});

test('a paid hint ends when its memory is found; then a new one can be asked, for the next memory',()=>{
  const {hints,unlocked,pay,economy}=setup({wallet:45});
  pay();assert.equal(hints.finished(),null);
  unlocked.add('home-bed');
  assert.equal(hints.finished().memory,'home-bed');assert.equal(hints.finished(),null,'once');
  assert.equal(hints.request().kind,'pay');
  assert.equal(pay().hint.memory,'home-balcony');assert.equal(economy.balance(),15);
});

test('giving up a paid hint frees the slot (no refund); the same memory is offered again',()=>{
  const {hints,pay,economy}=setup({wallet:15});
  pay();assert.equal(hints.giveUp(),true);assert.equal(economy.balance(),0);assert.equal(hints.next().memory,'home-bed');
  assert.equal(hints.giveUp(),false);
});

test('the blocked words name the last hint and keep his joke; the other lines say the price',()=>{
  assert.match(LINES.blocked({place:'Second Cup'}).join(' '),/one active hint.*\*\*Second Cup\*\*.*not always be nice\. Hahaha/);
  assert.match(LINES.pay().join(' '),/hints are not free.*\$15/);
  assert.match(LINES.work({missing:11}).join(' '),/\$15.*\$11 short.*work for it.*closest place/);
  assert.match(LINES.enough().join(' '),/money you needed for a hint/);
});

test('a hint becomes a main objective at its place; the work mission points at the pickup; clearIf drops only hint missions',()=>{
  const {hints,gs}=setup({wallet:15});
  const m=hints.missionFor(HINTS.find(h=>h.memory==='second-cup'),go=>go.anchor==='second-cup:entrance'?[10,20]:null);
  assert.equal(m.id,'hint:second-cup');assert.deepEqual(m.place.destination,[10,20]);
  assert.equal(hints.missionFor(HINTS.find(h=>h.memory==='second-cup'),()=>null),null,'a place that is not on the map gives no mission');
  const obj=createMainObjective({progress:()=>gs.state.progress,save:()=>{}});
  assert.equal(obj.give(m.id,m.place),true);assert.equal(obj.target().destination[0],10);
  const w=hints.workMission({name:'Osgoode Station',at:[1,2]});assert.equal(w.id,WORK_MISSION_ID);assert.match(w.place.text,/\$15/);
  assert.equal(obj.clearIf('custom:'),false);assert.equal(obj.clearIf('hint:'),true);assert.equal(obj.current(),null);
});

test('the debit is idempotent and never goes below zero',()=>{
  const {economy}=setup({wallet:20});
  assert.equal(economy.debit(15,{eventId:'a'}).ok,true);assert.equal(economy.debit(15,{eventId:'a'}).ok,false);
  assert.equal(economy.debit(15,{eventId:'b'}).code,'insufficient-funds');assert.equal(economy.balance(),5);
});

test('the card: one answer each, walking away sets nothing',()=>{
  const log=[],card={element:{classList:{remove(){},toggle(){}},querySelector:()=>({})},show:(t,o)=>log.push(['show',t,o]),hide(){}};
  const ui=createHintDialog({root:null,card,sounds:{appear(){},dismiss(){}}});
  let a=0,b=0;
  const ask=()=>ui.show({text:['x'],primary:{label:'Pay',run:()=>a++},secondary:{label:'No',run:()=>b++},position:[0,0]});
  ask();log.at(-1)[2].handlers.next();log.at(-1)[2].handlers.next();assert.deepEqual([a,b],[1,0]);
  ask();log.at(-1)[2].handlers.skip();assert.deepEqual([a,b],[1,1]);
  ask();ui.update([HINT_AWAY_METRES+1,0]);assert.equal(ui.visible,false);assert.deepEqual([a,b],[1,1]);
});

test('the hint button sits next to the bell and everything is wired',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.ok(html.indexOf('id="btn-hints"')>0&&html.indexOf('id="btn-hints"')<html.indexOf('id="btn-notifications"'));
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  for(const part of ["$('btn-hints')",'hints.request()','hintSection(','syncHints()'])assert.ok(main.includes(part),part);
});
