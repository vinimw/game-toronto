import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {planBuilding} from '../src/toronto-buildings.js';
import {villageShopAnchors} from '../src/village-shops.js';
import {SHOPS,nearestShop,resolveShops,shopAction} from '../src/shops.js';
import {PRODUCTS} from '../src/economy.js';
import {INTERACTION_DESCRIPTORS} from '../src/interaction-descriptors.js';
import {matches,validateTrigger} from '../src/progression.js';
import {SHOP_LOOKS} from '../src/shop-looks.js';
import {spawnPoint} from '../src/spawn-link.js';
import {torontoArrivals} from '../src/toronto-objectives.js';
import {TEAHOUSE,TEAHOUSE_PARTS,PODIUM_TOP,podiumWalls,buildTeahousePodium} from '../src/teahouse-podium.js';

const json=name=>JSON.parse(readFileSync(new URL(`../public/data/${name}`,import.meta.url),'utf8'));
const landmarks=json('toronto-landmarks.json');
const BLOCK=[156529595,156529565,156529589,156529592,156529587,156529597,156529570,156529582,156529579];
const sectorsNear=(cx,cz)=>[-1,0,1].flatMap(i=>[-1,0,1].map(j=>`toronto-context/toronto_${cx+i}_${cz+j}.json`)).filter(f=>existsSync(new URL(`../public/data/${f}`,import.meta.url)));

test('the west side of Yonge St from Breadalbane to Grosvenor is drawn storefront by storefront', () => {
  for(const id of BLOCK){
    assert.ok(landmarks.landmarks.some(l=>l.id===`shop-${id}`),`${id} imported`);
    assert.ok(SHOP_LOOKS[id]?.facade,`${id} has its own upper storeys`);
    for(const lod of ['near','far'])assert.ok(statSync(new URL(`../public/assets/landmarks/shop-${id}-${lod}.glb`,import.meta.url)).size<900e3,`${id} ${lod} budget`);
  }
  // A building that became a landmark is no longer a generic one in the sectors.
  const kream=villageShopAnchors(landmarks.landmarks).find(a=>a.id==='shop:kream'),cx=Math.floor(kream.position[0]/200),cz=Math.floor(kream.position[1]/200);
  for(const f of sectorsNear(cx,cz))for(const b of json(f).buildings??[])assert.ok(!BLOCK.includes(Number(b.osmId)),`${b.osmId} left ${f}`);
});

test('Kream sells only Ddujjonku, straight from the action key', () => {
  const shop=SHOPS.find(s=>s.id==='kream');
  assert.deepEqual(shop.products,['ddujjonku']);
  assert.equal(PRODUCTS.ddujjonku.name,'Ddujjonku');
  const action=shopAction(shop);
  assert.match(action.label,/Buy Ddujjonku \(\$18\)/);
  const placed=resolveShops(villageShopAnchors(landmarks.landmarks)),spawn=spawnPoint(landmarks,'shop:kream');
  assert.ok(spawn,'the test link resolves');
  assert.equal(nearestShop(placed,spawn.position)?.shop.id,'kream');
});

test('the purchase is ready to unlock a memory, and Kream is a place to discover', () => {
  const trigger={type:'purchase',locationId:'kream',productId:'ddujjonku'};
  assert.equal(validateTrigger(trigger),null);
  const hook=INTERACTION_DESCRIPTORS.find(d=>d.id==='kream-ddujjonku');
  assert.ok(matches(trigger,{...hook.event,status:'committed'}));
  assert.ok(!matches(trigger,{...hook.event,status:'failed'}));
  const arrivals=torontoArrivals({landmarks});
  assert.ok(arrivals.find(a=>a.id==='kream')?.destination,'the discovery has its door');
});

test('the Teahouse stands on its podium: brick toward Maitland St, glass toward Alexander St', () => {
  const kream=villageShopAnchors(landmarks.landmarks).find(a=>a.id==='shop:kream'),cx=Math.floor(kream.position[0]/200),cz=Math.floor(kream.position[1]/200);
  const near=sectorsNear(cx,cz).map(json).find(d=>d.buildings?.some(b=>Number(b.osmId)===TEAHOUSE));
  assert.ok(near,'the Teahouse is in a sector');
  const plan=planBuilding({...near.buildings.find(b=>Number(b.osmId)===TEAHOUSE),kind:'building'},{features:[],city:{buildingParts:near.parts}});
  const walls=podiumWalls(plan).filter(w=>w.main).map(w=>w.style);
  assert.ok(walls.includes('brick')&&walls.includes('glass'));
  assert.ok(Object.values(TEAHOUSE_PARTS).every(h=>h>PODIUM_TOP));
  assert.equal(buildTeahousePodium([]),null);
});
