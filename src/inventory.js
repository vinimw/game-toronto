// Spec 0074 (V8) and spec 0106 (V16): the bag. A 30-slot grid over a plain list of item ids.
// The save keeps one id per piece in `gameState.state.inventory` (already part of the save file, so
// older saves load unchanged); a slot is a stack of the same id up to its `stack` cap. Pure functions: no DOM, no storage.
export const MAX_SLOTS=30;
// Catalogue (spec 0106). Caps are implementation defaults, not owner decisions.
//   stack: pieces per slot · max: pieces she may hold in total (optional) · category: ticket | consumable | key | keepsake | delivery
//   protected: never used, discarded or sold by the ordinary actions · discard: may be thrown away after a confirmation
//   use: {effect} makes the piece usable (stored consumables) · keyFor: lock ids a key opens (reusable unless `singleUse`)
//   fixture: developer-only synthetic item, never granted by production content
// Spec 0218: café drinks. Bought in a shop they wait in the inventory (never drunk at the counter); she carries at most `CAFE_LIMIT` of them in
// total, whatever the shop or the drink. `group` ties the items to that shared limit.
export const CAFE_LIMIT=10;
const cafeDrink=(id,name,icon)=>({id,name,icon,stack:CAFE_LIMIT,category:'consumable',group:'cafe',discard:true,
  use:{effect:'drink-boost',done:`${name} enjoyed · 2× Speed Boost`},description:`${name} from the café. Use it for 2× speed for 5 minutes.`});
export const ITEMS=Object.freeze({
  'coffee':cafeDrink('coffee','Coffee','☕'),
  'iced-coffee':cafeDrink('iced-coffee','Iced Coffee','🧊'),
  'iced-americano':cafeDrink('iced-americano','Iced Americano','🥤'),
  'matcha':cafeDrink('matcha','Matcha','🍵'),
  'double-double':cafeDrink('double-double','Double-Double','☕'),
  'hot-chocolate':cafeDrink('hot-chocolate','Hot Chocolate','🍫'),
  'ferry-ticket':{id:'ferry-ticket',name:'Island ferry ticket',icon:'🎫',max:1,stack:1,category:'ticket',protected:true,
    description:'One round trip to the Toronto Islands. It stays with you while you are away: you spend it when you are back on the mainland.'},
  'soft-drink':{id:'soft-drink',name:'Soft drink',icon:'🥤',stack:10,category:'consumable',discard:true,use:{effect:'drink-boost'},
    description:'A can of soft drink. Use it for 2× speed for 5 minutes.'},
  'delivery-parcel':{id:'delivery-parcel',name:'Parcel',icon:'📦',max:1,stack:1,category:'delivery',protected:true,mission:true,
    description:'A small package for a delivery job. It cannot be used, thrown away or swapped: hand it over, or cancel the job in Objectives.'},
  'fixture-snack':{id:'fixture-snack',name:'Demo snack',icon:'🍪',stack:3,category:'consumable',discard:true,fixture:true,use:{effect:'drink-boost'},
    description:'Developer fixture: a stackable consumable (3 per slot).'},
  'fixture-keepsake':{id:'fixture-keepsake',name:'Demo keepsake',icon:'🔖',stack:1,category:'keepsake',discard:true,fixture:true,
    description:'Developer fixture: a keepsake that can be thrown away.'},
  'fixture-key':{id:'fixture-key',name:'Demo key',icon:'🗝️',stack:1,category:'key',protected:true,fixture:true,keyFor:['fixture-lock'],
    description:'Developer fixture: opens the synthetic lock "fixture-lock". Keys are reusable.'},
});
export const FERRY_TICKET='ferry-ticket';
export const PARCEL='delivery-parcel';

export const countOf=(list,id)=>list.filter(v=>v===id).length;
export const isCafe=(id,catalogue=ITEMS)=>catalogue[id]?.group==='cafe';
// Café drinks held, all kinds together.
export const cafeCount=(list,catalogue=ITEMS)=>list.filter(id=>isCafe(id,catalogue)).length;
const capOf=(id,catalogue)=>Math.max(1,catalogue[id]?.stack??1);
// Slots in use: a known id fills ceil(count/stack) slots; an id the catalogue does not know (older save) takes one slot per piece
// and is never dropped.
export function slotsOf(list,catalogue=ITEMS){
  const seen=new Map(),order=[];
  for(const id of list){if(!seen.has(id)){seen.set(id,0);order.push(id);}seen.set(id,seen.get(id)+1);}
  const slots=[];
  for(const id of order){
    const count=seen.get(id),cap=catalogue[id]?capOf(id,catalogue):1;
    for(let left=count;left>0;left-=cap)slots.push({id,count:Math.min(cap,left),unknown:!catalogue[id]});
  }
  return slots;
}
export const slotCount=(list,catalogue=ITEMS)=>slotsOf(list,catalogue).length;
export const freeSlots=(list,catalogue=ITEMS)=>Math.max(0,MAX_SLOTS-slotCount(list,catalogue));
// Whether `n` more pieces fit: the id is known, its total cap and the 30 slots allow it. Never changes anything.
export function canAdd(list,id,n=1,catalogue=ITEMS){
  const item=catalogue[id];
  if(!item||!Number.isSafeInteger(n)||n<1)return false;
  const have=countOf(list,id);
  if(item.group==='cafe'&&cafeCount(list,catalogue)+n>CAFE_LIMIT)return false;
  if(item.max!==undefined&&have+n>item.max)return false;
  const cap=capOf(id,catalogue),extra=Math.ceil((have+n)/cap)-Math.ceil(have/cap);
  return slotCount(list,catalogue)+extra<=MAX_SLOTS;
}
export function addItem(list,id,n=1,catalogue=ITEMS){
  if(!canAdd(list,id,n,catalogue))return false;
  for(let i=0;i<n;i++)list.push(id);
  return true;
}
export function removeItem(list,id,n=1){
  if(!Number.isSafeInteger(n)||n<1||countOf(list,id)<n)return false;
  for(let i=0;i<n;i++)list.splice(list.indexOf(id),1);
  return true;
}
// Rows for the old list screen: known items only, in catalogue order.
export const bagRows=list=>Object.values(ITEMS).map(item=>({item,count:countOf(list,item.id)})).filter(r=>r.count>0);

// Keys are matched by lock id; a wrong or missing key never opens anything.
export const keyFor=(list,lockId,catalogue=ITEMS)=>list.map(id=>catalogue[id]).find(item=>item?.keyFor?.includes(lockId))??null;
// What the ordinary actions may do with an id, and why not (shown on the disabled button).
export function itemActions(id,{catalogue=ITEMS,effectsAvailable=true}={}){
  const item=catalogue[id];
  if(!item)return {use:{ok:false,reason:'Unknown item'},discard:{ok:false,reason:'Items from older saves are kept as they are'}};
  const use=item.use?(effectsAvailable?{ok:true}:{ok:false,reason:'Not now'}):{ok:false,reason:item.protected?'This item is protected':'This item cannot be used'};
  const discard=item.protected||item.mission?{ok:false,reason:item.mission?'Mission item: cancel the job in Objectives':'This item is protected'}:item.discard?{ok:true}:{ok:false,reason:'This item cannot be thrown away'};
  return {use,discard};
}

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// The bag screen: wallet and slot count on top, a grid of 30 slots (empty ones stay visible), the selected item's details and actions below.
export function bagMarkup(list,{selected=null,wallet=null,catalogue=ITEMS}={}){
  const slots=slotsOf(list,catalogue),total=Math.max(MAX_SLOTS,slots.length);
  const cells=Array.from({length:total},(_,i)=>{
    const slot=slots[i];
    if(!slot)return `<li><div class="bag-slot empty" role="presentation" aria-label="Empty slot ${i+1}"></div></li>`;
    const item=catalogue[slot.id];
    return `<li><button type="button" class="bag-slot${selected===i?' selected':''}" data-bag-slot="${i}" data-bag-item="${esc(slot.id)}" aria-pressed="${selected===i}" aria-label="${esc(item?.name??slot.id)}${slot.count>1?' × '+slot.count:''}">`+
      `<span class="bag-icon" aria-hidden="true">${item?.icon??'❔'}</span>${slot.count>1?`<span class="bag-qty">${slot.count}</span>`:''}</button></li>`;
  }).join('');
  const chosen=selected!==null?slots[selected]:null,item=chosen?catalogue[chosen.id]:null;
  let detail=`<p class="memory-copy bag-hint">${slots.length?'Select an item to see what it does.':'Nothing here yet. Things you buy or collect on your walks show up here. The ferry ticket counter is by the Jack Layton Ferry Terminal.'}</p>`;
  if(chosen){
    const acts=itemActions(chosen.id,{catalogue});
    const count=countOf(list,chosen.id);
    detail=`<div class="bag-detail"><b>${esc(item?.name??chosen.id)}${count>1?` × ${count}`:''}</b><small>${esc(item?.category??'unknown')}</small>`+
      `<p>${esc(item?.description??'An item from an older save. It stays in your bag.')}</p>`+
      `<div class="bag-actions"><button type="button" data-bag-use ${acts.use.ok?'':'disabled'}>Use</button>`+
      `<button type="button" data-bag-discard ${acts.discard.ok?'':'disabled'}>Throw away</button></div>`+
      `<small class="bag-reason">${esc(!acts.use.ok&&item?.use?acts.use.reason:!acts.discard.ok?acts.discard.reason:'')}</small></div>`;
  }
  return `<p class="eyebrow">INVENTORY</p><h2 id="modal-title" class="memory-title">Inventory</h2>`+
    `<p class="bag-status" role="status"><span>${slots.length}/${MAX_SLOTS} slots</span>${wallet===null?'':`<span class="wallet-pill">$${wallet}</span>`}</p>`+
    `<ul class="bag-grid" role="list">${cells}</ul>${detail}`;
}
