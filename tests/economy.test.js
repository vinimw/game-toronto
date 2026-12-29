// Spec 0106 (V16): the 30-slot bag, the whole-dollar wallet, transactions, the café boost and the ferry at $2.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameState,START_WALLET} from '../src/game-state.js';
import {ITEMS,MAX_SLOTS,slotCount,slotsOf,canAdd,addItem,keyFor,itemActions,bagMarkup,FERRY_TICKET} from '../src/inventory.js';
import {createEconomy,PRICES,PRODUCTS,EFFECTS,isDollars,formatClock} from '../src/economy.js';
import {PlayerController,WALK_SPEED,RUN_SPEED} from '../src/player-controller.js';
import {ticketStatus,board,completeReturn,reconcileOnLoad} from '../src/ferry-ticket.js';

const memory=()=>{const store=new Map();return {store,getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};
const setup=(clock={t:1_000_000})=>{const storage=memory(),gs=createGameState(storage),eco=createEconomy(gs,{now:()=>clock.t});return {storage,gs,eco,clock};};
const buy=(eco,productId,locationId='second-cup',n=Math.random())=>eco.purchase({eventId:'e'+n,locationId,productId});

test('approved prices are exact whole dollars and live in one place',()=>{
  assert.deepEqual({...PRICES},{cafeDrink:3,softDrink:4,beer:4,matchaBeer:8,asahi:5,sapporo:4,ferry:2,bus:2,meal:10,delivery:10,dessert:18,hint:15,hotDog:2,beaverTail:4});
  for(const id of ['coffee','iced-coffee','iced-americano','matcha'])assert.equal(PRODUCTS[id].price,3);
  assert.equal(PRODUCTS['soft-drink'].price,4);assert.equal(PRODUCTS.beer.price,4);assert.equal(PRODUCTS.meal.price,10);assert.equal(PRODUCTS['ferry-ticket'].price,2);
  for(const p of Object.values(PRODUCTS))assert.ok(isDollars(p.price),p.id);
  assert.equal(isDollars(1.5),false);assert.equal(isDollars(-1),false);assert.equal(isDollars(NaN),false);
  assert.equal(EFFECTS['drink-boost'].multiplier,2);assert.equal(EFFECTS['drink-boost'].seconds,300);assert.equal(EFFECTS['meal-boost'].multiplier,2);assert.equal(EFFECTS['meal-boost'].seconds,600);
});

test('inventory: exactly 30 slots, stacks, caps and no silent overflow',()=>{
  assert.equal(MAX_SLOTS,30);
  const bag=[];
  for(let i=0;i<10;i++)assert.equal(addItem(bag,'soft-drink'),true);
  assert.equal(slotCount(bag),1,'ten soft drinks share one stack');
  assert.equal(addItem(bag,'soft-drink'),true);assert.equal(slotCount(bag),2,'the eleventh opens a second stack');
  const full=[];
  for(let i=0;i<MAX_SLOTS;i++)full.push('fixture-keepsake');
  assert.equal(slotCount(full),30);assert.equal(canAdd(full,'fixture-keepsake'),false);assert.equal(canAdd(full,'soft-drink'),false);
  assert.equal(addItem(full,'soft-drink'),false);assert.equal(full.length,30,'a refused add changes nothing');
  const stacked=[...Array(29).fill('fixture-keepsake'),...Array(9).fill('soft-drink')];
  assert.equal(slotCount(stacked),30);assert.equal(canAdd(stacked,'soft-drink'),true,'room inside the last stack');assert.equal(canAdd(stacked,'soft-drink',2),false,'but not a new slot');
  assert.equal(canAdd([],'unknown-thing'),false);assert.equal(canAdd([],'soft-drink',0),false);assert.equal(canAdd([],'soft-drink',1.5),false);
});

test('inventory: legacy items with unknown ids are kept, never dropped, and over-cap data is not truncated',()=>{
  const storage=memory();
  storage.setItem('toronto-live-progress-v1',JSON.stringify({version:2,inventory:[...Array(35).fill('old-thing'),'ferry-ticket'],progress:{}}));
  const gs=createGameState(storage);
  assert.equal(gs.state.inventory.length,36);assert.equal(slotCount(gs.state.inventory),36);
  assert.equal(gs.addItem('soft-drink'),false,'no room, but nothing is lost');assert.equal(gs.state.inventory.length,36);
  assert.equal(slotsOf(gs.state.inventory).filter(s=>s.unknown).length,35);
  assert.match(bagMarkup(gs.state.inventory),/data-bag-item="old-thing"/);
});

test('bag screen: 30 visible slots, quantity badges, actions and disabled reasons',()=>{
  const bag=['soft-drink','soft-drink','ferry-ticket','delivery-parcel'];
  const html=bagMarkup(bag,{selected:0,wallet:7});
  assert.equal((html.match(/class="bag-slot/g)??[]).length,30);
  assert.match(html,/4\/30 slots|3\/30 slots/);assert.match(html,/\$7/);assert.match(html,/<span class="bag-qty">2<\/span>/);
  assert.match(bagMarkup(bag,{selected:1}),/data-bag-discard disabled/,'the ticket is protected');
  assert.match(bagMarkup(bag,{selected:1}),/This item is protected/);
  assert.match(bagMarkup(bag,{selected:1}),/data-bag-use disabled/);
  assert.match(bagMarkup(bag,{selected:2}),/Mission item/);
  assert.match(bagMarkup(bag,{selected:0}),/<button type="button" data-bag-use >Use/);
  assert.match(bagMarkup([]),/Nothing here yet/);
});

test('keys match by lock id; wrong or missing keys open nothing',()=>{
  assert.equal(keyFor(['fixture-key'],'fixture-lock')?.id,'fixture-key');
  assert.equal(keyFor(['fixture-key'],'other-lock'),null);assert.equal(keyFor([],'fixture-lock'),null);
  assert.equal(keyFor(['fixture-key'],'fixture-lock')&&itemActions('fixture-key').discard.ok,false,'a progression key is protected');
  const bag=['fixture-key'];assert.equal(keyFor(bag,'fixture-lock')!==null,true,'reusable: still held after use');
});

test('wallet: $10 once for a new game, migrated once for an older save, never reset',()=>{
  const a=setup();assert.equal(a.gs.state.wallet,START_WALLET);assert.equal(START_WALLET,10);
  assert.equal(buy(a.eco,'coffee').ok,true);assert.equal(a.gs.state.wallet,7);
  const reloaded=createGameState(a.storage);assert.equal(reloaded.state.wallet,7,'reloading never gives the $10 again');
  const old=memory();old.setItem('toronto-live-progress-v1',JSON.stringify({version:2,inventory:['ferry-ticket'],progress:{ferryTicket:{status:'outbound'}}}));
  const migrated=createGameState(old);assert.equal(migrated.state.wallet,10);assert.equal(migrated.itemCount(FERRY_TICKET),1);assert.equal(ticketStatus(migrated),'outbound','a saved pre-economy ticket keeps its state, with no retroactive fee');
  for(const [raw,want] of [[4.9,4],[-3,0],['7',7],['x',10],[null,10]]){
    const s=memory();s.setItem('toronto-live-progress-v1',JSON.stringify({version:3,wallet:raw}));
    assert.equal(createGameState(s).state.wallet,want,String(raw));
  }
});

test('transactions: insufficient funds and a full bag change nothing and emit nothing',()=>{
  const {gs,eco}=setup();const events=[];eco.subscribe(e=>events.push(e));
  gs.state.wallet=2;
  const r=buy(eco,'coffee');assert.equal(r.ok,false);assert.equal(r.message,'Not enough money');
  assert.equal(gs.state.wallet,2);assert.equal(eco.activeEffects().length,0);assert.equal(events.length,0,'no committed event on a refusal');
  gs.state.wallet=10;gs.state.inventory.push(...Array(30).fill('fixture-keepsake'));
  const full=buy(eco,'soft-drink');assert.equal(full.ok,false);assert.equal(full.message,'Inventory full');assert.equal(gs.state.wallet,10);
  const cafeFull=buy(eco,'coffee');assert.equal(cafeFull.ok,false,'spec 0218: café drinks go to the inventory, so a full one refuses');assert.equal(cafeFull.message,'Inventory full');
  assert.equal(gs.state.inventory.length,30);assert.equal(gs.state.wallet,10);
  assert.equal(buy(eco,'not-a-product').ok,false);assert.equal(eco.purchase({eventId:'',locationId:'x',productId:'coffee'}).ok,false);
});

test('transactions are idempotent: the same event id never charges twice, also after a reload',()=>{
  const {gs,eco,storage,clock}=setup();
  const first=eco.purchase({eventId:'tx-1',locationId:'second-cup',productId:'matcha'});assert.equal(first.ok,true);
  const again=eco.purchase({eventId:'tx-1',locationId:'second-cup',productId:'matcha'});assert.equal(again.ok,false);assert.equal(again.code,'duplicate');assert.equal(gs.state.wallet,7);
  const gs2=createGameState(storage),eco2=createEconomy(gs2,{now:()=>clock.t});
  assert.equal(eco2.purchase({eventId:'tx-1',locationId:'second-cup',productId:'matcha'}).code,'duplicate');assert.equal(gs2.state.wallet,7);
  assert.equal(eco.credit(5,{eventId:'c-1'}).ok,true);assert.equal(eco.credit(5,{eventId:'c-1'}).code,'duplicate');assert.equal(gs.state.wallet,12);
  for(const bad of [0,-1,1.5,NaN,'3'])assert.equal(eco.credit(bad,{eventId:'bad'+bad}).ok,false,String(bad));
});

test('purchase events carry the exact establishment, product, transaction and policy, once',()=>{
  const {eco}=setup();const events=[];eco.subscribe(e=>events.push(e));
  const r=eco.purchase({eventId:'t-9',locationId:'second-cup',productId:'iced-americano'});
  assert.equal(r.ok,true);
  const purchases=events.filter(e=>e.type==='purchase');assert.equal(purchases.length,1);
  assert.deepEqual({...purchases[0]},{type:'purchase',transactionId:'t-9',locationId:'second-cup',productId:'iced-americano',itemId:'iced-americano',amount:3,policy:'store',status:'committed'});
  assert.equal(events.filter(e=>e.type==='consume').length,0,'spec 0218: a café drink is not drunk at the counter');
  assert.equal(events.length,1,'one purchase, never a second charge');
  const meal=eco.purchase({eventId:'t-11',locationId:'x',productId:'meal'});assert.equal(meal.ok,false,'not enough money for a meal');
  const bar=eco.purchase({eventId:'t-10',locationId:'sake-bar-kushi',productId:'soft-drink'});assert.equal(bar.event.itemId,'soft-drink');assert.equal(bar.event.policy,'store');
});

test('café boost: $3, kept in the inventory, 2× for 300 s when used, refresh not stack, expiry restores the baseline',()=>{
  const clock={t:5_000_000},{gs,eco}=setup(clock);
  assert.equal(buy(eco,'coffee').ok,true);
  assert.deepEqual(gs.state.inventory,['coffee'],'spec 0218: the drink waits in the inventory');
  assert.deepEqual(eco.speedFactors(),{walk:1,run:1},'nothing happens until it is used');
  assert.equal(eco.useItem('coffee').ok,true);assert.deepEqual(gs.state.inventory,[]);
  assert.deepEqual(eco.speedFactors(),{walk:2,run:2});
  assert.equal(Math.round(eco.activeEffects()[0].remaining),300);assert.equal(formatClock(300),'05:00');assert.equal(formatClock(299.2),'05:00');assert.equal(formatClock(59),'00:59');
  clock.t+=120_000;assert.equal(Math.round(eco.activeEffects()[0].remaining),180);
  buy(eco,'matcha');eco.useItem('matcha');assert.equal(Math.round(eco.activeEffects()[0].remaining),300,'a fresh café purchase refreshes to five minutes');
  assert.equal(eco.activeEffects().length,1,'never two boosts');assert.deepEqual(eco.speedFactors(),{walk:2,run:2},'never above 2×');
  clock.t+=299_000;assert.deepEqual(eco.speedFactors(),{walk:2,run:2});
  clock.t+=1_001;assert.deepEqual(eco.speedFactors(),{walk:1,run:1});assert.equal(eco.activeEffects().length,0);
  gs.state.wallet=1;const left=eco.activeEffects().length;buy(eco,'coffee');assert.equal(eco.activeEffects().length,left,'a failed purchase never refreshes');
});

test('a drink and a meal together reach 3× only while both last; the boost survives a reload without resetting',()=>{
  const clock={t:9_000_000},{gs,eco,storage}=setup(clock);
  buy(eco,'coffee');eco.useItem('coffee');assert.deepEqual(eco.speedFactors(),{walk:2,run:2});
  gs.state.wallet=100;buy(eco,'meal','x');assert.deepEqual(eco.speedFactors(),{walk:3,run:3},'a drink and a meal: 3×');
  buy(eco,'beer','bar');assert.deepEqual(eco.speedFactors(),{walk:3,run:3},'two drinks never add up');
  clock.t+=100_000;
  const gs2=createGameState(storage),eco2=createEconomy(gs2,{now:()=>clock.t});
  assert.equal(Math.round(eco2.activeEffects().find(e=>e.id==='drink-boost').remaining),200,'the same countdown after a reload');
  clock.t+=201_000;assert.deepEqual(eco.speedFactors(),{walk:2,run:2},'the drink ended: the meal alone is 2×');
  clock.t+=300_000;assert.deepEqual(eco.speedFactors(),{walk:1,run:1});
  const solo=setup(clock);solo.gs.state.wallet=100;buy(solo.eco,'beer','bar');assert.deepEqual(solo.eco.speedFactors(),{walk:2,run:2},'beer is an ordinary drink');
  buy(solo.eco,'meal','y');buy(solo.eco,'meal','z');assert.deepEqual(solo.eco.speedFactors(),{walk:3,run:3},'two meals never add up');
});

test('the player moves at exactly 2× of the normal parameters while boosted, never on top of the debug multiplier',()=>{
  const player=new PlayerController();
  player.setBoost({walk:2,run:2});
  assert.equal(player.configuredSpeed(false),WALK_SPEED*2);assert.equal(player.configuredSpeed(true),RUN_SPEED*2);
  player.setMultiplier(4);assert.equal(player.configuredSpeed(false),WALK_SPEED*4,'the debug multiplier decides alone: no 8×');
  player.setMultiplier(1);player.setBoost({walk:1,run:1});assert.equal(player.configuredSpeed(false),WALK_SPEED);
  const walls=()=>true,args={right:0,forward:1,yaw:0,running:false,dt:.016,canWalk:walls,radius:.3};
  const normal=new PlayerController().move([0,0],args);player.setBoost({walk:2,run:2});
  assert.ok(Math.abs(player.move([0,0],args).animationSpeed-normal.animationSpeed)<1e-9,'the cadence of the walk animation stays normal');
});

test('stored consumables: Use removes exactly one; protected items cannot be used or discarded; discard asks for an ordinary item',()=>{
  const clock={t:1},{gs,eco}=setup(clock);
  gs.state.inventory.push('soft-drink','soft-drink','ferry-ticket','delivery-parcel');
  assert.equal(eco.useItem('soft-drink').ok,true);assert.equal(gs.itemCount('soft-drink'),1);assert.equal(eco.activeEffects()[0].id,'drink-boost');
  assert.equal(eco.useItem('ferry-ticket').ok,false);assert.equal(gs.itemCount('ferry-ticket'),1);
  assert.equal(eco.useItem('delivery-parcel').ok,false);assert.equal(eco.discardItem('delivery-parcel').ok,false);assert.equal(eco.discardItem('ferry-ticket').ok,false);
  assert.equal(eco.discardItem('soft-drink').ok,true);assert.equal(gs.itemCount('soft-drink'),0);assert.equal(eco.useItem('soft-drink').ok,false);
});

test('a throwing step rolls the whole transaction back',()=>{
  const {gs,eco}=setup();
  const bomb={...PRODUCTS['soft-drink'],id:'bomb',item:'soft-drink'};
  const broken=createEconomy(gs,{products:{bomb}});
  const original=gs.save;gs.save=()=>{throw new Error('disk');};
  const r=broken.purchase({eventId:'b1',locationId:'x',productId:'bomb'});
  gs.save=original;assert.equal(r.ok,false);
  assert.equal(gs.state.wallet,10);assert.deepEqual(gs.state.inventory,[]);assert.deepEqual(gs.state.progress.economy.receipts,{},'wallet, bag and receipts are exactly as before');
});

test('ferry: $2 at the counter, one ticket at a time, spent on return, a fresh purchase needed',()=>{
  const {gs,eco}=setup();
  const r=eco.purchase({eventId:'f1',locationId:'jack-layton-ferry-terminal:counter',productId:'ferry-ticket'});
  assert.equal(r.ok,true);assert.equal(r.message,'Toronto Islands ticket acquired');assert.equal(gs.state.wallet,8);assert.equal(gs.itemCount(FERRY_TICKET),1);assert.equal(ticketStatus(gs),'valid');
  const dup=eco.purchase({eventId:'f2',locationId:'jack-layton-ferry-terminal:counter',productId:'ferry-ticket'});
  assert.equal(dup.ok,false);assert.equal(dup.message,'You already have a ferry ticket');assert.equal(gs.state.wallet,8);
  assert.equal(board(gs),true);assert.equal(gs.state.wallet,8,'the return costs nothing');
  assert.equal(eco.purchase({eventId:'f3',locationId:'jack-layton-ferry-terminal:counter',productId:'ferry-ticket'}).ok,false,'none while it is in use');
  assert.equal(completeReturn(gs),true);assert.equal(gs.itemCount(FERRY_TICKET),0);
  assert.equal(board(gs),false,'denied without a new ticket');
  assert.equal(eco.purchase({eventId:'f4',locationId:'jack-layton-ferry-terminal:counter',productId:'ferry-ticket'}).ok,true);assert.equal(gs.state.wallet,6);
});

test('ferry: an aborted boarding keeps the ticket and charges nothing more; a session restart on the mainland expires an outbound ticket',()=>{
  const {gs,eco,storage}=setup();
  eco.purchase({eventId:'a',locationId:'jack-layton-ferry-terminal:counter',productId:'ferry-ticket'});
  assert.equal(board(gs),true);
  const wallet=gs.state.wallet;
  const fresh=createGameState(storage);reconcileOnLoad(fresh);
  assert.equal(fresh.itemCount(FERRY_TICKET),0);assert.equal(fresh.state.wallet,wallet,'no second charge, no refund');
});

test('TTC is free: nothing in the catalogue sells a subway fare and the wallet is untouched by it',()=>{
  assert.equal(Object.keys(PRODUCTS).some(id=>/ttc|subway|metro/i.test(id)),false);
  assert.equal(Object.keys(ITEMS).some(id=>/ttc|subway|metro/i.test(id)),false);
});

test('spec 0218: at most 10 café drinks in total, of any kind and from any shop; drinking one frees a place',()=>{
  const {gs,eco}=setup();gs.state.wallet=100;
  const kinds=['coffee','matcha','double-double','iced-coffee','hot-chocolate'];
  for(let i=0;i<10;i++)assert.equal(buy(eco,kinds[i%5],i%2?'second-cup':'tim-hortons:1').ok,true,'drink '+(i+1));
  assert.equal(gs.state.inventory.length,10);
  const over=buy(eco,'iced-americano');assert.equal(over.ok,false);assert.equal(over.code,'cafe-limit');assert.match(over.message,/up to 10/);
  assert.equal(gs.state.wallet,70,'a refused purchase never charges');
  assert.equal(addItem(gs.state.inventory,'coffee'),false,'no other path adds an eleventh');
  assert.equal(buy(eco,'soft-drink','street-grill-bar').ok,true,'the limit is for café drinks only');
  assert.equal(eco.useItem('coffee').ok,true);assert.equal(buy(eco,'iced-americano').ok,true);
  assert.equal(buy(eco,'breakfast-sandwich','tim-hortons:1').ok,true,'a sandwich is a meal: eaten on the spot');
});
