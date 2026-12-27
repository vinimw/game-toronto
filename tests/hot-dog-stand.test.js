// Spec 0211: the hot dog stand at the High Park gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTS,EFFECTS,PRICES,createEconomy} from '../src/economy.js';
import {createGameState} from '../src/game-state.js';
import {SHOPS,validateShops,resolveShops,shopAction,nearestShop} from '../src/shops.js';
import {hotDogStandAnchors,hotDogStandObstacles} from '../src/hot-dog-stand.js';

const memory=()=>{const s=new Map();return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v)};};

test('a hot dog costs $2 and gives the 10 minute speed boost',()=>{
  assert.equal(PRICES.hotDog,2);assert.equal(PRODUCTS['hot-dog'].price,2);
  const e=EFFECTS[PRODUCTS['hot-dog'].effect];
  assert.equal(e.multiplier,2);assert.equal(e.seconds,600);
  const gs=createGameState(memory()),clock={t:1e6},eco=createEconomy(gs,{now:()=>clock.t});
  const before=eco.balance(),r=eco.purchase({eventId:'a',locationId:'hot-dog-stand',productId:'hot-dog'});
  assert.equal(r.ok,true);assert.equal(eco.balance(),before-2);
  assert.equal(eco.speedFactors().walk,2);
  clock.t+=599_000;assert.equal(eco.speedFactors().walk,2);
  clock.t+=2_000;assert.equal(eco.speedFactors().walk,1);
});

test('the stand is a one-product shop at a real anchor, buyable straight from the action key',()=>{
  assert.deepEqual(validateShops(),[]);
  const placed=resolveShops(hotDogStandAnchors()),stand=placed.find(p=>p.shop.id==='hot-dog-stand');
  assert.ok(stand);assert.equal(shopAction(stand.shop).label,'Buy hot dog ($2)');
  assert.equal(nearestShop(placed,stand.at)?.shop.id,'hot-dog-stand');
  const [o]=hotDogStandObstacles();assert.ok(Math.hypot(o.x-stand.at[0],o.z-stand.at[1])>o.halfZ,'she stands outside the cart');
});
