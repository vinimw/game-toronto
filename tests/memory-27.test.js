// Spec 0223: memory 27 at the picnic table beside the BeaverTails stand on Centre Island, and the stand itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import {STAND,TABLE,BEAVERTAILS_MEMORY,STAND_ID,standAnchors,standObstacles,standSector} from '../src/beavertails-spot.js';
import {PRODUCTS,PRICES,EFFECTS,createEconomy} from '../src/economy.js';
import {createGameState} from '../src/game-state.js';
import {SHOPS,validateShops,resolveShops,shopAction,nearestShop} from '../src/shops.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf,rarityOf,MEMORY_ID} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {HINTS} from '../src/hints/hint-list.js';
import {hasAura} from '../src/memory-aura.js';

const store=()=>{const s=new Map();return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v)};};

test('the stand is where the owner stood in the game (7320 m E, 3593 m S) and she buys from the sidewalk side of the counter',()=>{
  assert.deepEqual([STAND.x,STAND.z],[7320,3593]);
  const [counter]=standAnchors(),o=standObstacles()[0];
  assert.equal(counter.id,STAND_ID);
  assert.ok(Math.hypot(counter.position[0]-STAND.x,counter.position[1]-STAND.z)>o.halfZ+.5,'outside the kiosk');
  assert.ok(counter.position[1]>STAND.z,'the counter faces south, to the sidewalk');
  assert.equal(standSector(),'toronto:36:17');
  assert.equal(standObstacles().length,2);for(const ob of standObstacles())assert.equal(ob.sector,standSector(ob.x,ob.z));
});

test('a BeaverTail costs $4, gives the 10 minute meal boost and sells straight from the action key',()=>{
  assert.equal(PRICES.beaverTail,4);assert.equal(PRODUCTS.beavertail.price,4);
  const e=EFFECTS[PRODUCTS.beavertail.effect];assert.equal(e.multiplier,2);assert.equal(e.seconds,600);
  const eco=createEconomy(createGameState(store()),{now:()=>1e6}),before=eco.balance();
  assert.equal(eco.purchase({eventId:'a',locationId:STAND_ID,productId:'beavertail'}).ok,true);assert.equal(eco.balance(),before-4);
  assert.deepEqual(validateShops(),[]);
  const placed=resolveShops(standAnchors()),shop=placed.find(p=>p.shop.id===STAND_ID);
  assert.ok(shop&&SHOPS.some(s=>s.id===STAND_ID));assert.equal(shopAction(shop.shop).label,'Buy BeaverTail ($4)');
  assert.equal(nearestShop(placed,shop.at)?.shop.id,STAND_ID);
});

test('memory 27 waits at the table, beside the stand, with the proximity highlight and no interaction of its own',()=>{
  const memory=memories.find(m=>m.id==='beavertails');
  assert.equal(memory.number,27);assert.equal(memory.regionId,'toronto');assert.equal(rarityOf(memory),'normal');assert.equal(kindOf(memory),'toronto');
  assert.equal(memory.scene,'beavertails');assert.equal(memory.motion,'beavertails');assert.ok(hasAura(memory));assert.deepEqual(memory.at,BEAVERTAILS_MEMORY);
  assert.ok(Math.hypot(memory.at[0]-TABLE.x,memory.at[1]-TABLE.z)<3.5,'at the table');
  assert.ok(Math.hypot(memory.at[0]-STAND.x,memory.at[1]-STAND.z)<9,'beside the stand');
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length);
  assert.equal(memories.find(m=>m.id===MEMORY_ID).number,30,'the demo moved clear of 29');
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true),[,near,far]=standAnchors().map(a=>a.position);
  assert.equal(nearbyMemory(points,near)?.memory.id,'beavertails','close enough to open it');
  assert.equal(nearbyMemory(points,far),null);
});

test('the test links start near and far from the spot, and the layers and the paid hint exist',()=>{
  const [,near,far]=standAnchors();
  assert.deepEqual([near.id,far.id],['memory-beavertails','memory-beavertails-far']);
  assert.ok(Math.hypot(near.position[0]-BEAVERTAILS_MEMORY[0],near.position[1]-BEAVERTAILS_MEMORY[1])<4);
  const gap=Math.hypot(far.position[0]-BEAVERTAILS_MEMORY[0],far.position[1]-BEAVERTAILS_MEMORY[1]);assert.ok(gap>16&&gap<44);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.beavertails])assert.ok(LOCKED_FILES.includes(`assets/memories/beavertails-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/beavertails.webp'));
  for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS.beavertails.includes(layer));
  const hint=HINTS.find(h=>h.memory==='beavertails');
  assert.ok(hint&&hint.go.at===BEAVERTAILS_MEMORY&&/^[A-Za-z]/.test(hint.text));
});
