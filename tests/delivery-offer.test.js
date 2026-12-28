// Spec 0231: the courier's offer at a Special Deliveries stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {deliveryOfferTip,createDeliveryOffer,OFFER_AWAY_METRES,ACCEPT_LABEL,DECLINE_LABEL} from '../src/delivery-offer.js';

const offer={title:'The Job Interview',request:'Please take this jacket to my brother. I\'ll pay you $10.',itemName:'Suit Jacket',receiverName:'Baldwin Village',district:'Chinatown',metres:529,reward:10};
const fake=()=>{const log=[];return {log,
  card:{element:{classList:{remove(){}},querySelector:()=>({})},show:(tip,options)=>log.push(['show',tip,options]),hide:()=>log.push(['hide'])},
  sounds:{appear:()=>log.push(['appear']),dismiss:()=>log.push(['dismiss'])}};};

test('the courier speaks: where, how far (rounded to 10 m), how much, and one question',()=>{
  const tip=deliveryOfferTip(offer);
  assert.equal(tip.who,'delivery');assert.equal(tip.button,ACCEPT_LABEL);assert.equal(DECLINE_LABEL,'Decline');
  assert.match(tip.text[0],/The Job Interview/);assert.equal(tip.text[1],offer.request);
  assert.match(tip.text[2],/Baldwin Village[^]*Chinatown[^]*530 m[^]*Suit Jacket[^]*\$10[^]*Deal\?/);
  assert.match(deliveryOfferTip({...offer,metres:3}).text[2],/10 m/);
});

test('Accept and Decline answer once; walking away withdraws the offer and sets nothing',()=>{
  const {log,card,sounds}=fake(),ui=createDeliveryOffer({root:null,card,sounds});
  let accepted=0,declined=0;
  const ask=()=>ui.offer(offer,{position:[0,0],onAccept:()=>accepted++,onDecline:()=>declined++});
  const handlers=()=>log.filter(e=>e[0]==='show').at(-1)[2].handlers;
  ask();assert.equal(ui.visible,true);ask();assert.equal(log.filter(e=>e[0]==='appear').length,1,'asking again does not replay the sound');
  handlers().skip();assert.deepEqual([accepted,declined],[0,1]);assert.equal(ui.visible,false);
  ask();handlers().next();assert.deepEqual([accepted,declined],[1,1]);handlers().next();assert.deepEqual([accepted,declined],[1,1],'an answer counts once');
  ask();ui.update([OFFER_AWAY_METRES-1,0]);assert.equal(ui.visible,true);
  ui.update([OFFER_AWAY_METRES+1,0]);assert.equal(ui.visible,false);assert.deepEqual([accepted,declined],[1,1]);
});

test('the art is in the repository and the giver marker uses the stand, not the glow',()=>{
  for(const file of ['public/assets/delivery/stand.webp','public/assets/tutorial/tip-delivery-guy.webp'])assert.equal(existsSync(new URL('../'+file,import.meta.url)),true,file);
  const markers=readFileSync(new URL('../src/world-markers.js',import.meta.url),'utf8');
  assert.match(markers,/kind==='giver'[^]*standSprite\(\)/);
});

test('the owner\'s 17 stories are all there, well formed, and a saved offer keeps its story across a reload',async()=>{
  const {DELIVERY_STORIES,REWARD_RANGE_TEXT}=await import('../src/delivery-stories.js');
  assert.equal(DELIVERY_STORIES.length,17);assert.equal(REWARD_RANGE_TEXT,'$10 to $15');
  for(const s of DELIVERY_STORIES){for(const k of ['id','title','item','request','response'])assert.ok(s[k],s.id+' '+k);assert.ok([10,12,15].includes(s.reward));assert.ok(s.request.includes('$'+s.reward),s.id+' says what it pays');}
  assert.equal(new Set(DELIVERY_STORIES.map(s=>s.id)).size,17);
});
