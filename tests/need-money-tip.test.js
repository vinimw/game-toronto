// Spec 0183: the "you need money" tip at the Kream counter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {needMoneyTip,createNeedMoneyTip,MONEY_TIP_AWAY_METRES,DECLINE_LABEL} from '../src/tutorial/need-money-tip.js';
import {createMainObjective} from '../src/tutorial/main-objective.js';
import {createGameState} from '../src/game-state.js';
import {createEconomy,PRICES,PRODUCTS,FAILURE} from '../src/economy.js';
import {createProgression} from '../src/progression.js';
import {memories} from '../src/memories.js';

const fake=()=>{const log=[];return {log,
  card:{element:{classList:{remove(){}},querySelector:()=>({})},show:(tip,options)=>log.push(['show',tip,options]),hide:()=>log.push(['hide'])},
  sounds:{appear:()=>log.push(['appear']),dismiss:()=>log.push(['dismiss'])}};};
const memory=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};

test('the words: how much is missing, that a delivery pays $10, where it starts, and the offer',()=>{
  const tip=needMoneyTip({shopName:'Kream',missing:18,giverName:'Osgoode Station'});
  assert.match(tip.text[0],/\$18 more\*\* for Kream/);
  assert.match(tip.text[1],new RegExp(`\\$${PRICES.delivery}\\*\\*`));assert.match(tip.text[1],/Osgoode Station/);assert.match(tip.text[1],/show you the way\?/);
  assert.match(needMoneyTip({shopName:'Kream',missing:8,giverName:'X'}).text[0],/\$8 more/);
  assert.equal(needMoneyTip({shopName:'Kream',missing:.4,giverName:'X'}).text[0].includes('$1 more'),true,'never $0 more');
  assert.equal(tip.button,'Show me the way');assert.equal(DECLINE_LABEL,'Not now');assert.equal(tip.who,'her');
});

test('it offers on every failed attempt; accept and decline each answer once; walking away withdraws it without setting anything',()=>{
  const {log,card,sounds}=fake(),ui=createNeedMoneyTip({root:null,card,sounds});
  let accepted=0,declined=0;
  const ask=()=>ui.offer({shopName:'Kream',missing:18,giverName:'X',position:[0,0],onAccept:()=>accepted++,onDecline:()=>declined++});
  ask();assert.equal(ui.visible,true);
  const handlers=()=>log.filter(e=>e[0]==='show').at(-1)[2].handlers;
  assert.equal(log.filter(e=>e[0]==='show').at(-1)[2].showSkip,true,'"Not now" is there');
  ask();assert.equal(log.filter(e=>e[0]==='appear').length,1,'pressing E again does not replay the sound');
  handlers().skip();assert.deepEqual([accepted,declined],[0,1]);assert.equal(ui.visible,false);
  ask();handlers().next();assert.deepEqual([accepted,declined],[1,1]);assert.equal(ui.visible,false);
  handlers().next();assert.deepEqual([accepted,declined],[1,1],'an answer counts once');
  ask();ui.update([MONEY_TIP_AWAY_METRES-1,0]);assert.equal(ui.visible,true);
  ui.update([MONEY_TIP_AWAY_METRES+1,0]);assert.equal(ui.visible,false);assert.deepEqual([accepted,declined],[1,1],'walking away sets nothing');
  assert.equal(ask(),true,'offered again the next time, with no cooldown');
});

test('accepting makes the pickup the main objective, saved with its place; declining or carrying on sets nothing',()=>{
  const store={progress:{}};let saves=0;
  const objective=createMainObjective({progress:()=>store.progress,save:()=>saves++});
  const place={name:'Osgoode Station',text:'Start a delivery at Osgoode Station',destination:[100,-200],arrivalRadius:12,reached:'You are at Osgoode Station.'};
  assert.equal(objective.current(),null);
  assert.equal(objective.give('custom:pickup:osgoode',{...place,destination:[NaN,0]}),false,'a broken place is refused');
  assert.equal(objective.current(),null);
  assert.equal(objective.give('custom:pickup:osgoode',place),true);
  assert.equal(objective.current().text,place.text);assert.deepEqual(objective.target().destination,[100,-200]);assert.equal(objective.target().objective,true);
  // It survives a reload (it is in the save) and is reached by walking there.
  const again=createMainObjective({progress:()=>JSON.parse(JSON.stringify(store.progress)),save(){}});
  assert.equal(again.current().name,'Osgoode Station');
  assert.equal(objective.reached([0,0]),false);assert.equal(objective.reached([105,-200]),true);
  assert.equal(objective.complete(),true);assert.equal(objective.current(),null);
  assert.equal(objective.give('custom:pickup:osgoode',place),true,'a pickup can be asked for again');
});

test('a purchase without the money fails for funds with the exact gap; with the money it works and opens memory 15',()=>{
  const gs=createGameState(memory()),economy=createEconomy(gs),engine=createProgression(gs,{memories});
  economy.subscribe(event=>{if(event.type==='purchase')engine.handle(event);});
  gs.state.wallet=10;
  const short=economy.purchase({eventId:'a',locationId:'kream',productId:'ddujjonku'});
  assert.equal(short.ok,false);assert.equal(short.code,FAILURE.funds.code);
  assert.equal(PRODUCTS.ddujjonku.price-economy.balance(),8,'the tip says $8 more');
  assert.equal(gs.state.unlockedMemories.includes('kream'),false);
  gs.state.wallet=30;
  const paid=economy.purchase({eventId:'b',locationId:'kream',productId:'ddujjonku'});
  assert.equal(paid.ok,true);assert.equal(economy.balance(),30-PRICES.dessert);
  assert.equal(gs.state.unlockedMemories.includes('kream'),true);
});

test('main.js offers only for a failed purchase for funds at Kream, and never with an objective or a job running',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/result\.code==='insufficient-funds'\)moneyTipFor\(shop,productId\)/);
  assert.match(source,/shop\.id!=='kream'/);
  assert.match(source,/if\(mainObjective\.current\(\)\|\|jobs\?\.active\?\.\(\)\)return;/);
  assert.match(source,/mainObjective\.give\('custom:pickup:'\+near\.pointId,place\)[^]*toggleObjectiveRoute\(true\)/);
});
