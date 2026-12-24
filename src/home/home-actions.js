// Spec 0118 (V20): what can be done at home. Data first: a dish or a delivery option is one line here. Cooking and coffee are free;
// a delivery is a purchase of the one economy (its price lives in economy.js). Nothing here touches the DOM or the scene.
//
// Making is not eating (revision 4): a dish waits on the table, a coffee beside its machine and a delivery at the front door until she
// takes it, and only then the boost starts. What is waiting is saved in progress.home, so a reload loses nothing.
import {PRODUCTS,formatClock} from '../economy.js';

export const HOME_LOCATION='parkwood-6:home';
export const COFFEE={id:'home-coffee',name:'Coffee',effect:'drink-boost',seconds:4,busy:'Brewing coffee…',done:'Your coffee is ready. Drink it to get the boost.',objectId:'home:coffee-machine'};
export const DISHES=[
  {id:'shrimp-pasta',name:'Shrimp pasta',note:'Pasta with garlic shrimp'},
  {id:'pork-rice',name:'Pork and rice',note:'Pan-seared pork over white rice'},
  {id:'chicken-rice',name:'Chicken and rice',note:'Golden chicken over white rice'},
].map(d=>({...d,effect:'meal-boost',seconds:5,busy:`Cooking ${d.name.toLowerCase()}…`,done:`${d.name} is on the table. Go there and eat it to get the boost.`,objectId:'home:stove'}));
export const DELIVERY=[
  {id:'tteokbokki',note:'Spicy rice cakes'},
  {id:'hot-pot',note:'Simmering broth, meat and vegetables'},
  {id:'burger',note:'With fries on the side'},
].map(d=>({...d,name:PRODUCTS[d.id].name,seconds:6,busy:'Order placed · your courier is on the way…',objectId:'home:uber-eats',productId:d.id}));
export const PICK_UP='home:front-door-order'; // the object of taking a delivery at the door (spec 0128)
export const HOME_MENUS={
  stove:{eyebrow:'KITCHEN',title:'What are we cooking?',options:DISHES,foot:'Cooking at home is free. The boost starts when you eat.'},
  table:{eyebrow:'DELIVERY',title:'Uber Eats',options:DELIVERY,foot:'You pay when the order arrives at your door. The boost starts when you eat.'},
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

const MEALS=new Map([...DISHES,...DELIVERY].map(o=>[o.id,o])),COURIER=new Set(DELIVERY.map(o=>o.id));
const HUNGRY='Eat what is on the table first.',AT_DOOR='Your order is waiting at the front door.';

// One thing at a time: `start` begins it, `tick` finishes it (a delivery is paid then), `use` takes what is waiting. Leaving halfway costs nothing.
// Spec 0129: `farewellOpen()` says whether the phone offers the farewell ride.
export function createHomeActions(economy,gs,{farewellOpen=()=>false}={}){
  let task=null,revision=0;
  const waiting=()=>{
    const p=gs.state.progress;if(!p.home||typeof p.home!=='object'||Array.isArray(p.home))p.home={};
    const h=p.home;
    if(!MEALS.has(h.table))h.table=null;
    if(!COURIER.has(h.door))h.door=null;
    h.coffee=h.coffee===true;
    return h;
  };
  const save=()=>{revision++;gs.save();};
  const refusal=option=>{
    const h=waiting();
    if(task)return 'One thing at a time.';
    if(option.id===COFFEE.id)return h.coffee?'Drink your coffee first.':null;
    return h.door?AT_DOOR:h.table?HUNGRY:null; // one meal at a time: there is one place at the table
  };
  const consume=(option,message)=>{
    save();
    const result=economy.prepare({eventId:economy.nextEventId(HOME_LOCATION+':'+option.id),locationId:HOME_LOCATION,productId:option.id,effect:PRODUCTS[option.productId]?.effect??option.effect});
    return {...result,consumed:true,message};
  };
  return {
    get task(){return task;},
    get revision(){return revision;}, // changes whenever something in the rooms should look different
    get waiting(){return {...waiting()};},
    // What the action key does at a spot: {label, use} takes something, {label} makes or opens it, null offers nothing.
    at(id){
      const h=waiting();
      if(id==='door'){
        if(task?.option.productId)return {label:'Your order is on the way…',use:true};
        return h.door?{label:`Pick up your order: ${MEALS.get(h.door).name}`,use:true}:{label:'Leave the apartment'};
      }
      if(task)return null;
      if(id==='phone')return farewellOpen()?{label:'Call an Uber to the airport'}:null;
      if(id==='coffee')return h.coffee?{label:'Drink the coffee',use:true}:{label:'Make coffee'};
      if(id==='table')return h.table?{label:`Eat: ${MEALS.get(h.table).name}`,use:true}:h.door?null:{label:'Order Uber Eats'};
      return id==='stove'?{label:'Cook something'}:null;
    },
    use(id){
      const h=waiting();
      if(id==='door'){
        if(!h.door)return {ok:false,message:'Your courier is almost here. Wait for your order.'};
        const meal=MEALS.get(h.door);h.table=h.door;h.door=null;save();
        return {ok:true,objectId:PICK_UP,message:`${meal.name} is on the table. Go there and eat it to get the boost.`};
      }
      if(id==='coffee'&&h.coffee){h.coffee=false;return consume(COFFEE,'Coffee finished · 2× Speed Boost for when you go out');}
      if(id==='table'&&h.table){const meal=MEALS.get(h.table);h.table=null;return consume(meal,`${meal.name} eaten · 2× Speed Boost for when you go out`);}
      return {ok:false,message:'There is nothing here.'};
    },
    refusal,
    start(option){
      const no=refusal(option)??(option.productId&&economy.balance()<PRODUCTS[option.productId].price?'Not enough money':null);
      if(no)return {ok:false,message:no};
      task={option,left:option.seconds};revision++;
      return {ok:true,message:option.busy};
    },
    tick(dt){
      if(!task||!((task.left-=dt)<=0))return null;
      const {option}=task;task=null;revision++;
      if(option.productId){
        const result=economy.purchase({eventId:economy.nextEventId(HOME_LOCATION+':'+option.id),locationId:HOME_LOCATION,productId:option.productId});
        if(!result.ok)return {option,result};
        waiting().door=option.id;save();
        return {option,result:{...result,message:`Ding-dong! Your ${option.name} is at the front door ($${PRODUCTS[option.productId].price} paid). Go pick it up.`}};
      }
      const h=waiting();if(option.id===COFFEE.id)h.coffee=true;else h.table=option.id;save();
      return {option,result:{ok:true,message:option.done}};
    },
    cancel(){const had=Boolean(task);task=null;if(had)revision++;return had;},
  };
}
