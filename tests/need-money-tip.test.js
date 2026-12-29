// Spec 0183: the "you need money" tip at the Kream counter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {needMoneyTip,createNeedMoneyTip,MONEY_TIP_AWAY_METRES,DECLINE_LABEL} from '../src/tutorial/need-money-tip.js';
import {createMainObjective} from '../src/tutorial/main-objective.js';
import {createKreamMission,isKreamObjectiveId,kreamReturnPlace,pickupPlace,KREAM_OBJECTIVE_PREFIX} from '../src/tutorial/kream-mission.js';
import {createGameState} from '../src/game-state.js';
import {createEconomy,PRICES,PRODUCTS,FAILURE} from '../src/economy.js';
import {createProgression} from '../src/progression.js';
import {memories} from '../src/memories.js';

const fake=()=>{const log=[];return {log,
  card:{element:{classList:{remove(){}},querySelector:()=>({})},show:(tip,options)=>log.push(['show',tip,options]),hide:()=>log.push(['hide'])},
  sounds:{appear:()=>log.push(['appear']),dismiss:()=>log.push(['dismiss'])}};};
const memory=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};

test('the words: how much is missing, that a delivery pays $10, where it starts, and the offer',()=>{
  const tip=needMoneyTip({shopName:'Kream',missing:18,giverName:'Osgoode Station'});
  assert.match(tip.text[0],/\$18 more\*\* for Kream/);
  assert.match(tip.text[1],/\$10 to \$15\*\*/);assert.match(tip.text[1],/Osgoode Station/);assert.match(tip.text[1],/show you the way\?/);
  assert.match(needMoneyTip({shopName:'Kream',missing:8,giverName:'X'}).text[0],/\$8 more/);
  assert.equal(needMoneyTip({shopName:'Kream',missing:.4,giverName:'X'}).text[0].includes('$1 more'),true,'never $0 more');
  assert.equal(tip.button,'Show me the way');assert.equal(DECLINE_LABEL,'Not now');assert.equal(tip.who,'her');
});

test('it offers on every failed attempt; accept and decline each answer once; walking away withdraws it without setting anything',()=>{
  const {log,card,sounds}=fake(),ui=createNeedMoneyTip({root:null,card,sounds});
  let accepted=0,declined=0;
  const ask=()=>ui.offer({shopName:'Kream',missing:18,giverName:'X',position:[0,0],onAccept:()=>accepted++,onDecline:()=>declined++});
  ask();assert.equal(ui.visible,true);
  const handlers=()=>log.filter(e=>e[0]==='show').at(-1)[2].handlers;
  assert.equal(log.filter(e=>e[0]==='show').at(-1)[2].showSkip,true,'"Not now" is there');
  ask();assert.equal(log.filter(e=>e[0]==='appear').length,1,'pressing E again does not replay the sound');
  handlers().skip();assert.deepEqual([accepted,declined],[0,1]);assert.equal(ui.visible,false);
  ask();handlers().next();assert.deepEqual([accepted,declined],[1,1]);assert.equal(ui.visible,false);
  handlers().next();assert.deepEqual([accepted,declined],[1,1],'an answer counts once');
  ask();ui.update([MONEY_TIP_AWAY_METRES-1,0]);assert.equal(ui.visible,true);
  ui.update([MONEY_TIP_AWAY_METRES+1,0]);assert.equal(ui.visible,false);assert.deepEqual([accepted,declined],[1,1],'walking away sets nothing');
  assert.equal(ask(),true,'offered again the next time, with no cooldown');
});

test('accepting makes the pickup the main objective, saved with its place; declining or carrying on sets nothing',()=>{
  const store={progress:{}};let saves=0;
  const objective=createMainObjective({progress:()=>store.progress,save:()=>saves++});
  const place={name:'Osgoode Station',text:'Start a delivery at Osgoode Station',destination:[100,-200],arrivalRadius:12,reached:'You are at Osgoode Station.'};
  assert.equal(objective.current(),null);
  assert.equal(objective.give('custom:pickup:osgoode',{...place,destination:[NaN,0]}),false,'a broken place is refused');
  assert.equal(objective.current(),null);
  assert.equal(objective.give('custom:pickup:osgoode',place),true);
  assert.equal(objective.current().text,place.text);assert.deepEqual(objective.target().destination,[100,-200]);assert.equal(objective.target().objective,true);
  // It survives a reload (it is in the save) and is reached by walking there.
  const again=createMainObjective({progress:()=>JSON.parse(JSON.stringify(store.progress)),save(){}});
  assert.equal(again.current().name,'Osgoode Station');
  assert.equal(objective.reached([0,0]),false);assert.equal(objective.reached([105,-200]),true);
  assert.equal(objective.complete(),true);assert.equal(objective.current(),null);
  assert.equal(objective.give('custom:pickup:osgoode',place),true,'a pickup can be asked for again');
});

test('a purchase without the money fails for funds with the exact gap; with the money it works and opens memory 15',()=>{
  const gs=createGameState(memory()),economy=createEconomy(gs),engine=createProgression(gs,{memories});
  economy.subscribe(event=>{if(event.type==='purchase')engine.handle(event);});
  gs.state.wallet=10;
  const short=economy.purchase({eventId:'a',locationId:'kream',productId:'ddujjonku'});
  assert.equal(short.ok,false);assert.equal(short.code,FAILURE.funds.code);
  assert.equal(PRODUCTS.ddujjonku.price-economy.balance(),8,'the tip says $8 more');
  assert.equal(gs.state.unlockedMemories.includes('kream'),false);
  gs.state.wallet=30;
  const paid=economy.purchase({eventId:'b',locationId:'kream',productId:'ddujjonku'});
  assert.equal(paid.ok,true);assert.equal(economy.balance(),30-PRICES.dessert);
  assert.equal(gs.state.unlockedMemories.includes('kream'),true);
});

test('main.js offers for a failed purchase for funds at Kream, never with a foreign objective or a job running; the mission is wired in',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/result\.code==='insufficient-funds'\)moneyTipFor\(shop,productId\)/);
  assert.match(source,/shop\.id!=='kream'/);
  assert.match(source,/jobs\?\.active\?\.\(\)\|\|\(kind!=='info'&&!kreamOwnsObjective\(\)\)/);
  assert.match(source,/giveKreamObjective\(KREAM_OBJECTIVE_PREFIX\+'pickup:'\+near\.pointId,pickupPlace\(near\)\)/);
  assert.match(source,/onClose:kreamAfterDelivery[^]*kreamAfterDelivery\(\);\}/,'after a delivery the mission goes to its next step');
  assert.match(source,/if\(shop\.id==='kream'\)finishKreamMission\(\)/,'buying at Kream finishes the mission');
  assert.match(source,/data-kream-continue/,'Objectives can continue a pending mission');
});

test('the three tips: first, again (still short, names the sweet) and return (enough money)',()=>{
  const again=needMoneyTip({shopName:'Kream',missing:8,giverName:'College Station',kind:'again',productName:'Ddujjonku'});
  assert.match(again.text[0],/still don't have enough to buy at \*\*Kream\*\* \(a \*\*Ddujjonku\*\*\)/);
  assert.match(again.text[0],/\$8 more/);assert.match(again.text[1],/one more delivery/);assert.match(again.text[1],/College Station/);
  const back=needMoneyTip({shopName:'Kream',missing:0,giverName:'',kind:'return',productName:'Ddujjonku'});
  assert.match(back.text[0],/Now we have what we need/);assert.match(back.text[1],/go back to \*\*Kream\*\*/);assert.equal(back.button,'Show me the way');
  assert.match(needMoneyTip({shopName:'Kream',missing:8,giverName:'X'}).text[0],/\$8 more\*\* for Kream/,'no kind: the first tip');
});

test('an offer with `stay` is not withdrawn by walking away',()=>{
  const {log,card,sounds}=fake(),ui=createNeedMoneyTip({root:null,card,sounds});
  ui.offer({shopName:'Kream',missing:0,giverName:'',kind:'return',position:[0,0],stay:true,onAccept(){}});
  ui.update([500,0]);assert.equal(ui.visible,true);
});

// A mission run: the economy, the objective and the mission together, the way main.js drives them.
function run(wallet){
  const gs=createGameState(memory()),economy=createEconomy(gs);gs.state.wallet=wallet;
  const progress=()=>gs.state.progress,objective=createMainObjective({progress,save:()=>gs.save()});
  const mission=createKreamMission({progress,save:()=>gs.save(),price:()=>PRODUCTS.ddujjonku.price});
  return {gs,economy,objective,mission,progress};
}
const near={name:'College Station',pointId:'college-station',at:[10,-20]};

test('main.js creates the mission on the first failed purchase, before the offer is answered',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/kreamMission\.start\(\);[^\n]*\n\s*kreamOffer\('first'\)/);
  assert.doesNotMatch(source,/onAccept\(\)\{kreamMission\.start/);
});

test('the mission: inactive until the first failed purchase starts it',()=>{
  const {mission,objective}=run(0);
  assert.equal(mission.active(),false);assert.equal(objective.current(),null);
  assert.equal(mission.start(),true);assert.equal(mission.active(),true);assert.equal(mission.start(),false,'it starts once');
});

test('step 1 and 2: accepting sets the GPS to the pickup; after the delivery, still short, the next pickup is offered',()=>{
  const {mission,objective,economy,gs}=run(0);
  mission.start();assert.equal(objective.give(KREAM_OBJECTIVE_PREFIX+'pickup:'+near.pointId,pickupPlace(near)),true);
  assert.equal(objective.current().text,'Start a delivery at College Station');assert.equal(isKreamObjectiveId(gs.state.progress.mainObjective.id),true);
  assert.equal(objective.reached([12,-20]),true);assert.equal(objective.complete(),true);
  economy.credit?.(PRICES.delivery,'job');gs.state.wallet=PRICES.delivery;
  assert.equal(mission.next(economy.balance()),'work','$10 is not $18: the "still short" tip');
  assert.equal(objective.give(KREAM_OBJECTIVE_PREFIX+'pickup:next',pickupPlace({name:'Wellesley Station',at:[50,60]})),true,'the next pickup replaces the old one');
  assert.equal(objective.current().name,'Wellesley Station');
});

test('step 3: with the money the tip is "go back", and the GPS goes to the Kream counter; buying finishes the mission',()=>{
  const {mission,objective,economy,gs}=run(0);
  mission.start();gs.state.wallet=2*PRICES.delivery;
  assert.equal(mission.next(economy.balance()),'return');
  const place=kreamReturnPlace({destination:[6510,-1272],productName:'Ddujjonku'});
  assert.equal(place.text,'Go back to Kream and buy a Ddujjonku');assert.match(place.reached,/press E/);
  assert.equal(objective.give(KREAM_OBJECTIVE_PREFIX+'return',place),true);assert.deepEqual(objective.target().destination,[6510,-1272]);
  assert.equal(objective.reached([6511,-1270]),true);objective.complete();
  const paid=economy.purchase({eventId:'z',locationId:'kream',productId:'ddujjonku'});assert.equal(paid.ok,true);
  assert.equal(mission.finish(),true);assert.equal(mission.active(),false);assert.equal(mission.done(),true);assert.equal(mission.finish(),false);
});

test('declining keeps the mission pending: it is still active, with no objective, and the continuation depends on the money',()=>{
  const {mission,objective,economy,gs,progress}=run(0);
  mission.start();assert.equal(objective.current(),null,'declined: no GPS');assert.equal(mission.active(),true);
  assert.equal(mission.next(economy.balance()),'work','no money: the work tip');
  gs.state.wallet=PRODUCTS.ddujjonku.price;assert.equal(mission.next(economy.balance()),'return','money: "let\'s go back to Kream"');
  // It survives a reload.
  const again=createKreamMission({progress:()=>JSON.parse(JSON.stringify(progress())),save(){}});assert.equal(again.active(),true);
});

test('money spent on the way back: at the counter the purchase fails for funds again, which is step 1',()=>{
  const {mission,objective,economy,gs}=run(0);
  mission.start();gs.state.wallet=PRODUCTS.ddujjonku.price;objective.give(KREAM_OBJECTIVE_PREFIX+'return',kreamReturnPlace({destination:[1,1],productName:'Ddujjonku'}));
  gs.state.wallet=3;
  const failed=economy.purchase({eventId:'q',locationId:'kream',productId:'ddujjonku'});
  assert.equal(failed.code,FAILURE.funds.code);assert.equal(mission.active(),true,'the mission is still on');
  assert.equal(isKreamObjectiveId(gs.state.progress.mainObjective.id),true,'its own objective: the offer may replace it');
  assert.equal(needMoneyTip({shopName:'Kream',missing:PRODUCTS.ddujjonku.price-economy.balance(),giverName:'X'}).text[0].includes('$15 more'),true);
});

test('a foreign objective is not replaced: only the mission\'s own objectives are',()=>{
  assert.equal(isKreamObjectiveId('st-clair-station'),false);assert.equal(isKreamObjectiveId(undefined),false);
  assert.equal(isKreamObjectiveId(KREAM_OBJECTIVE_PREFIX+'return'),true);
});

test('more delivery points around Kream: pickups within 1,000 m on foot, each with a route to a receiver',async()=>{
  const {JOB_POINTS,JOB_GIVERS}=await import('../src/job-points.js'),{JOB_ROUTES}=await import('../src/job-routes.js');
  const yonge=JOB_GIVERS.filter(p=>['college-station','wellesley-station','yonge-carlton','yonge-irwin','bloor-yonge-station'].includes(p.id));
  assert.equal(yonge.length,5,'five pickups on Yonge Street around Kream');
  for(const g of yonge)assert.ok(Object.keys(JOB_ROUTES[g.id]).length>=3,g.id+' has receivers');
  assert.ok(JOB_GIVERS.length>=19,'more pickups across the map: '+JOB_GIVERS.length);
  assert.equal(new Set(JOB_POINTS.map(p=>p.id)).size,JOB_POINTS.length,'no duplicate ids');
  for(const p of JOB_POINTS)assert.ok(JOB_ROUTES[p.id],p.id+' has a routes row');
});

test('spec 0183 + paid hints: one objective at a time; neither flow replaces the other\'s',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/const kreamOwnsObjective=\(\)=>!mainObjective\.current\(\)\|\|isKreamObjectiveId/,'the Kream errand uses the objective only when free or its own');
  assert.match(source,/if\(!mission\|\|kreamBusy\(\)\)return false/,'a hint is not given during the Kream errand (and it never writes the main objective, spec 0194)');
  assert.match(source,/if\(kreamBusy\(\)\)\{showHintCard\('kream-busy'/,'asking for a hint during the errand is answered, not paid');
  assert.match(source,/hints\.phase\(\)==='work'\)return;/,'while the hint\'s delivery work is on, Kream does not offer after a delivery');
  assert.equal(PRICES.hint,15);
});

test('Objectives never lists the Kream errand twice: with its own main objective, the secondary entry is hidden',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/\(!cityIntro\.hintsLocked\(\)&&kreamMission\.active\(\)&&!kreamBusy\(\)\?`<div class="objective-section"><h3>Secondary mission/);
});

test('Objectives lists each goal once: Kream errand (pending, pickup, return) and a paid hint (work, found place)',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/\(main\?`<div class="objective-section"><h3>Main objective/,'the main objective keeps its own card (a hint is no longer the main objective, spec 0194)');
  assert.match(source,/hintSection\(`<button type="button" class="primary" data-hint-route>/,'the hint card always carries its own route button');
  assert.match(source,/kreamMission\.active\(\)&&!kreamBusy\(\)\?/,'the Kream secondary card shows only when its GPS objective is not already the main one');
  // The states: pending (no objective) -> only the secondary card; pickup/return objective -> only the main card; hint objective -> only the hint card.
  const entries=({kreamActive,kreamObjective,hintPhase,hintObjective})=>{
    const main=kreamObjective||hintObjective;const list=[];
    if(main&&!hintObjective)list.push('main');
    if(kreamActive&&!kreamObjective)list.push('kream');
    if(hintPhase!=='idle')list.push('hint');return list;
  };
  assert.deepEqual(entries({kreamActive:true,kreamObjective:false,hintPhase:'idle',hintObjective:false}),['kream']);
  assert.deepEqual(entries({kreamActive:true,kreamObjective:true,hintPhase:'idle',hintObjective:false}),['main']);
  assert.deepEqual(entries({kreamActive:false,kreamObjective:false,hintPhase:'work',hintObjective:true}),['hint']);
  assert.deepEqual(entries({kreamActive:false,kreamObjective:false,hintPhase:'active',hintObjective:true}),['hint']);
});

test('after the memory is found Kream is no longer a mission: tip only, nothing created, everything cleared',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  // the info tip: how much is missing, the pay, the nearest pickup, only "Got it"
  const tip=needMoneyTip({shopName:'Kream',missing:8,giverName:'College Station',kind:'info'});
  assert.match(tip.text[0],/\$8 more\*\* for Kream/);assert.match(tip.text[1],/\$10 to \$15\*\*[^]*Special Deliveries[^]*College Station/);assert.equal(tip.button,'Got it');
  // an offer for a memory that is not locked, with no pin callback, is only a tip: nothing runs, whatever kind the caller passes
  const {log,card,sounds}=fake(),ui=createNeedMoneyTip({root:null,card,sounds});
  ui.offer({shopName:'Kream',missing:8,giverName:'X',kind:'first',position:[0,0],memoryLocked:false});
  const shown=log.filter(e=>e[0]==='show').at(-1);assert.equal(shown[1].text[0].includes('$8 more'),true);assert.equal(shown[1].button,'Got it');assert.equal(shown[2].showSkip,false,'no "Not now"');
  shown[2].handlers.next();assert.equal(ui.visible,false);
  // the mission cannot start again once it is done, and the wiring in main.js
  const {mission}=run(0);mission.start();mission.finish();assert.equal(mission.start(),false);assert.equal(mission.active(),false);
  assert.match(source,/if\(kreamMission\.done\(\)\|\|isUnlocked\('kream'\)\)\{kreamOffer\('info'\);return;\}/);
  assert.match(source,/function clearKreamErrand\(\)[^]*mainObjective\.clearIf\(KREAM_OBJECTIVE_PREFIX\)[^]*renderObjective\(\)/,'buying clears the objective, its place, route and chip');
  assert.match(source,/if\(isUnlocked\('kream'\)\)\{kreamMission\.finish\(\);/,'a save with the memory and a stale errand is cleaned on load');
  assert.match(source,/flags\.get\('unlock'\)==='kream'/,'test link ?unlock=kream');
  // the objective is really gone: clearIf drops the stored place too
  const o=run(0);o.objective.give(KREAM_OBJECTIVE_PREFIX+'pickup:x',pickupPlace(near));assert.equal(o.objective.clearIf(KREAM_OBJECTIVE_PREFIX),true);
  assert.equal(o.progress().mainObjective,undefined);assert.equal(o.objective.current(),null);assert.equal(o.objective.target(),null);
  assert.equal(o.objective.clearIf(KREAM_OBJECTIVE_PREFIX),false,'nothing left to clear');
});

test('leaving the Kream errand at every step: GPS and mission cleared, back to not started, a taken parcel stays a normal job',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/data-kream-leave>Leave mission/);
  assert.match(source,/function leaveKream\(\)\{\s*if\(!kreamMission\.leave\(\)\)return false;\s*clearKreamErrand\(\)/);
  assert.doesNotMatch(source.slice(source.indexOf('function leaveKream'),source.indexOf('function leaveKream')+300),/jobs\.cancel|jobs\?\.cancel/,'the delivery job is not cancelled');
  const steps={pending:null,pickup:['pickup:x',()=>pickupPlace(near)],carrying:['pickup:x',()=>pickupPlace(near)],return:['return',()=>kreamReturnPlace({destination:[1,1],productName:'Ddujjonku'})]};
  for(const [step,goal] of Object.entries(steps)){
    const {mission,objective,progress}=run(0);
    mission.start();if(goal)objective.give(KREAM_OBJECTIVE_PREFIX+goal[0],goal[1]());
    assert.equal(mission.leave(),true,step);
    objective.clearIf(KREAM_OBJECTIVE_PREFIX);
    assert.equal(mission.active(),false,step);assert.equal(progress().kreamMission,undefined,step+': not started');assert.equal(objective.current(),null,step);assert.equal(objective.target(),null,step);
    assert.equal(mission.start(),true,step+': it can start again at the counter');
  }
  const {mission}=run(0);assert.equal(mission.leave(),false,'nothing to leave');mission.start();mission.finish();assert.equal(mission.leave(),false,'a finished one is not left');
  // a hint objective is not the errand's: leaving the errand never clears it
  const h=run(0);h.objective.give('hint:home-bed',{name:'P',text:'Find the memory: P',destination:[1,1],arrivalRadius:5,reached:'x'});
  assert.equal(h.objective.clearIf(KREAM_OBJECTIVE_PREFIX),false);assert.equal(h.objective.current().name,'P');
});

test('after the memory: the tip can pin the nearest pickup on the map, and it creates nothing else',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const tip=needMoneyTip({shopName:'Kream',missing:8,giverName:'College Station',kind:'info',pin:true});
  assert.equal(tip.button,'Mark it on the map');assert.match(tip.text[1],/College Station[^]*Want me to mark it for you\?/);
  assert.equal(needMoneyTip({shopName:'Kream',missing:8,giverName:'X',kind:'info'}).button,'Got it','no pin callback: only a tip');
  const {log,card,sounds}=fake(),ui=createNeedMoneyTip({root:null,card,sounds});let pinned=0,declined=0;
  const ask=()=>ui.offer({shopName:'Kream',missing:8,giverName:'X',position:[0,0],memoryLocked:false,onAccept:()=>pinned++,onDecline:()=>declined++});
  ask();let shown=log.filter(e=>e[0]==='show').at(-1);assert.equal(shown[2].showSkip,true,'"Not now" is there');assert.equal(shown[1].button,'Mark it on the map');
  shown[2].handlers.skip();assert.deepEqual([pinned,declined],[0,1],'declining marks nothing');
  ask();log.filter(e=>e[0]==='show').at(-1)[2].handlers.next();assert.deepEqual([pinned,declined],[1,1],'accepting pins');
  // the wiring: a pin is a route target with `pin:true`, not an objective, a mission or an errand; it never replaces another route
  assert.match(source,/memoryLocked:false,onAccept\(\)\{pinPickup\(near\);\}/);
  const pin=source.slice(source.indexOf('function pinPickup'),source.indexOf('function dropPin'));
  assert.match(pin,/navigation\?\.target\.job[^]*showToast/,'a delivery route is not replaced; an objective route steps aside and comes back');assert.match(pin,/previousNavigation=navigation\.target/);
  assert.match(pin,/pin:true/);assert.doesNotMatch(pin,/mainObjective|kreamMission|giveKreamObjective/,'no objective, mission or errand');
  assert.match(source,/function setJobNavigation\(\)\{[^]*dropPin\(\)/,'taking a delivery replaces the pin with the job route');
  assert.match(source,/arrivalRadius:12,pin:true/,'arriving clears it (updateNavigation)');
});

test('the route panel follows her to the destination: refreshed sooner near it, and "arrived" on the spot (spec 0183)',()=>{
  const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(source,/toTarget<30\?1\.5:8/);
  assert.match(source,/toTarget<=2\.5[^]*You have arrived at \$\{navigation\.target\.name\}\./);
  // the pin gives the objective's route back when it goes away
  assert.match(source,/function dropPin\(\)[^]*previousNavigation\?\{target:previousNavigation/);
});
