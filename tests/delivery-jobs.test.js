// Spec 0106 (V18): shops, delivery jobs (offers, accept, deliver, cancel, recovery), route distances on the real walk network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGameState} from '../src/game-state.js';
import {createEconomy,PRICES,PRODUCTS,EFFECTS} from '../src/economy.js';
import {createJobs,JOB_FAILURE} from '../src/delivery-jobs.js';
import {JOB_POINTS,JOB_GIVERS,MAX_JOB_METRES,MIN_JOB_METRES,resolvePoint} from '../src/job-points.js';
import {JOB_ROUTES} from '../src/job-routes.js';
import {SHOPS,validateShops,resolveShops,nearestShop,shopAction,shopMenuMarkup,SHOP_RADIUS} from '../src/shops.js';
import {spawnAnchors} from '../src/spawn-link.js';
import {PARCEL,slotCount} from '../src/inventory.js';
import {buildRoutes,routesModule} from '../tools/build-job-routes.mjs';

const memory=()=>{const store=new Map();return {store,getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};
const read=p=>JSON.parse(readFileSync(new URL('../public/data/'+p,import.meta.url)));
const landmarks=read('toronto-landmarks.json'),city=read('toronto-city.osm.json');
const anchors=spawnAnchors(landmarks),stations=city.corridorStations.map(s=>({id:s.id,destination:s.destination}));
const positions=Object.fromEntries(JOB_POINTS.map(p=>[p.id,resolvePoint(p,{anchors,stations})]));
const setup=(opts={})=>{const storage=memory(),gs=createGameState(storage),eco=createEconomy(gs),jobs=createJobs(gs,eco,{positions,random:()=>.25,...opts});return {storage,gs,eco,jobs};};
const reload=(storage,opts={})=>{const gs=createGameState(storage),eco=createEconomy(gs);return {gs,eco,jobs:createJobs(gs,eco,{positions,random:()=>.99,...opts})};};

test('the job points all exist in the game data, in the Toronto scene, and are distinct',()=>{
  for(const p of JOB_POINTS){const at=positions[p.id];assert.ok(at&&at.every(Number.isFinite),p.id);}
  assert.equal(new Set(JOB_POINTS.map(p=>p.id)).size,JOB_POINTS.length);
  assert.ok(JOB_GIVERS.length>=8,'several fixed givers');
  const districts=new Set(JOB_GIVERS.map(g=>g.district));
  for(const d of ['Bloor West','Chinatown','Downtown','St Clair West','Casa Loma','Midtown'])assert.ok(districts.has(d),d);
});

test('the committed route table is exactly what the real walk network gives (not straight lines)',()=>{
  const built=buildRoutes();
  assert.equal(routesModule(built),readFileSync(new URL('../src/job-routes.js',import.meta.url),'utf8'),'run node tools/build-job-routes.mjs');
  for(const [from,row] of Object.entries(built.routes))for(const [to,m] of Object.entries(row)){
    assert.ok(m<=MAX_JOB_METRES,`${from}→${to} ${m} m`);
    const [a,b]=[positions[from],positions[to]];assert.ok(m>=Math.hypot(a[0]-b[0],a[1]-b[1])-1,`${from}→${to}: a walk is never shorter than the straight line`);
  }
  for(const [id,snap] of Object.entries(built.snaps))assert.ok(snap<=45,`${id} is ${snap} m from the walk network`);
});

test('every giver has eligible receivers: all within 1 km on foot, none next door, none across the water',()=>{
  const {jobs}=setup();
  for(const g of JOB_GIVERS){
    const list=jobs.eligible(g.id);assert.ok(list.length>=2,`${g.id}: ${list.length} receivers`);
    for(const e of list){assert.ok(e.metres<=MAX_JOB_METRES&&e.metres>=MIN_JOB_METRES,`${g.id}→${e.receiverId}`);assert.notEqual(e.receiverId,g.id);}
  }
  const islands=JOB_POINTS.filter(p=>positions[p.id][0]>7400);assert.deepEqual(islands.map(p=>p.id),[],'no job point needs the ferry');
  for(const g of JOB_GIVERS)for(const e of setup().jobs.eligible(g.id)){const a=positions[g.id],b=positions[e.receiverId];assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<=MAX_JOB_METRES,'straight line is never longer than the walk');}
});

test('one verified job is available at the start of the game and none needs money',()=>{
  const {jobs,gs}=setup();gs.state.wallet=0;
  const start=positions['bloor-west-start'],spawn=[-29.2,-121.2];
  assert.ok(Math.hypot(start[0]-spawn[0],start[1]-spawn[1])<1,'a giver stands at the game start');
  assert.ok(jobs.offerFor('bloor-west-start'),'an offer with an empty wallet');
  const portal=[-16.8,-118.87];assert.ok(Math.hypot(start[0]-portal[0],start[1]-portal[1])>9,'clear of the High Park gate portal');
});

test('shops and job points never share a spot, and shop anchors exist',()=>{
  assert.deepEqual(validateShops(),[]);
  const placed=resolveShops(anchors);assert.equal(placed.length,SHOPS.length,'every shop anchor exists in the landmark data');
  for(const {at,shop} of placed)for(const p of JOB_POINTS){const q=positions[p.id];assert.ok(Math.hypot(at[0]-q[0],at[1]-q[1])>2*SHOP_RADIUS+1,`${shop.id} vs ${p.id}`);}
  for(let i=0;i<placed.length;i++)for(let j=i+1;j<placed.length;j++)assert.ok(Math.hypot(placed[i].at[0]-placed[j].at[0],placed[i].at[1]-placed[j].at[1])>2*SHOP_RADIUS,'shops do not overlap');
});

test('Second Cup: four drinks at exactly $3, a compact menu, kept in the inventory',()=>{
  const cup=SHOPS.find(s=>s.id==='second-cup');
  assert.deepEqual(cup.products,['coffee','iced-americano','matcha','iced-coffee']);
  for(const id of cup.products){assert.equal(PRODUCTS[id].price,3);assert.equal(PRODUCTS[id].policy,'store');assert.equal(PRODUCTS[id].item,id);}
  assert.equal(shopAction(cup).mode,'menu');
  const html=shopMenuMarkup(cup,{wallet:10,effects:EFFECTS});
  for(const name of ['Coffee','Iced Coffee','Iced Americano','Matcha'])assert.match(html,new RegExp(name));
  assert.equal((html.match(/\$3<\/b>/g)??[]).length,4);assert.match(html,/\$10/);assert.match(html,/2× speed for 5 min/);
  assert.match(shopMenuMarkup(cup,{wallet:1,message:'Not enough money',effects:EFFECTS}),/Not enough money/);
  const {gs,eco}=setup();
  const r=eco.purchase({eventId:'q',locationId:'second-cup',productId:'iced-coffee'});assert.equal(r.ok,true);assert.equal(r.message,'Iced Coffee added to your inventory');assert.equal(slotCount(gs.state.inventory),1);
});

test('shops carry no prices: one product buys directly, several open a menu, bars and restaurants use the same products',()=>{
  const bar=SHOPS.find(s=>s.kind==='bar'&&s.products.length===1),restaurant=SHOPS.find(s=>s.kind==='restaurant');
  assert.equal(shopAction(bar).mode,'direct');assert.equal(shopAction(bar).label,'Buy beer ($4)');
  assert.ok(restaurant.products.includes('meal')&&restaurant.products.includes('soft-drink'));
  assert.ok(!SHOPS.some(s=>'price' in s));assert.match(shopAction({...bar,products:['meal'],name:'x'}).label,/Order meal \(\$10\)/);
  assert.equal(nearestShop(resolveShops(anchors),[0,0]),null,'out of range: no action');
  const cup=resolveShops(anchors).find(s=>s.shop.id==='second-cup');
  assert.equal(nearestShop([cup],[cup.at[0]+SHOP_RADIUS-.1,cup.at[1]]).shop.id,'second-cup');assert.equal(nearestShop([cup],[cup.at[0]+SHOP_RADIUS+.1,cup.at[1]]),null);
});

test('offers: fixed givers, rotating destinations, persisted across reloads, no identical immediate repeat',()=>{
  const {jobs,storage,gs}=setup();
  const first=jobs.offerFor('tower-hill-plaza');assert.ok(first);assert.ok([10,12,15].includes(first.reward),'the story sets the pay');assert.ok(first.title&&first.request&&first.itemName,'the story is the message');assert.ok(first.metres<=1000);
  assert.deepEqual(jobs.offerFor('tower-hill-plaza'),first,'stable');
  const again=reload(storage);assert.equal(again.jobs.offerFor('tower-hill-plaza').receiverId,first.receiverId,'a reload never rerolls');
  assert.equal(jobs.offerFor('not-a-giver'),null);assert.equal(jobs.offerFor('parkwood-6'),null,'only givers offer work');
  jobs.accept('tower-hill-plaza');jobs.cancel();
  const next=jobs.offerFor('tower-hill-plaza');assert.notEqual(next.receiverId,first.receiverId,'rotates after the job ends');
  const seen=new Set();for(let seed=1;seed<30;seed++){const s=setup({random:()=>seed/31});seen.add(s.jobs.offerFor('tower-hill-plaza').receiverId);}
  assert.ok(seen.size>=3,'different players get different destinations');
  const none=setup({positions:{'tower-hill-plaza':positions['tower-hill-plaza']}});assert.equal(none.jobs.offerFor('tower-hill-plaza'),null,'no eligible receiver: no offer, never an impossible job');
});

test('accept: one cargo, one active job, other markers vanish, the receiver becomes the waypoint',()=>{
  const {jobs,gs}=setup();
  assert.ok(jobs.markers().length>=8&&jobs.markers().every(m=>m.kind==='giver'));
  const r=jobs.accept('wychwood-library');assert.equal(r.ok,true);
  assert.equal(gs.itemCount(PARCEL),1);assert.equal(jobs.active().giverId,'wychwood-library');assert.equal(jobs.active().reward,jobs.summary().reward);assert.ok([10,12,15].includes(jobs.active().reward));assert.ok(jobs.active().storyId);
  assert.deepEqual(jobs.markers().map(m=>m.kind),['receiver'],'every other ? disappears');
  assert.equal(jobs.target().destination.join(),positions[jobs.active().receiverId].join());assert.match(jobs.target().name,/ \(delivery\)$/);
  const second=jobs.accept('tower-hill-plaza');assert.equal(second.ok,false);assert.equal(second.code,'job-active');assert.equal(gs.itemCount(PARCEL),1);
  assert.equal(jobs.offerFor('tower-hill-plaza'),null,'no offers while a job is active');
});

test('accept with a full bag leaves everything as it was',()=>{
  const {jobs,gs,storage}=setup();gs.state.inventory.push(...Array(30).fill('fixture-keepsake'));
  const before=JSON.stringify(gs.state.inventory),offer=jobs.offerFor('tower-hill-plaza');
  const r=jobs.accept('tower-hill-plaza');assert.equal(r.ok,false);assert.equal(r.code,'inventory-full');
  assert.equal(JSON.stringify(gs.state.inventory),before);assert.equal(jobs.active(),null);assert.deepEqual(jobs.offerFor('tower-hill-plaza'),offer,'the offer is still there');
  gs.state.inventory.pop();assert.equal(jobs.accept('tower-hill-plaza').ok,true,'freeing a slot is enough: no softlock');
});

test('delivery pays the story\'s reward once; wrong, repeated and stale deliveries never pay',()=>{
  const {jobs,gs,storage,eco}=setup();gs.state.wallet=0;
  jobs.accept('tower-hill-plaza');const job=jobs.active(),other=JOB_POINTS.find(p=>p.id!==job.receiverId&&p.id!=='tower-hill-plaza').id;
  const wrong=jobs.deliver(other);assert.equal(wrong.ok,false);assert.equal(wrong.code,'wrong-receiver');assert.equal(gs.state.wallet,0);assert.equal(gs.itemCount(PARCEL),1);
  const done=jobs.deliver(job.receiverId);assert.equal(done.ok,true);assert.equal(done.message,`Delivery completed. +$${job.reward}`);assert.ok(done.response,'the receiver answers');
  assert.equal(gs.state.wallet,job.reward);assert.equal(gs.itemCount(PARCEL),0);assert.equal(jobs.active(),null);
  for(let i=0;i<3;i++){assert.equal(jobs.deliver(job.receiverId).ok,false);}
  assert.equal(gs.state.wallet,job.reward,'a double tap or a replay never pays twice');
  const again=reload(storage);assert.equal(again.jobs.deliver(job.receiverId).ok,false);assert.equal(again.gs.state.wallet,job.reward);
  assert.equal(eco.credit(job.reward,{eventId:`${job.id}:reward`}).code,'duplicate','the receipt blocks the same reward id');
  assert.ok(jobs.markers().every(m=>m.kind==='giver')&&jobs.markers().length>=8,'every ? is back at once');
  assert.equal(createGameState(storage).state.progress.jobs.completed,1);
});

test('delivery without the matching parcel never pays',()=>{
  const {jobs,gs}=setup();jobs.accept('tower-hill-plaza');gs.state.inventory.splice(0);
  const r=jobs.deliver(jobs.active().receiverId);assert.equal(r.ok,false);assert.equal(r.code,'no-cargo');assert.equal(gs.state.wallet,10,'unchanged');
});

test('cancel: removes only this parcel, pays nothing, no fee, no cooldown, offers return at once',()=>{
  const {jobs,gs}=setup();gs.state.inventory.push('soft-drink','ferry-ticket');
  jobs.accept('casa-loma-west');const wallet=gs.state.wallet;
  const r=jobs.cancel();assert.equal(r.ok,true);assert.equal(gs.state.wallet,wallet,'no payment and no penalty');
  assert.deepEqual(gs.state.inventory,['soft-drink','ferry-ticket'],'unrelated items untouched');assert.equal(jobs.active(),null);
  assert.ok(jobs.markers().length>=8,'available immediately');assert.equal(jobs.accept('casa-loma-west').ok,true,'no cooldown');
  assert.equal(jobs.cancel().ok,true);assert.equal(jobs.cancel().ok,false,'nothing to cancel');
});

test('reload, travel and recovery: the active job, parcel and waypoint come back; nothing pays or duplicates',()=>{
  const {jobs,gs,storage}=setup();jobs.accept('tower-hill-plaza');const id=jobs.active().id;
  let again=reload(storage);assert.equal(again.jobs.active().id,id);assert.equal(again.jobs.reconcile(),null);assert.equal(again.gs.itemCount(PARCEL),1);assert.ok(again.jobs.target());
  again.gs.removeItem(PARCEL);assert.match(again.jobs.reconcile(),/restored/);assert.equal(again.gs.itemCount(PARCEL),1);assert.equal(again.gs.state.wallet,10,'recovery never pays');
  again.gs.state.inventory.push(PARCEL);again.jobs.reconcile();assert.equal(again.gs.itemCount(PARCEL),1,'a duplicate parcel is trimmed');
  again.gs.state.inventory.splice(0);again.gs.state.inventory.push(...Array(30).fill('fixture-keepsake'));
  assert.match(again.jobs.reconcile(),/no room/);assert.equal(again.jobs.active(),null);
  const orphan=setup();orphan.gs.state.inventory.push(PARCEL);orphan.jobs.reconcile();assert.equal(orphan.gs.itemCount(PARCEL),0,'a parcel with no job is not kept');
  const stale=setup();stale.jobs.accept('tower-hill-plaza');stale.gs.state.progress.jobs.active.receiverId='ghost-point';
  assert.match(stale.jobs.reconcile(),/no longer available/);assert.equal(stale.gs.itemCount(PARCEL),0);assert.equal(stale.gs.state.wallet,10);
});

test('old saves without job state load clean',()=>{
  const storage=memory();storage.setItem('toronto-live-progress-v1',JSON.stringify({version:2,inventory:[],progress:{arrivals:{x:{}}}}));
  const {jobs,gs}=reload(storage);assert.equal(jobs.active(),null);assert.ok(jobs.markers().length>0);assert.equal(gs.state.progress.arrivals.x!==undefined,true);
});

test('travel and unloaded sectors: a point missing from the world is simply out of play',()=>{
  const {jobs}=setup({positions:Object.fromEntries(Object.entries(positions).filter(([id])=>id!=='casa-loma-west'))});
  assert.equal(jobs.offerFor('casa-loma-west'),null);
  assert.ok(jobs.markers().every(m=>m.pointId!=='casa-loma-west'));
  assert.ok(!jobs.eligible('tower-hill-plaza').some(e=>e.receiverId==='casa-loma-west'));
});

test('markers do not duplicate when the same state is rebuilt',()=>{
  const {jobs}=setup();const a=jobs.markers(),b=jobs.markers();assert.deepEqual(a,b);assert.equal(new Set(a.map(m=>m.pointId)).size,a.length);
});

test('job rewards use the one catalogue and the failure texts are English',()=>{
  assert.equal(PRICES.delivery,10);
  for(const f of Object.values(JOB_FAILURE))assert.match(f.message,/^[A-Z]/);
});
