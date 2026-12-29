// Spec 0106 (V18): shops and restaurants. Data-driven definitions on top of the one economy: a shop is an establishment id, the
// anchor it is used from (an existing interaction anchor of a landmark, never an invented place) and the product ids it lists.
// It carries no price (economy.js owns them), no effect and no memory binding. Second Cup's four drinks are the owner's menu, with the iced coffee
// last (spec 0142: it opens memory 07);
// the bar and restaurant bindings below are PROVISIONAL (spec 0106): they only wire the shared beer, soft drink and meal products
// to places that already exist so the loop can be tried, and the owner replaces them with the real menus and places.
import {PRODUCTS} from './economy.js';
import {STANDS} from './hot-dog-stand.js';
import {standShop} from './beavertails-spot.js'; // Spec 0223

export const SHOPS=Object.freeze([
  {id:'second-cup',name:'Second Cup',kind:'cafe',anchor:'second-cup:entrance',district:'St Clair West',
    products:['coffee','iced-americano','matcha','iced-coffee'],approved:true},
  // Spec 0127: a single product, bought straight from the action key. Its memory comes later: a memory with the trigger
  // {type:'purchase',locationId:'kream',productId:'ddujjonku'} (the event in interaction-descriptors.js) unlocks on this purchase.
  {id:'kream',name:'Kream',kind:'bakery',anchor:'shop:kream',district:'Yonge St, Downtown',products:['ddujjonku'],approved:true},
  // Spec 0211: the six hot dog carts inside High Park (the first by the north gate). One product, bought straight from the action key.
  ...STANDS.map(s=>({id:s.id,name:s.name,kind:'stand',anchor:s.id+':counter',district:'High Park',products:['hot-dog'],approved:true})),
  // Spec 0223: the BeaverTails stand on Centre Island, one product, bought straight from the action key.
  standShop(),
  {id:'sake-bar-kushi',name:'Sake Bar Kushi',kind:'bar',anchor:'sake-bar-kushi:entrance',district:'Midtown',products:['asahi','sapporo'],approved:true},
  {id:'japanese-yakitori-izakaya',name:'Japanese Yakitori Izakaya',kind:'bar',anchor:'japanese-yakitori-izakaya:entrance',district:'Chinatown',products:['beer'],approved:false},
  {id:'street-grill-bar',name:'Street Grill Bar',kind:'restaurant',anchor:'street-grill-bar:entrance',district:'Chinatown',products:['meal','soft-drink','matcha-beer'],approved:true},
]);
export const SHOP_RADIUS=3.2; // existing interaction radius family (arrival points use 3-4 m)

export function validateShops(shops=SHOPS,products=PRODUCTS){
  const problems=[],ids=new Set();
  for(const shop of shops){
    if(!shop.id||ids.has(shop.id))problems.push('duplicate or missing shop id '+shop.id);
    ids.add(shop.id);
    if(!shop.name||!shop.anchor||!shop.products?.length)problems.push(`shop ${shop.id} needs a name, an anchor and products`);
    for(const p of shop.products??[])if(!products[p])problems.push(`shop ${shop.id} lists unknown product ${p}`);
    if('price' in shop||shop.products?.some(p=>typeof p!=='string'))problems.push(`shop ${shop.id} must reference product ids only (prices live in economy.js)`);
  }
  return problems;
}
// Resolves shops to the world: {shop, at:[x,z]} for the ones whose anchor exists.
export function resolveShops(anchors,shops=SHOPS){
  return shops.map(shop=>{const a=anchors.find(x=>x.id===shop.anchor);return a?{shop,at:a.position.slice(),yaw:a.yaw}:null;}).filter(Boolean);
}
export const nearestShop=(placed,[x,z],radius=SHOP_RADIUS)=>placed
  .map(s=>({...s,d:Math.hypot(s.at[0]-x,s.at[1]-z)})).filter(s=>s.d<=radius).sort((a,b)=>a.d-b.d)[0]??null;

// What the action key shows for a shop: a single product buys straight away, several open a compact menu.
export function shopAction(shop,products=PRODUCTS){
  if(shop.products.length===1){const p=products[shop.products[0]];return {mode:'direct',productId:p.id,label:`${p.id==='meal'?'Order':'Buy'} ${p.properName?p.name:p.name.toLowerCase()} ($${p.price})`};}
  return {mode:'menu',label:`${shop.name} · menu`};
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const EFFECT_NOTE=(product,effects)=>{
  if(product.policy==='store')return 'Goes to your inventory'+(product.boostNote?' · '+product.boostNote:'');
  const e=effects[product.effect];
  return e?`Consumed now · ${e.multiplier>=1?'+':''}${Math.round((e.multiplier-1)*100)}% ${e.stat==='run-speed'?'running ':''}speed for ${Math.round(e.seconds/60*10)/10>=1?Math.round(e.seconds/60)+' min':e.seconds+' s'}`:'Consumed now';
};
// The compact menu: wallet, one button per product (name, price, effect), a close button is the modal's own. `message`: the last refusal.
export function shopMenuMarkup(shop,{wallet,message=null,products=PRODUCTS,effects={}}={}){
  const rows=shop.products.map(id=>{
    const p=products[id],note=p.policy==='store'?EFFECT_NOTE(p,effects):p.effect==='drink-boost'?'Consumed now · 2× speed for 5 min':p.effect==='meal-boost'?'Consumed now · 2× speed for 10 min':EFFECT_NOTE(p,effects);
    return `<li><button type="button" class="shop-item" data-buy="${esc(p.id)}"><span class="shop-name">${esc(p.name)}</span><small>${esc(note)}</small><b class="shop-price">$${p.price}</b></button></li>`;
  }).join('');
  return `<p class="eyebrow">${esc(shop.kind.toUpperCase())}</p><h2 id="modal-title" class="memory-title">${esc(shop.name)}</h2>`+
    `<p class="bag-status" role="status"><span>Your wallet</span><span class="wallet-pill">$${wallet}</span></p>`+
    `<ul class="shop-menu" role="list">${rows}</ul><p class="shop-message" role="alert">${message?esc(message):''}</p>`+
    (shop.approved===false?'<p class="map-note">Menu is provisional while the real one is being set up.</p>':'');
}
