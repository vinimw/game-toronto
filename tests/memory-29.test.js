import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameState} from '../src/game-state.js';
import {createEconomy,PRICES,PRODUCTS,EFFECTS} from '../src/economy.js';
import {createProgression} from '../src/progression.js';
import {memories,MEMORY_ID,ALBUM_SLOTS,rarityOf} from '../src/memories.js';
import {SHOPS,shopAction,shopMenuMarkup,resolveShops} from '../src/shops.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {spawnAnchors} from '../src/spawn-link.js';
import {readFileSync} from 'node:fs';
import {HINTS} from '../src/hints/hint-list.js';
const memory=memories.find(m=>m.id==='kushi'),shop=SHOPS.find(s=>s.id==='sake-bar-kushi');
function setup(wallet=10){
  const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  const gs=createGameState(storage);gs.state.wallet=wallet;
  const economy=createEconomy(gs,{now:()=>100000}),progression=createProgression(gs,{memories}),unlocks=[];
  economy.subscribe(event=>unlocks.push(...progression.handle(event).memories));
  return {gs,economy,progression,unlocks,storage};
}
test('Kushi reuses its entrance and offers Asahi $5 and Sapporo $4 through a menu',()=>{
  assert.deepEqual(shop.products,['asahi','sapporo']);assert.equal(shop.approved,true);assert.equal(shopAction(shop).mode,'menu');
  assert.equal(PRICES.asahi,5);assert.equal(PRICES.sapporo,4);assert.equal(PRODUCTS.asahi.price,5);assert.equal(PRODUCTS.sapporo.price,4);
  const html=shopMenuMarkup(shop,{wallet:10,effects:EFFECTS});
  assert.match(html,/data-buy="asahi"/);assert.match(html,/data-buy="sapporo"/);assert.match(html,/\$5<\/b>/);assert.match(html,/\$4<\/b>/);assert.doesNotMatch(html,/provisional/);
  const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url)));
  const placed=resolveShops(spawnAnchors(landmarks)).find(p=>p.shop.id===shop.id);assert.ok(placed);assert.equal(shop.anchor,'sake-bar-kushi:entrance');
});
test('Asahi is consumed normally; a subsequent Sapporo purchase debits $4 and unlocks rare memory 29 once',()=>{
  const {gs,economy,unlocks}=setup();
  assert.equal(economy.purchase({eventId:'asahi-1',locationId:shop.id,productId:'asahi'}).ok,true);
  assert.equal(gs.state.wallet,5);assert.equal(unlocks.length,0);assert.equal(economy.speedFactors().walk,2);assert.equal(gs.state.inventory.length,0);
  const sapporo={eventId:'sapporo-1',locationId:shop.id,productId:'sapporo'};
  assert.equal(economy.purchase(sapporo).ok,true);assert.equal(gs.state.wallet,1);assert.deepEqual(unlocks.map(m=>m.id),['kushi']);
  assert.equal(economy.speedFactors().walk,2,'same drink effect refreshes; it never stacks');
  assert.equal(economy.purchase(sapporo).ok,false);assert.equal(gs.state.wallet,1);assert.equal(unlocks.length,1);
});
test('insufficient funds, wrong bar and uncommitted events never reveal Kushi',()=>{
  const poor=setup(3);assert.equal(poor.economy.purchase({eventId:'poor',locationId:shop.id,productId:'sapporo'}).ok,false);
  assert.equal(poor.gs.state.wallet,3);assert.equal(poor.unlocks.length,0);
  const other=setup();other.economy.purchase({eventId:'elsewhere',locationId:'japanese-yakitori-izakaya',productId:'sapporo'});assert.equal(other.unlocks.length,0);
  for(const status of [undefined,'pending','failed'])assert.deepEqual(other.progression.handle({type:'purchase',locationId:shop.id,productId:'sapporo',status}).memories,[]);
});
test('a collected Kushi survives reload and repeat purchases do not unlock it again',()=>{
  const {economy,storage}=setup();economy.purchase({eventId:'first',locationId:shop.id,productId:'sapporo'});
  const gs=createGameState(storage),prog=createProgression(gs,{memories}),eco=createEconomy(gs);let found=[];eco.subscribe(event=>found.push(...prog.handle(event).memories));
  assert.ok(gs.state.unlockedMemories.includes('kushi'));assert.ok(eco.purchase({eventId:'second',locationId:shop.id,productId:'sapporo'}).ok);assert.deepEqual(found,[]);
});
test('Kushi has its own rare album slot, protected art and paid navigation hint, without a street marker or night restriction',()=>{
  assert.equal(memory.number,29);assert.equal(rarityOf(memory),'rare');assert.equal(memory.kind,'toronto');assert.equal(memory.scene,'kushi');
  assert.deepEqual(memory.trigger,{type:'purchase',locationId:shop.id,productId:'sapporo'});assert.equal(memory.at,undefined);assert.equal(memory.timeWindow,undefined);
  assert.equal(ALBUM_SLOTS,31);assert.equal(memories.find(m=>m.id===MEMORY_ID).number,31);assert.equal(new Set(memories.map(m=>m.number)).size,memories.length);
  for(const layer of ['scene','illustration',...MOTION_LAYERS.kushi])assert.ok(LOCKED_FILES.includes(`assets/memories/kushi-${layer}.webp`));
  assert.ok(LOCKED_FILES.includes('assets/memories/album/kushi.webp'));const hint=HINTS.find(h=>h.memory==='kushi');assert.equal(hint.go.anchor,shop.anchor);assert.match(hint.text,/Sapporo/);
});
