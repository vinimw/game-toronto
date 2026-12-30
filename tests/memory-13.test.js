import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameState} from '../src/game-state.js';
import {createEconomy,PRICES,PRODUCTS} from '../src/economy.js';
import {createProgression} from '../src/progression.js';
import {memories,rarityOf,ALBUM_SLOTS} from '../src/memories.js';
import {SHOPS,shopAction,resolveShops} from '../src/shops.js';
import {spawnAnchors} from '../src/spawn-link.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {HINTS} from '../src/hints/hint-list.js';
import {readFileSync} from 'node:fs';
const memory=memories.find(m=>m.id==='street-grill'),shop=SHOPS.find(s=>s.id==='street-grill-bar');
function setup(wallet=24){
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},gs=createGameState(storage);gs.state.wallet=wallet;
 const economy=createEconomy(gs),progression=createProgression(gs,{memories}),unlocks=[];economy.subscribe(e=>unlocks.push(...progression.handle(e).memories));
 return {gs,economy,progression,unlocks,storage};
}
test('Street Grill keeps existing menu and entrance, adding Matcha Beer at $8',()=>{
 assert.deepEqual(shop.products,['meal','soft-drink','matcha-beer']);assert.equal(shopAction(shop).mode,'menu');assert.equal(PRODUCTS['matcha-beer'].price,PRICES.matchaBeer);assert.equal(PRICES.matchaBeer,8);assert.equal(PRICES.beer,4);
 const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url)));assert.ok(resolveShops(spawnAnchors(landmarks)).find(p=>p.shop.id===shop.id));
});
test('only Matcha Beer at Street Grill unlocks legendary 13, debiting once per transaction',()=>{
 const {gs,economy,unlocks}=setup();
 for(const productId of ['meal','soft-drink'])assert.ok(economy.purchase({eventId:productId,locationId:shop.id,productId}).ok);
 assert.equal(unlocks.length,0);assert.equal(gs.state.wallet,10);
 const event={eventId:'matcha-beer',locationId:shop.id,productId:'matcha-beer'};assert.ok(economy.purchase(event).ok);assert.equal(gs.state.wallet,2);assert.deepEqual(unlocks.map(m=>m.id),['street-grill']);assert.equal(economy.speedFactors().walk,3);
 assert.equal(economy.purchase(event).ok,false);assert.equal(gs.state.wallet,2);assert.equal(unlocks.length,1);
});
test('insufficient funds, café Matcha, other locations and uncommitted events do not unlock 13',()=>{
 const poor=setup(7);assert.equal(poor.economy.purchase({eventId:'poor',locationId:shop.id,productId:'matcha-beer'}).ok,false);assert.equal(poor.gs.state.wallet,7);assert.equal(poor.unlocks.length,0);
 const other=setup();other.economy.purchase({eventId:'tea',locationId:shop.id,productId:'matcha'});other.economy.purchase({eventId:'elsewhere',locationId:'sake-bar-kushi',productId:'matcha-beer'});assert.equal(other.unlocks.length,0);
 for(const status of [undefined,'pending','failed'])assert.deepEqual(other.progression.handle({type:'purchase',locationId:shop.id,productId:'matcha-beer',status}).memories,[]);
});
test('Street Grill collection persists; buying again does not repeat its discovery',()=>{
 const {economy,storage}=setup();economy.purchase({eventId:'first',locationId:shop.id,productId:'matcha-beer'});
 const gs=createGameState(storage),prog=createProgression(gs,{memories}),eco=createEconomy(gs),found=[];eco.subscribe(e=>found.push(...prog.handle(e).memories));assert.ok(gs.state.unlockedMemories.includes(memory.id));assert.ok(eco.purchase({eventId:'second',locationId:shop.id,productId:'matcha-beer'}).ok);assert.deepEqual(found,[]);
});
test('13 fills its reserved slot with protected art and navigation hint, preserving 29 and excluding the retired demo',()=>{
 assert.equal(memory.number,13);assert.equal(rarityOf(memory),'legendary');assert.deepEqual(memory.trigger,{type:'purchase',locationId:shop.id,productId:'matcha-beer'});assert.equal(memory.at,undefined);assert.equal(memory.timeWindow,undefined);
 assert.equal(memories.find(m=>m.id==='kushi').number,29);assert.equal(memories.some(m=>m.demo===true),false);assert.equal(ALBUM_SLOTS,30);assert.equal(new Set(memories.map(m=>m.number)).size,30);
 for(const layer of ['scene','illustration',...MOTION_LAYERS['street-grill']])assert.ok(LOCKED_FILES.includes(`assets/memories/street-grill-${layer}.webp`));assert.ok(LOCKED_FILES.includes('assets/memories/album/street-grill.webp'));
 const hint=HINTS.find(h=>h.memory===memory.id);assert.equal(hint.go.anchor,shop.anchor);assert.match(hint.text,/Matcha Beer/);
});
