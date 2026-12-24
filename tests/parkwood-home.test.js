// Spec 0118 (V20): the apartment at 6 Parkwood Ave.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWalkTest} from '../src/movement.js';
import {createGameState} from '../src/game-state.js';
import {PRODUCTS,createEconomy} from '../src/economy.js';
import {PlayerController,WALK_SPEED} from '../src/player-controller.js';
import {memories} from '../src/memories.js';
import {SceneManager} from '../src/scene-manager.js';
import {spawnPoint} from '../src/spawn-link.js';
import {readFile} from 'node:fs/promises';
import {ANCHORS,HOME_BBOX,HOME_ID,HOME_RADIUS,HOME_SPAWN,MEMORY_SPOTS,START_SPOTS,homeSolids,moveOf,nearestAnchor,toWorld} from '../src/home/home-layout.js';
import {COFFEE,DELIVERY,DISHES,HOME_LOCATION,HOME_MENUS,PICK_UP,createHomeActions,homeMenuMarkup} from '../src/home/home-actions.js';

const canWalk=createWalkTest(homeSolids(),HOME_BBOX);
const setup=(clock={t:1_000_000})=>{const data=new Map(),gs=createGameState({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});return {gs,clock,eco:createEconomy(gs,{now:()=>clock.t})};};

test('from the front door every action and memory can be reached on foot, and nothing leads out of the walls',()=>{
  const step=.1,key=(x,z)=>Math.round(x/step)+':'+Math.round(z/step),seen=new Map(),queue=[HOME_SPAWN.position];
  assert.ok(canWalk(...HOME_SPAWN.position,HOME_RADIUS));
  while(queue.length){
    const [x,z]=queue.pop(),k=key(x,z);
    if(seen.has(k)||!canWalk(x,z,HOME_RADIUS))continue;
    seen.set(k,[x,z]);for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]])queue.push([x+dx,z+dz]);
  }
  const reached=[...seen.values()],within=(at,r)=>reached.some(([x,z])=>Math.hypot(at[0]-x,at[1]-z)<r);
  for(const [id,a] of Object.entries(ANCHORS)){
    assert.ok(within(toWorld(a.at),a.radius),id);
    assert.ok(reached.some(p=>nearestAnchor(p)?.id===id),id+' is offered somewhere');
  }
  for(const [id,s] of Object.entries(MEMORY_SPOTS))assert.ok(within(toWorld(s.at),s.radius*.5),id);
  const [w,n]=toWorld([0,-1.7]),[e,s]=toWorld([4,12.9]);
  for(const [x,z] of reached)assert.ok(x>w-.8&&x<e&&z>n&&z<s,`${x},${z} is inside`);
  assert.equal(nearestAnchor(HOME_SPAWN.position),null,'she does not arrive on top of the exit');
});

test('there is room to walk: a body much wider than hers still goes from the door to every room',()=>{
  const step=.1,seen=new Set(),queue=[HOME_SPAWN.position.map(v=>Math.round(v/step))];
  while(queue.length){
    const [i,j]=queue.pop(),k=i+':'+j;
    if(seen.has(k)||!canWalk(i*step,j*step,.45))continue;
    seen.add(k);queue.push([i+1,j],[i-1,j],[i,j+1],[i,j-1]);
  }
  const near=([x,z],r)=>[...seen].some(k=>{const [i,j]=k.split(':');return Math.hypot(i*step-x,j*step-z)<r;});
  for(const s of Object.values(MEMORY_SPOTS))assert.ok(near(toWorld(s.at),.6));
  for(const id of ['door','coffee','stove'])assert.ok(near(toWorld(ANCHORS[id].at),.6),id);
});

test('the bathroom is long: from its door she faces the tub across the far end, vanity and toilet on her left',()=>{
  const middle=id=>{const p=homeSolids().find(s=>s.id==='home:'+id).points;return [0,1].map(i=>p.reduce((sum,q)=>sum+q[i],0)/p.length);};
  const size=id=>{const p=homeSolids().find(s=>s.id==='home:'+id).points,span=i=>Math.max(...p.map(q=>q[i]))-Math.min(...p.map(q=>q[i]));return [span(0),span(1)];};
  const door=toWorld([2.2,11]),[tub,toilet,vanity]=['tub','toilet','vanity'].map(middle);
  assert.ok(tub[0]<toilet[0]&&toilet[0]<vanity[0]&&vanity[0]<door[0],'vanity, toilet, tub, walking west');
  assert.ok(toilet[1]>door[1]&&vanity[1]>door[1],'on the left');
  assert.ok(size('tub')[1]>size('tub')[0],'the tub lies across');
  assert.ok(size('bath-south')[0]>1.7*size('bath-west')[1],'longer than wide');
});

test('six memories at home, all the owner\'s, and those opened by food or coffee have no spot',()=>{
  const home=memories.filter(m=>m.regionId===HOME_ID);
  assert.deepEqual(home.map(m=>m.id).sort(),['home-balcony','home-bathtub','home-bed','home-coffee','home-delivery','home-kitchen']);
  for(const m of home){assert.equal(m.demo,false);assert.ok(m.image);assert.equal(m.style,'postcard');if(m.trigger)assert.equal(m.homeSpot,null);else assert.ok(MEMORY_SPOTS[m.homeSpot]);}
});

test('coffee and the three dishes are free, take a moment, and give the boost only when she has them',()=>{
  const {gs,eco}=setup(),actions=createHomeActions(eco,gs),before=eco.balance(),active=()=>eco.activeEffects().map(e=>e.id);
  assert.deepEqual(DISHES.map(d=>d.id),['shrimp-pasta','pork-rice','chicken-rice']);
  for(const [spot,option,effect] of [['coffee',COFFEE,'drink-boost'],...DISHES.map(d=>['table',d,'meal-boost'])]){
    delete gs.state.progress.effects;
    assert.ok(actions.start(option).ok);assert.equal(actions.start(COFFEE).ok,false,'one thing at a time');
    assert.equal(actions.tick(option.seconds-.5),null);
    const done=actions.tick(1);assert.equal(done.option,option);assert.ok(done.result.ok);
    assert.deepEqual(active(),[],'nothing before it is consumed');
    assert.equal(actions.start(option).ok,false,'not again until this one is finished');
    assert.ok(actions.at(spot).use);assert.ok(actions.use(spot).ok);
    assert.deepEqual(active(),[effect]);assert.equal(actions.use(spot).ok,false,'only once');
    assert.equal(eco.balance(),before);assert.equal(actions.at(spot).use,undefined);
  }
  assert.equal(actions.task,null);
});

test('a delivery is charged once, on arrival; then the door only hands it over, and it is eaten at the table',()=>{
  const {gs,eco}=setup(),actions=createHomeActions(eco,gs),before=eco.balance();
  assert.deepEqual(DELIVERY.map(d=>d.id),['tteokbokki','hot-pot','burger']);
  assert.ok(actions.start(DELIVERY[0]).ok);assert.equal(actions.cancel(),true);assert.equal(actions.tick(99),null);assert.equal(eco.balance(),before);
  assert.equal(actions.at('door').label,'Leave the apartment');
  assert.ok(actions.start(DELIVERY[1]).ok);assert.equal(eco.balance(),before,'nothing is charged while waiting');
  assert.ok(actions.at('door').use,'no way out while the courier is coming');assert.equal(actions.use('door').ok,false);
  assert.ok(actions.tick(99).result.ok);assert.equal(eco.balance(),before-PRODUCTS['hot-pot'].price);
  assert.equal(eco.activeEffects().length,0);assert.equal(actions.at('table'),null);
  assert.equal(actions.start(DISHES[0]).ok,false,'one meal at a time');
  // A reload with the order at the door: a new set of actions over the same save.
  const later=createHomeActions(eco,createGameState({getItem:()=>JSON.stringify({version:3,...gs.state}),setItem(){}}));
  assert.equal(later.at('door').label,'Pick up your order: Hot pot');
  assert.equal(actions.use('door').objectId,PICK_UP,'taking it is what opens the delivery memory');assert.equal(actions.at('door').label,'Leave the apartment');
  assert.equal(eco.activeEffects().length,0);
  assert.ok(actions.use('table').ok);assert.deepEqual(eco.activeEffects().map(e=>e.id),['meal-boost']);
  assert.equal(eco.balance(),before-PRODUCTS['hot-pot'].price,'eating is not a second charge');
  assert.equal(actions.start(DELIVERY[2]).message,'Not enough money');assert.equal(actions.task,null);
});

test('a damaged save leaves nothing stuck at home',()=>{
  const {gs,eco}=setup();gs.state.progress.home={table:'stone',door:'shrimp-pasta',coffee:'yes'};
  assert.deepEqual(createHomeActions(eco,gs).waiting,{table:null,door:null,coffee:false});
});

test('the menus list every option with its price',()=>{
  const {eco}=setup();
  const stove=homeMenuMarkup(HOME_MENUS.stove,{wallet:3,effects:eco.effects}),table=homeMenuMarkup(HOME_MENUS.table,{wallet:3,message:'Not enough money',effects:eco.effects});
  assert.equal(stove.match(/data-home-option/g).length,3);assert.equal(stove.match(/>Free</g).length,3);
  for(const d of DELIVERY)assert.ok(table.includes(`data-home-option="${d.id}"`)&&table.includes('$'+PRODUCTS[d.id].price));
  assert.ok(table.includes('Not enough money'));assert.ok(HOME_LOCATION.startsWith('parkwood-6'));
});

test('?spawn=home starts at the front door and asks for the interior; the exterior links stay as they were',async()=>{
  const landmarks=JSON.parse(await readFile(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8'));
  for(const id of ['home','parkwood-6:home'])assert.equal(spawnPoint(landmarks,id).interior,HOME_ID);
  assert.equal(spawnPoint(landmarks,'parkwood-6').interior,undefined);
  assert.equal(spawnPoint(landmarks,'home').interiorSpot,undefined);
  const bed=spawnPoint(landmarks,'home-bed');assert.equal(bed.interior,HOME_ID);assert.equal(bed.interiorSpot,'bed');
  for(const spot of ['kitchen','coffee','delivery']){assert.equal(spawnPoint(landmarks,'home-'+spot).interiorSpot,spot);assert.ok(canWalk(...toWorld(START_SPOTS[spot].at),HOME_RADIUS),'she can stand there: '+spot);}
  assert.equal(spawnPoint(landmarks,'home-attic'),null);
});

test('the televisions move with their wall and keep their shape',()=>{
  for(const footprint of [[.69,4.46,1.72,4.86],[1.86,7.32,2.58,7.84]])assert.ok(moveOf(footprint),footprint.join());
});

test('at home she always walks, and the boosts wait until she goes out',()=>{
  const {gs,eco,clock}=setup(),player=new PlayerController(),left=()=>eco.activeEffects()[0]?.remaining;
  player.setMultiplier(5);player.setBoost({walk:2,run:2});player.setIndoors(true);
  assert.equal(player.configuredSpeed(true),WALK_SPEED);assert.equal(player.configuredSpeed(),WALK_SPEED);
  player.setIndoors(false);assert.equal(player.configuredSpeed(),WALK_SPEED*5);
  eco.applyEffect('drink-boost');clock.t+=60_000;assert.equal(left(),240);
  eco.holdEffects(true);clock.t+=900_000;assert.equal(left(),240,'stopped at home');
  eco.applyEffect('drink-boost');clock.t+=900_000;assert.equal(left(),300,'a new one waits too');
  const reopened=createEconomy(createGameState({getItem:()=>JSON.stringify({version:3,...gs.state}),setItem(){}}),{now:()=>clock.t});
  assert.equal(reopened.activeEffects()[0].remaining,300);
  eco.holdEffects(false);assert.equal(left(),300);clock.t+=100_000;assert.equal(left(),200,'and runs outside');
});
