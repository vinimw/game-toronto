// Spec 0183: the "you need money" tip at the Kream counter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {needMoneyTip,createNeedMoneyTip,MONEY_TIP_SECONDS,MONEY_TIP_REARM_METRES} from '../src/tutorial/need-money-tip.js';
import {createGameState} from '../src/game-state.js';
import {createEconomy,PRICES,PRODUCTS,FAILURE} from '../src/economy.js';
import {createProgression} from '../src/progression.js';
import {memories} from '../src/memories.js';

const fake=()=>{const log=[];return {log,
  card:{element:{classList:{remove(){}}},show:(tip,options)=>log.push(['show',tip,options]),hide:()=>log.push(['hide'])},
  sounds:{appear:()=>log.push(['appear']),dismiss:()=>log.push(['dismiss'])}};};
const memory=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};

test('the words: how much is missing, that a delivery pays $10, and where to start one',()=>{
  const tip=needMoneyTip({shopName:'Kream',missing:18,giverName:'Osgoode Station'});
  assert.match(tip.text[0],/\$18 more\*\* for Kream/);
  assert.match(tip.text[1],new RegExp(`\\$${PRICES.delivery}\\*\\* each`));assert.match(tip.text[1],/Osgoode Station/);
  assert.match(needMoneyTip({shopName:'Kream',missing:8}).text[0],/\$8 more/);
  assert.match(needMoneyTip({shopName:'Kream',missing:8}).text[1],/\?\*\* on the map/,'no giver known: still says where');
  assert.match(needMoneyTip({shopName:'Kream',missing:8,onJob:true}).text[1],/Finish the delivery/);
  assert.equal(needMoneyTip({shopName:'Kream',missing:.4}).text[0].includes('$1 more'),true,'never $0 more');
  assert.equal(tip.who,'her');assert.equal(tip.hint,true);
});

test('it shows once, not on every E; it runs out; walking away brings it back',()=>{
  const {log,card,sounds}=fake(),ui=createNeedMoneyTip({root:null,card,sounds});
  const ask=position=>ui.offer({shopName:'Kream',missing:18,position});
  assert.equal(ask([0,0]),true);assert.equal(ui.visible,true);
  assert.equal(ask([0,0]),false,'a second press of E while it is up');
  assert.equal(log.filter(e=>e[0]==='show').length,1);
  assert.equal(log.find(e=>e[0]==='show')[2].showSkip,false);
  ui.update(MONEY_TIP_SECONDS+1,[0,0]);assert.equal(ui.visible,false,'it left by itself');
  assert.equal(ask([1,1]),false,'still at the counter: quiet');
  ui.update(1,[MONEY_TIP_REARM_METRES-1,0]);assert.equal(ask([0,0]),false);
  ui.update(1,[MONEY_TIP_REARM_METRES+1,0]);assert.equal(ask([MONEY_TIP_REARM_METRES+1,0]),true,'after walking away it may come again');
  // Dismissed with the button: the same.
  log.find(e=>e[0]==='show')[2].handlers.next();assert.equal(ui.visible,false);
  assert.equal(ask([MONEY_TIP_REARM_METRES+1,0]),false);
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

test('main.js calls the tip only when the failure is for funds, and only for Kream',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/result\.code==='insufficient-funds'\)moneyTipFor\(shop,productId\)/);
  assert.match(source,/shop\.id!=='kream'/);
});
