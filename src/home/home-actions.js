// Spec 0118 (V20): what can be done at home. Data first: a dish or a delivery option is one line here. Cooking and coffee are free;
// a delivery is a purchase of the one economy (its price lives in economy.js). Nothing here touches the DOM or the scene.
import {PRODUCTS,formatClock} from '../economy.js';

export const HOME_LOCATION='parkwood-6:home';
export const COFFEE={id:'home-coffee',name:'Coffee',effect:'drink-boost',seconds:4,busy:'Brewing coffee…',done:'Fresh coffee, made at home · 2× Speed Boost',objectId:'home:coffee-machine',prop:'coffee'};
export const DISHES=[
  {id:'shrimp-pasta',name:'Shrimp pasta',note:'Pasta with garlic shrimp'},
  {id:'pork-rice',name:'Pork and rice',note:'Pan-seared pork over white rice'},
  {id:'chicken-rice',name:'Chicken and rice',note:'Golden chicken over white rice'},
].map(d=>({...d,effect:'meal-boost',seconds:5,busy:`Cooking ${d.name.toLowerCase()}…`,done:`${d.name} is served · 2× Speed Boost`,objectId:'home:stove',prop:d.id}));
export const DELIVERY=[
  {id:'tteokbokki',note:'Spicy rice cakes'},
  {id:'hot-pot',note:'Simmering broth, meat and vegetables'},
  {id:'burger',note:'With fries on the side'},
].map(d=>({...d,name:PRODUCTS[d.id].name,seconds:6,busy:'Order placed · your courier is on the way…',objectId:'home:uber-eats',prop:d.id,productId:d.id}));
export const HOME_MENUS={
  stove:{eyebrow:'KITCHEN',title:'What are we cooking?',options:DISHES,foot:'Cooking at home is free.'},
  table:{eyebrow:'DELIVERY',title:'Uber Eats',options:DELIVERY,foot:'You pay when the order arrives.'},
};

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function homeMenuMarkup(menu,{wallet,message=null,effects={}}={}){
  const rows=menu.options.map(o=>{
    const product=o.productId?PRODUCTS[o.productId]:null,effect=effects[product?.effect??o.effect];
    const boost=effect?` · ${effect.multiplier}× speed for ${formatClock(effect.seconds)}`:'';
    return `<li><button type="button" class="shop-item" data-home-option="${esc(o.id)}"><span class="shop-name">${esc(o.name)}</span><small>${esc(o.note+boost)}</small><b class="shop-price">${product?'$'+product.price:'Free'}</b></button></li>`;
  }).join('');
  return `<p class="eyebrow">${esc(menu.eyebrow)}</p><h2 id="modal-title" class="memory-title">${esc(menu.title)}</h2>`+
    `<p class="bag-status" role="status"><span>Your wallet</span><span class="wallet-pill">$${wallet}</span></p>`+
    `<ul class="shop-menu" role="list">${rows}</ul><p class="shop-message" role="alert">${message?esc(message):''}</p><p class="map-note">${esc(menu.foot)}</p>`;
}

// One thing at a time: `start` begins it, `tick` finishes it. The effect and the payment happen at the end, so leaving halfway costs nothing.
export function createHomeActions(economy){
  let task=null;
  return {
    get task(){return task;},
    start(option){
      if(task)return {ok:false,message:'One thing at a time.'};
      if(option.productId&&economy.balance()<PRODUCTS[option.productId].price)return {ok:false,message:'Not enough money'};
      task={option,left:option.seconds};
      return {ok:true,message:option.busy};
    },
    tick(dt){
      if(!task||!((task.left-=dt)<=0))return null;
      const {option}=task;task=null;
      const eventId=economy.nextEventId(HOME_LOCATION+':'+option.id);
      const result=option.productId?economy.purchase({eventId,locationId:HOME_LOCATION,productId:option.productId})
        :economy.prepare({eventId,locationId:HOME_LOCATION,productId:option.id,effect:option.effect});
      return {option,result:result.ok?{...result,message:option.done??result.message}:result};
    },
    cancel(){const had=Boolean(task);task=null;return had;},
  };
}
