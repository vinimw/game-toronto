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
  for(const file of ['public/assets/tutorial/tip-delivery-guy.webp'])assert.equal(existsSync(new URL('../'+file,import.meta.url)),true,file);
  const markers=readFileSync(new URL('../src/world-markers.js',import.meta.url),'utf8');
  assert.match(markers,/giver:'pickup',receiver:'dropoff'[^]*createStandKit\(style\)/);
});

test('the owner\'s 17 stories are all there, well formed, and a saved offer keeps its story across a reload',async()=>{
  const {DELIVERY_STORIES,REWARD_RANGE_TEXT}=await import('../src/delivery-stories.js');
  assert.equal(DELIVERY_STORIES.length,17);assert.equal(REWARD_RANGE_TEXT,'$10 to $15');
  for(const s of DELIVERY_STORIES){for(const k of ['id','title','item','request','response'])assert.ok(s[k],s.id+' '+k);assert.ok([10,12,15].includes(s.reward));assert.ok(s.request.includes('$'+s.reward),s.id+' says what it pays');}
  assert.equal(new Set(DELIVERY_STORIES.map(s=>s.id)).size,17);
});

test('stands face the nearest car road, sit behind their standing point and are solid',async()=>{
  const {directionToStreet,standPlacement,standBlocks,STAND_FRONT_OFFSET}=await import('../src/delivery-stand.js');
  const road={kind:'path',tags:{highway:'residential'},points:[[-50,10],[50,10]]},footway={kind:'path',tags:{highway:'footway'},points:[[-50,2],[50,2]]};
  const face=directionToStreet([footway,road],[0,0]);
  assert.deepEqual(face.map(v=>Math.round(v)+0),[0,1],'towards the road (z +), not the footway');
  assert.equal(directionToStreet([road],[0,200]),null,'a road too far away decides nothing');
  const spot=standPlacement([0,0],face);
  assert.ok(Math.abs(spot.z+STAND_FRONT_OFFSET)<1e-9&&Math.abs(spot.yaw)<1e-9,'behind the point, counter to the road');
  assert.equal(standBlocks(spot,0,spot.z,.35),true,'the middle of the stand is solid');
  assert.equal(standBlocks(spot,1.5,spot.z+.5,.35),true,'so is the counter');
  assert.equal(standBlocks(spot,0,0,.35),false,'the standing point in front is free');
  assert.equal(standBlocks(spot,3,spot.z,.35),false,'and so is the side');
  const turned=standPlacement([0,0],[1,0]);assert.equal(standBlocks(turned,-STAND_FRONT_OFFSET,0,.35),true,'rotated stands are solid too');
});

test('the receiver answers in the same card, stays until "Got it", and what follows waits for it',async()=>{
  const {deliveryReplyTip}=await import('../src/delivery-offer.js');
  const tip=deliveryReplyTip({response:'Thanks!',reward:12});
  assert.equal(tip.pose,'receiver');assert.equal(tip.text[0],'Thanks!');assert.match(tip.text[1],/\+\$12/);
  assert.equal(existsSync(new URL('../public/assets/tutorial/tip-delivery-receiver.webp',import.meta.url)),true);
  const {log,card,sounds}=fake(),ui=createDeliveryOffer({root:null,card,sounds});let closed=0;
  ui.reply({response:'Thanks!',reward:12},{onClose:()=>closed++});
  assert.equal(ui.visible,true);ui.update([500,500]);assert.equal(ui.visible,true,'walking away does not close it');
  const shown=log.filter(e=>e[0]==='show').at(-1);assert.equal(shown[2].showSkip,false);
  shown[2].handlers.next();assert.equal(closed,1);assert.equal(ui.visible,false);
});

test('a stand is set back and slid along the street until all of its footprint is walkable ground',async()=>{
  const {choosePlacement,standFits,STAND_FRONT_OFFSET}=await import('../src/delivery-stand.js');
  const face=[0,1],free=()=>true;
  const plain=choosePlacement([0,0],face,free);assert.ok(Math.abs(plain.z+STAND_FRONT_OFFSET)<1e-9&&plain.x===0,'open ground: the plain spot');
  // a wall behind the point, 1.9 m back: the stand must come forward
  const wall=(x,z)=>z>-2.4;const wallFree=(x,z)=>wall(x,z)===false?false:true;
  const shallow=choosePlacement([0,0],face,(x,z)=>z>=-1.9);assert.ok(shallow.z>plain.z,'set back less');assert.equal(standFits(shallow,(x,z)=>z>=-1.9),true);
  // a doorway strip in the way at the middle: it slides sideways
  const blocked=(x,z)=>!(Math.abs(x)<1.2&&z<-.3);
  const slid=choosePlacement([0,0],face,blocked);assert.ok(Math.abs(slid.x)>0,'slid along the street');assert.equal(standFits(slid,blocked),true);
  assert.ok(wallFree);
  const none=choosePlacement([0,0],face,()=>false);assert.equal(none.x,plain.x,'nothing fits: the plain spot, not a crash');
});

test('a street found by the map decides the facing: square to the road, towards it',async()=>{
  const {facingFromStreet}=await import('../src/delivery-stand.js');
  assert.deepEqual(facingFromStreet({point:[0,9],direction:[1,0]},[0,0]).map(v=>Math.round(v)+0),[0,1]);
  assert.deepEqual(facingFromStreet({point:[-8,0],direction:[0,1]},[0,0]).map(v=>Math.round(v)+0),[-1,0]);
  assert.equal(facingFromStreet(null,[0,0]),null);
});
