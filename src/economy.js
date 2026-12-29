// Spec 0106 (V16): the economy. One catalogue of prices and products, one transaction service for the wallet, and the
// consumable engine (temporary effects). Whole CAD dollars only. Pure functions over a game state (see game-state.js):
// no DOM, no scene. V17 (progression.js) and V18 (shops.js, delivery-jobs.js) consume the same events and this same API.
import {ITEMS,canAdd,addItem,removeItem,countOf,itemActions,isCafe,cafeCount,CAFE_LIMIT} from './inventory.js';

export const MAX_BALANCE=Number.MAX_SAFE_INTEGER;
export const isDollars=n=>Number.isSafeInteger(n)&&n>=0;

// Approved rules (2026-12-21/22). Prices live only here: no UI or shop definition repeats them.
export const PRICES=Object.freeze({cafeDrink:3,softDrink:4,beer:4,matchaBeer:8,asahi:5,sapporo:4,ferry:2,bus:2,meal:10,delivery:10,dessert:18,hint:15,hotDog:2,beaverTail:4});
export const CAFE_BOOST_SECONDS=300;

// Temporary effects (owner rules, 2026-12-22). Every drink (café drinks, soft drink, beer) gives the same drink boost: 2× for 5 minutes.
// A meal gives the meal boost: 2× for 10 minutes. The same effect again refreshes its countdown (never stacks, never adds duration),
// and a drink with a meal multiplies to 3× only while both are active. `stat`: 'speed' (walk and run) or 'run-speed'.
export const EFFECTS=Object.freeze({
  'drink-boost':{id:'drink-boost',label:'Drink boost',stat:'speed',multiplier:2,seconds:CAFE_BOOST_SECONDS,approved:true},
  'meal-boost':{id:'meal-boost',label:'Meal boost',stat:'speed',multiplier:2,seconds:600,approved:true},
});
// The most she can ever move: a drink and a meal together.
export const MAX_SPEED_FACTOR=3;

// Products. `policy`: 'consume' (the effect applies as part of the payment: no item, no slot),
// 'store' (an item goes to the bag) or 'serve' (paid now, eaten later: the effect comes from `prepare`, spec 0118).
// `done`: the short confirmation. A shop (shops.js) lists product ids; it never carries a price.
// Spec 0218: a café drink is not drunk at the counter: it goes to the inventory (at most CAFE_LIMIT in total) and she drinks it from there.
const cafe=(id,name)=>({id,name,price:PRICES.cafeDrink,policy:'store',item:id,boostNote:'2× speed for 5 min',done:`${name} added to your inventory`});
const delivery=(id,name)=>({id,name,price:PRICES.meal,policy:'serve',effect:'meal-boost',done:`${name} delivered`});
export const PRODUCTS=Object.freeze({
  'coffee':cafe('coffee','Coffee'),
  'iced-coffee':cafe('iced-coffee','Iced Coffee'),
  'iced-americano':cafe('iced-americano','Iced Americano'),
  'matcha':cafe('matcha','Matcha'),
  // Spec 0198: Tim Hortons. Same price and boost as every café drink; the breakfast sandwich costs and feeds like a meal. No memory is tied to any of them.
  'double-double':cafe('double-double','Double-Double'),
  'hot-chocolate':cafe('hot-chocolate','Hot Chocolate'),
  'breakfast-sandwich':{id:'breakfast-sandwich',name:'Breakfast Sandwich',price:PRICES.meal,policy:'consume',effect:'meal-boost',done:'Breakfast Sandwich consumed · 2× Speed Boost'},
  'soft-drink':{id:'soft-drink',name:'Soft drink',price:PRICES.softDrink,policy:'store',item:'soft-drink',done:'Soft drink added to your bag'},
  'asahi':{id:'asahi',name:'Asahi',properName:true,price:PRICES.asahi,policy:'consume',effect:'drink-boost',done:'Asahi consumed · 2× Speed Boost'},
  'sapporo':{id:'sapporo',name:'Sapporo',properName:true,price:PRICES.sapporo,policy:'consume',effect:'drink-boost',done:'Sapporo consumed · 2× Speed Boost'},
  'matcha-beer':{id:'matcha-beer',name:'Matcha Beer',properName:true,price:PRICES.matchaBeer,policy:'consume',effect:'drink-boost',done:'Matcha Beer consumed · 2× Speed Boost'},
  'beer':{id:'beer',name:'Beer',price:PRICES.beer,policy:'consume',effect:'drink-boost',done:'Beer consumed · 2× Speed Boost'},
  'meal':{id:'meal',name:'Meal',price:PRICES.meal,policy:'consume',effect:'meal-boost',done:'Meal consumed · 2× Speed Boost'},
  // Spec 0127: the one thing Kream sells (the chewy Dubai cookie, 두쫀쿠, in the owner's spelling). Food, so it gives the meal boost. Price ESTIMATED.
  'ddujjonku':{id:'ddujjonku',name:'Ddujjonku',properName:true,price:PRICES.dessert,policy:'consume',effect:'meal-boost',done:'Ddujjonku consumed · 2× Speed Boost'},
  // Spec 0211: the hot dog stand at the High Park gate. Food: the meal boost (2× for 10 minutes), eaten on the spot.
  'hot-dog':{id:'hot-dog',name:'Hot dog',price:PRICES.hotDog,policy:'consume',effect:'meal-boost',done:'Hot dog eaten · 2× Speed Boost for 10 min'},
  // Spec 0223: the BeaverTails stand on Centre Island. A pastry: the meal boost (2× for 10 minutes), eaten on the spot.
  'beavertail':{id:'beavertail',name:'BeaverTail',properName:true,price:PRICES.beaverTail,policy:'consume',effect:'meal-boost',done:'BeaverTail eaten · 2× Speed Boost for 10 min'},
  // Spec 0118 (V20): delivered to the apartment; a delivery costs and feeds like any restaurant meal.
  'tteokbokki':delivery('tteokbokki','Tteokbokki'),
  'hot-pot':delivery('hot-pot','Hot pot'),
  'burger':delivery('burger','Burger'),
  'ferry-ticket':{id:'ferry-ticket',name:'Toronto Islands ticket',price:PRICES.ferry,policy:'store',item:'ferry-ticket',done:'Toronto Islands ticket acquired',
    refuse:gs=>gs.itemCount('ferry-ticket')>0?{code:'already-held',message:'You already have a ferry ticket'}:null},
});

export const FAILURE=Object.freeze({
  cafeLimit:{code:'cafe-limit',message:`You can carry up to ${CAFE_LIMIT} drinks. Drink one first`},
  funds:{code:'insufficient-funds',message:'Not enough money'},
  full:{code:'inventory-full',message:'Inventory full'},
  unknown:{code:'unknown-product',message:'This is not for sale'},
  invalid:{code:'invalid',message:'That did not work'},
  duplicate:{code:'duplicate',message:'Already done'},
});
const fail=(f,extra={})=>({ok:false,...f,...extra});
const RECEIPT_LIMIT=200;

export const formatClock=seconds=>{const s=Math.max(0,Math.ceil(seconds));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};

export function createEconomy(gs,{now=()=>Date.now(),products=PRODUCTS,effects=EFFECTS,catalogue=ITEMS}={}){
  const listeners=new Set();
  const state=gs.state;
  const book=()=>{
    const p=state.progress;
    if(!p.economy||typeof p.economy!=='object'||Array.isArray(p.economy))p.economy={};
    p.economy.receipts??={};p.economy.order??=[];p.economy.seq??=0;
    return p.economy;
  };
  const emit=event=>{for(const listener of listeners){try{listener(event);}catch(error){console.error('Economy listener failed:',error);}}};
  const subscribe=listener=>{listeners.add(listener);return ()=>listeners.delete(listener);};
  // Everything a transaction touches is snapshotted first: an unexpected error restores it all (rollback), never half a purchase.
  function atomic(work){
    const before=structuredClone({wallet:state.wallet,inventory:state.inventory,progress:state.progress,achievements:state.achievements});
    try{return work();}
    catch(error){
      state.wallet=before.wallet;state.inventory.splice(0,state.inventory.length,...before.inventory);
      state.progress=before.progress;state.achievements=before.achievements;
      console.error('Transaction rolled back:',error);
      return fail(FAILURE.invalid);
    }
  }
  const balance=()=>state.wallet;
  const nextEventId=prefix=>`${prefix}#${++book().seq}`;

  // Effects are saved as an expiry in epoch milliseconds (progress.effects), so a reload or a scene change never resets a countdown.
  const savedEffects=()=>{
    const p=state.progress;if(!p.effects||typeof p.effects!=='object'||Array.isArray(p.effects))p.effects={};return p.effects;
  };
  // Spec 0118 (revision 5): at home the boosts do nothing, so their countdowns stop there and go on outside. A held entry keeps the moment
  // it stopped (`heldAt`); a save closed at home goes on when it is opened again.
  let held=false;
  function resume(){
    let changed=false;const at=now();
    for(const entry of Object.values(savedEffects()))if(Number.isFinite(entry?.heldAt)){entry.expiresAt+=Math.max(0,at-entry.heldAt);delete entry.heldAt;changed=true;}
    if(changed)gs.save();
  }
  function holdEffects(on){
    on=Boolean(on);if(on===held)return;
    held=on;
    if(!on){resume();return;}
    const at=now(),entries=activeEffects(at).map(e=>savedEffects()[e.id]);
    for(const entry of entries)entry.heldAt=at;
    if(entries.length)gs.save();
  }
  function activeEffects(at=now()){
    const saved=savedEffects(),out=[];let pruned=false;
    for(const [id,entry] of Object.entries(saved)){
      const def=effects[id],left=(Number(entry?.expiresAt)-(Number.isFinite(entry?.heldAt)?entry.heldAt:at))/1000;
      if(!def||!(left>0)){delete saved[id];pruned=true;continue;}
      out.push({...def,remaining:Math.min(left,def.seconds)});
    }
    if(pruned)gs.save();
    return out.sort((a,b)=>b.multiplier-a.multiplier);
  }
  // The speed she walks and runs at, as a factor of her normal parameters (never of the debug multiplier). Combined and capped.
  function speedFactors(at=now()){
    let walk=1,run=1;
    for(const e of activeEffects(at)){if(e.stat==='speed'){walk*=e.multiplier;run*=e.multiplier;}else if(e.stat==='run-speed')run*=e.multiplier;}
    return {walk:Math.min(MAX_SPEED_FACTOR,walk),run:Math.min(MAX_SPEED_FACTOR,run)};
  }
  const applyEffect=(id,at=now())=>{
    const def=effects[id];if(!def)return null;
    savedEffects()[id]={expiresAt:at+def.seconds*1000,startedAt:at,...(held?{heldAt:at}:{})}; // refresh, never stack
    return def;
  };

  function credit(amount,{eventId,reason='credit'}={}){
    if(!isDollars(amount)||amount<1)return fail(FAILURE.invalid);
    if(!eventId)return fail(FAILURE.invalid);
    const eco=book();
    if(eco.receipts[eventId])return fail(FAILURE.duplicate,{receipt:eco.receipts[eventId]});
    if(state.wallet+amount>MAX_BALANCE)return fail(FAILURE.invalid);
    return atomic(()=>{
      state.wallet+=amount;
      const receipt=record(eco,{id:eventId,kind:'credit',reason,amount});
      gs.save();
      emit({type:'credit',transactionId:eventId,amount,reason,status:'committed'});
      return {ok:true,receipt,balance:state.wallet};
    });
  }
  // Spec 0188: money that leaves the wallet for something that is not a product (a hint). Idempotent by `eventId`, never below zero.
  function debit(amount,{eventId,reason='debit'}={}){
    if(!isDollars(amount)||amount<1||!eventId)return fail(FAILURE.invalid);
    const eco=book();
    if(eco.receipts[eventId])return fail(FAILURE.duplicate,{receipt:eco.receipts[eventId]});
    if(state.wallet<amount)return fail(FAILURE.funds);
    return atomic(()=>{
      state.wallet-=amount;
      const receipt=record(eco,{id:eventId,kind:'debit',reason,amount});
      gs.save();
      emit({type:'debit',transactionId:eventId,amount,reason,status:'committed'});
      return {ok:true,receipt,balance:state.wallet};
    });
  }
  function record(eco,receipt){
    const stored={...receipt,at:now()};
    eco.receipts[receipt.id]=stored;eco.order.push(receipt.id);
    while(eco.order.length>RECEIPT_LIMIT)delete eco.receipts[eco.order.shift()];
    return stored;
  }

  // The one purchase path. Validates everything first; nothing changes on a refusal and no committed event is emitted.
  // `eventId` makes it idempotent: the same id never charges twice (reload, replay, stale event).
  function purchase({eventId,locationId,productId}){
    const product=products[productId];
    if(!product||!locationId||!eventId)return fail(FAILURE.unknown);
    if(!isDollars(product.price))return fail(FAILURE.invalid);
    const eco=book();
    if(eco.receipts[eventId])return fail(FAILURE.duplicate,{receipt:eco.receipts[eventId]});
    const refusal=product.refuse?.(gs);
    if(refusal)return fail(refusal);
    if(state.wallet<product.price)return fail(FAILURE.funds);
    if(product.policy==='store'&&isCafe(product.item,catalogue)&&cafeCount(state.inventory,catalogue)>=CAFE_LIMIT)return fail(FAILURE.cafeLimit);
    if(product.policy==='store'&&(!catalogue[product.item]||!canAdd(state.inventory,product.item,1,catalogue)))return fail(FAILURE.full);
    if(product.policy!=='store'&&!effects[product.effect])return fail(FAILURE.invalid);
    return atomic(()=>{
      state.wallet-=product.price;
      let itemId=null;
      if(product.policy==='store'){addItem(state.inventory,product.item,1,catalogue);itemId=product.item;}
      else if(product.policy==='consume')applyEffect(product.effect);
      const receipt=record(eco,{id:eventId,kind:'purchase',locationId,productId,itemId,amount:product.price,policy:product.policy,effect:product.effect??null});
      gs.save();
      // Typed events, exactly once: the purchase carries the exact establishment/location and product (V17 predicates match on both);
      // an immediate consumption is a linked event of the same transaction, not a second charge.
      const event={type:'purchase',transactionId:eventId,locationId,productId,itemId,amount:product.price,policy:product.policy,status:'committed'};
      emit(event);
      if(product.policy==='consume')emit({type:'consume',transactionId:eventId,locationId,productId,effect:product.effect,linkedTo:eventId,status:'committed'});
      return {ok:true,receipt,message:product.done,event,balance:state.wallet};
    });
  }

  // Spec 0118 (V20): something eaten or drunk at home. Only its effect applies: it was free, or `purchase` was paid when it arrived.
  function prepare({eventId,locationId,productId,effect}){
    if(!eventId||!locationId||!productId||!effects[effect])return fail(FAILURE.invalid);
    applyEffect(effect);gs.save();
    emit({type:'consume',transactionId:eventId,locationId,productId,effect,status:'committed'});
    return {ok:true,balance:state.wallet};
  }

  // Stored consumables: Use takes exactly one piece. Protected and non-usable items refuse with a reason.
  function useItem(itemId){
    const item=catalogue[itemId],actions=itemActions(itemId,{catalogue});
    if(!item||!actions.use.ok||countOf(state.inventory,itemId)<1)return fail(FAILURE.invalid,{message:actions.use.reason??FAILURE.invalid.message});
    const eventId=nextEventId('use:'+itemId);
    return atomic(()=>{
      removeItem(state.inventory,itemId,1);
      applyEffect(item.use.effect);
      gs.save();
      emit({type:'consume',transactionId:eventId,itemId,effect:item.use.effect,status:'committed'});
      return {ok:true,message:item.use.done??`${item.name} used`,itemId,balance:state.wallet};
    });
  }
  // A confirmed discard of ordinary items only (the UI asks first). Protected and mission items refuse.
  function discardItem(itemId,count=1){
    const actions=itemActions(itemId,{catalogue});
    if(!actions.discard.ok||countOf(state.inventory,itemId)<count)return fail(FAILURE.invalid,{message:actions.discard.reason??FAILURE.invalid.message});
    removeItem(state.inventory,itemId,count);gs.save();
    return {ok:true,message:`${catalogue[itemId].name} thrown away`};
  }
  // Hooks for a future version (hidden money pickups): a credit with a stable event id. Nothing in V16 to V18 places one.
  const grantMoney=(amount,eventId)=>credit(amount,{eventId,reason:'pickup'});

  resume();
  return {balance,purchase,prepare,holdEffects,credit,debit,useItem,discardItem,grantMoney,subscribe,nextEventId,activeEffects,speedFactors,applyEffect,products,effects};
}
