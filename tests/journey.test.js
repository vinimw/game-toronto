import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CODE_ALPHABET,cleanName,createCode,formatCode,parseCode} from '../src/journey/journey-code.js';
import {hasProgress,mergeSaves} from '../src/journey/merge-saves.js';
import {createJourney,usableStorage} from '../src/journey/journey.js';
import {memoryProgress,playerStats} from '../src/journey/player-stats.js';
import {createAutosave} from '../src/journey/autosave.js';
import {cloudConfig} from '../src/journey/firebase-config.js';
import {savedCharacterChoice,saveCharacterChoice} from '../src/characters/selection-store.js';
import {createCityIntro} from '../src/tutorial/city-intro.js';
import {createTutorial,beginJourney} from '../src/tutorial/tutorial.js';
import {createGameState,readSave} from '../src/game-state.js';
import {createEconomy} from '../src/economy.js';
import {createJobs} from '../src/delivery-jobs.js';
import {freeSpot} from '../src/scene-manager.js';

const memory=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};};
// The behaviour of firestore.rules that matters here: a write is taken only one revision after the stored one.
function fakeCloud(){
  const docs=new Map(),cloud={docs,down:false,writes:0,reads:0,
    async read(code){cloud.reads++;if(cloud.down)throw new Error('offline');return structuredClone(docs.get(code)??null);},
    async write(code,journey){
      if(cloud.down)throw new Error('offline');
      if(journey.revision!==(docs.get(code)?.revision??0)+1)return false;
      cloud.writes++;docs.set(code,structuredClone(journey));return true;
    }};
  return cloud;
}
const device=cloud=>{const storage=memory();return {storage,journey:createJourney({storage,cloud}),
  play(work){const gs=createGameState(storage);work(gs);gs.save();},save:()=>readSave(storage).saved};};

test('codes are long, unbiased, readable and forgiving to type',()=>{
  const codes=new Set(Array.from({length:500},()=>createCode()));
  assert.equal(codes.size,500);
  for(const code of codes){assert.match(code,/^[2-9A-HJKMNP-Z]{12}$/);assert.equal(parseCode(formatCode(code).toLowerCase()),code);}
  assert.doesNotMatch(CODE_ALPHABET,/[01ILO]/);
  assert.equal(createCode(size=>new Uint8Array(size).map((_,i)=>i%2?255:0)),'2'.repeat(12)); // 255 would favour some letters: skipped
  for(const bad of ['','ABCD','ABCD-EFGH-JKL0','ABCD-EFGH-JKMNP',null])assert.equal(parseCode(bad),null);
  assert.match(readFileSync(new URL('../firestore.rules',import.meta.url),'utf8'),/\[2-9A-HJKMNP-Z\]\{12\}/);
});
test('names are trimmed and cut without breaking characters',()=>{
  assert.equal(cleanName('  Ana \n Maria '),'Ana Maria');assert.equal(cleanName('민지'),'민지');
  assert.equal(cleanName(' \u200b '),'');assert.equal([...cleanName('🍁'.repeat(40))].length,24);
});
test('development and an unconfigured project never reach the real cloud',()=>{
  const project={projectId:'p',apiKey:'k'};
  assert.deepEqual(cloudConfig({DEV:true},'192.168.0.9',project),{origin:'http://192.168.0.9:8085',projectId:'demo-toronto-live',apiKey:''});
  assert.equal(cloudConfig({PROD:true},'x',{projectId:'',apiKey:''}),null);
  assert.equal(cloudConfig({PROD:true},'x',project).origin,'https://firestore.googleapis.com');
  assert.equal(cloudConfig({PROD:true,VITE_FIRESTORE_EMULATOR:'127.0.0.1:8085'},'x',project).projectId,'demo-toronto-live');
});
test('a save has a date that is not content: reading and saving again writes nothing',()=>{
  const storage=memory();let t=100;
  const gs=createGameState(storage,{now:()=>t});gs.save();
  const raw=storage.getItem('toronto-live-progress-v1');assert.equal(JSON.parse(raw).savedAt,100);
  t=200;createGameState(storage,{now:()=>t}).save();assert.equal(storage.getItem('toronto-live-progress-v1'),raw);
});

test('a journey continues on another device with its code',async()=>{
  const cloud=fakeCloud(),phone=device(cloud),laptop=device(cloud);
  assert.equal((await phone.journey.start('  ')).ok,false);
  assert.equal((await phone.journey.start('Ana')).ok,true);
  phone.play(gs=>{gs.unlockMemory('home-bed');gs.state.wallet=42;gs.state.progress.location={region:'toronto',x:5,z:6,yaw:1};});
  assert.equal(await phone.journey.sync(),'saved');assert.equal(await phone.journey.sync(),'same');assert.equal(cloud.writes,1);
  assert.equal((await laptop.journey.adopt('ABCD-EFGH-JKMN')).ok,false); // nobody's code
  assert.equal((await laptop.journey.adopt(formatCode(phone.journey.code))).ok,true);
  assert.equal(laptop.journey.name,'Ana');
  assert.equal(laptop.save().wallet,42);assert.deepEqual(laptop.save().progress.location,{region:'toronto',x:5,z:6,yaw:1});
  // And back: the phone was closed clean, so it takes what the laptop did, spending included.
  laptop.play(gs=>{gs.state.wallet=2;gs.markArrival('cn-tower');});
  assert.equal(await laptop.journey.sync(),'saved');
  assert.equal(await phone.journey.sync({pull:true}),'updated');
  assert.equal(phone.save().wallet,2);assert.ok(phone.save().progress.arrivals['cn-tower']);
});
test('a code typed in the name field opens its journey, never an empty one named after it',async()=>{
  const cloud=fakeCloud(),phone=device(cloud),laptop=device(cloud);
  await phone.journey.start('Ana');phone.play(gs=>gs.unlockMemory('home-bed'));await phone.journey.sync();
  const typed=formatCode(phone.journey.code).toLowerCase();
  assert.deepEqual(await laptop.journey.start(typed),{ok:true,continued:true});
  assert.equal(laptop.journey.name,'Ana');assert.equal(laptop.journey.code,phone.journey.code);assert.deepEqual(laptop.save().unlockedMemories,['home-bed']);
  const other=device(cloud);assert.equal((await other.journey.start('2345-6789-ABCD')).ok,false);assert.equal(other.journey.name,null);
  assert.equal((await other.journey.start('Bartbrentham')).ok,true);assert.equal(other.journey.name,'Bartbrentham'); // a name can look like a code
});
test('discoveries merge across devices while concurrent wallet and bag changes use the accepted cloud copy',async()=>{
  const cloud=fakeCloud(),phone=device(cloud),laptop=device(cloud);
  await phone.journey.start('Ana');await phone.journey.sync();await laptop.journey.adopt(phone.journey.code);
  phone.play(gs=>{gs.unlockMemory('home-bed');gs.state.wallet=30;});
  laptop.play(gs=>{gs.unlockMemory('home-balcony');gs.addItem('soft-drink');});
  assert.equal(await phone.journey.sync(),'saved');
  assert.equal(await laptop.journey.sync(),'updated');
  assert.equal(await phone.journey.sync({pull:true}),'updated');
  for(const {save} of [phone,laptop]){
    assert.deepEqual(save().unlockedMemories.toSorted(),['home-balcony','home-bed']);
    assert.equal(save().wallet,30);assert.deepEqual(save().inventory,[]);
  }
});
test('without connection the browser save stays and goes out later',async()=>{
  const cloud=fakeCloud(),phone=device(cloud);await phone.journey.start('Ana');
  cloud.down=true;phone.play(gs=>gs.unlockMemory('home-bed'));
  await assert.rejects(phone.journey.sync());
  assert.deepEqual(phone.save().unlockedMemories,['home-bed']);
  assert.equal((await phone.journey.start('Bia')).ok,false);assert.equal(phone.journey.name,'Ana'); // never dropped before it is safe
  cloud.down=false;assert.equal(await phone.journey.sync(),'saved');
});
test('a lost answer or a deleted document repairs itself',async()=>{
  const cloud=fakeCloud(),phone=device(cloud);await phone.journey.start('Ana');
  const write=cloud.write;cloud.write=async(...args)=>{await write(...args);cloud.write=write;throw new Error('lost');};
  phone.play(gs=>gs.unlockMemory('home-bed'));
  await assert.rejects(phone.journey.sync());
  await phone.journey.sync();assert.equal(await phone.journey.sync(),'same');
  cloud.docs.clear();phone.play(gs=>gs.unlockMemory('home-balcony'));
  assert.equal(await phone.journey.sync(),'saved');assert.equal(cloud.docs.get(phone.journey.code).revision,1);
});
test('a new name discards anonymous browser progress; explicit code opens only that journey',async()=>{
  const cloud=fakeCloud(),phone=device(cloud),laptop=device(cloud);
  phone.play(gs=>{gs.unlockMemory('home-bed');gs.state.wallet=95;gs.state.inventory.push('parcel');gs.state.progress={tutorial:{step:11},cityIntro:{status:'completed'},location:{region:'toronto',x:10,z:20,yaw:1}};});
  saveCharacterChoice(phone.storage,'woman');phone.storage.setItem('toronto-live-settings-v1','kept');
  await phone.journey.start('Ana');assert.equal(savedCharacterChoice(phone.storage),null);assert.equal(phone.storage.getItem('toronto-live-settings-v1'),'kept');
  let gs=createGameState(phone.storage);assert.deepEqual(gs.state.unlockedMemories,[]);assert.deepEqual(gs.state.inventory,[]);assert.deepEqual(gs.state.progress,{});assert.equal(phone.journey.fresh,true);
  const intro=createCityIntro({progress:()=>gs.state.progress,save:gs.save}),tutorial=createTutorial({progress:()=>gs.state.progress,save:gs.save});
  if(phone.journey.fresh&&tutorial.isNewPlayer(gs.state))intro.enroll();beginJourney(tutorial,gs.state);phone.journey.markStarted();
  assert.equal(gs.state.wallet,0);assert.equal(intro.phase(),'offer');assert.equal(intro.enrolled(),true);assert.equal(phone.journey.fresh,false);
  phone.play(s=>s.unlockMemory('ec-english'));await phone.journey.sync();
  laptop.play(s=>{s.unlockMemory('kushi');s.state.wallet=999;});await laptop.journey.adopt(phone.journey.code);
  assert.deepEqual(laptop.save().unlockedMemories,['ec-english']);assert.equal(laptop.save().wallet,0);
  const ana=laptop.journey.code;await laptop.journey.start('Bia');assert.notEqual(laptop.journey.code,ana);assert.equal(hasProgress(laptop.save()),false);
  await laptop.journey.adopt(ana);assert.deepEqual(laptop.save().unlockedMemories,['ec-english']);
});
test('starting over resets an attached live state too, and the fresh marker survives reload until home starts',async()=>{
 const cloud=fakeCloud(),d=device(cloud);await d.journey.start('First');const gs=createGameState(d.storage);gs.unlockMemory('kushi');gs.state.wallet=50;gs.save();d.journey.attach({read:gs.snapshot,replace:gs.replace});
 const old=d.journey.code;assert.equal((await d.journey.start('Second')).ok,true);assert.deepEqual(gs.state.unlockedMemories,[]);assert.deepEqual(gs.state.progress,{});assert.equal(cloud.docs.get(old).save.unlockedMemories[0],'kushi');
 const reopened=createJourney({storage:d.storage,cloud});assert.equal(reopened.fresh,true);reopened.markStarted();assert.equal(createJourney({storage:d.storage,cloud}).fresh,false);
});
test('without a cloud there is a name, no code, and the journey cannot be replaced',async()=>{
  const {journey}=device(null);
  assert.equal((await journey.start('Ana')).ok,true);assert.equal(journey.code,null);assert.equal(await journey.sync(),'off');
  assert.equal((await journey.start('Bia')).ok,false);
});
test('blocked storage still gives a journey for this visit',()=>{
  const storage=usableStorage(()=>{throw new Error('blocked');});storage.setItem('a',1);assert.equal(storage.getItem('a'),'1');
});

test('merging keeps an open job payable when its number was already paid on the other device',()=>{
  const positions={a:[0,0],b:[300,0]},points=[{id:'a',name:'A',district:'X',giver:true},{id:'b',name:'B',district:'X'}],routes={a:{b:300}};
  const open=()=>{const gs=createGameState(memory()),economy=createEconomy(gs);return {gs,economy,jobs:createJobs(gs,economy,{positions,points,routes,random:()=>.5})};};
  const paid=open(),busy=open();
  assert.ok(paid.jobs.accept('a').ok);assert.ok(paid.jobs.deliver('b').ok);assert.ok(busy.jobs.accept('a').ok);
  const joined=open();joined.gs.replace(mergeSaves(busy.gs.snapshot(),paid.gs.snapshot(),{prefer:'local'}));
  joined.jobs.reconcile();
  assert.equal(joined.gs.state.wallet,20);assert.equal(joined.gs.itemCount('delivery-parcel'),1);
  assert.ok(joined.jobs.deliver('b').ok);assert.equal(joined.gs.state.wallet,30);assert.equal(joined.gs.state.progress.jobs.completed,2);
});
test('merging takes the place and effects of the save played last and the first date of each arrival',()=>{
  const older={savedAt:1,wallet:50,progress:{location:{region:'high-park'},effects:{x:1},arrivals:{a:{firstArrivedAt:'2026-01-01'}}}};
  const newer={savedAt:2,wallet:5,progress:{location:{region:'toronto'},arrivals:{a:{firstArrivedAt:'2026-02-01'},b:{firstArrivedAt:'2026-02-02'}}}};
  for(const joined of [mergeSaves(older,newer),mergeSaves(newer,older,{economyBase:{wallet:50,inventory:[],ferryTicket:null}})]){
    assert.equal(joined.progress.location.region,'toronto');assert.equal(joined.progress.effects,undefined);assert.equal(joined.wallet,5);
    assert.equal(joined.progress.arrivals.a.firstArrivedAt,'2026-01-01');assert.ok(joined.progress.arrivals.b);
  }
});

test('autosave: browser at every tick, cloud every two minutes or after a milestone, nothing when nothing changed',async()=>{
  const cloud=fakeCloud(),{storage,journey}=device(cloud);await journey.start('Ana');
  let t=0,x=0;const notes=[],gameState=createGameState(storage);
  journey.attach({read:gameState.snapshot,replace:gameState.replace});
  const autosave=createAutosave({gameState,journey,now:()=>t,place:()=>({region:'toronto',x,z:0,yaw:0}),notice:kind=>notes.push(kind)});
  const run=async seconds=>{for(let i=0;i<seconds;i+=5){t+=5000;await autosave.tick();}};
  x=9;await run(5);assert.equal(readSave(storage).saved.progress.location.x,9);assert.equal(cloud.writes,0);
  await run(115);assert.equal(cloud.writes,1);
  const played=gameState.state.progress.playSeconds;await run(600);assert.equal(cloud.writes,1); // standing still
  assert.equal(gameState.state.progress.playSeconds,played);
  gameState.unlockMemory('home-bed');await run(10);assert.equal(cloud.writes,2);assert.deepEqual(notes,['saved','saved']);
  cloud.down=true;x=10;await run(360);assert.deepEqual(notes.slice(2),['offline']);
  cloud.down=false;await autosave.reconnect();assert.equal(cloud.writes,3);
  x=11;await autosave.leave();assert.equal(cloud.writes,4);
  // Money and the bag count too, and so does going to another window.
  gameState.state.wallet-=3;await run(10);assert.equal(cloud.writes,5);
  gameState.addItem('soft-drink');await run(10);assert.equal(cloud.writes,6);
  gameState.state.progress.effects={'drink-boost':{expiresAt:900,startedAt:600}};await run(10);assert.equal(cloud.writes,7); // free coffee at home
  delete gameState.state.progress.effects['drink-boost'];await run(10);assert.equal(cloud.writes,7); // it ran out
  x=12;await autosave.lookAway();assert.equal(cloud.writes,8);await autosave.lookAway();assert.equal(cloud.writes,8);
  t+=90_000;const reads=cloud.reads;await autosave.comeBack();assert.equal(cloud.reads,reads+1);
});
test('stats: percentage, deliveries, money and the latest activities come from the save',()=>{
  const memories=[{id:'a'},{id:'b'},{id:'c'}];
  assert.deepEqual(memoryProgress({unlockedMemories:['a','gone']},memories),{found:1,total:3,percent:33});
  assert.deepEqual(memoryProgress(null,[]),{found:0,total:0,percent:0});
  const stats=playerStats({savedAt:9000,wallet:25,unlockedMemories:['a'],memoryDates:{a:new Date(5000).toISOString()},progress:{playSeconds:60,
    arrivals:{tower:{firstArrivedAt:new Date(2000).toISOString()}},jobs:{completed:1,receipts:{'job-1':{receiverId:'cafe',amount:10,at:new Date(7000).toISOString()}}},
    economy:{receipts:{x:{kind:'purchase',productId:'coffee',amount:3,at:6000},y:{kind:'credit',amount:10,at:7000}}}}},memories);
  assert.deepEqual(stats.activities.map(a=>[a.type,a.id,a.at,a.amount]),[['job','cafe',7000,10],['purchase','coffee',6000,3],['memory','a',5000,undefined],['place','tower',2000,undefined]]);
  assert.deepEqual({...stats,activities:0},{memoriesFound:1,memoriesTotal:3,memoriesPercent:33,placesFound:1,jobsDone:1,money:25,playSeconds:60,lastPlayedAt:9000,activities:0});
  assert.deepEqual(playerStats(null,memories).activities,[]);
});
test('a saved place that no longer fits moves to the closest free spot, or gives up',()=>{
  assert.deepEqual(freeSpot([0,0],()=>true),[0,0]);
  const [x,z]=freeSpot([0,0],(a,b)=>Math.hypot(a,b)>2);assert.ok(Math.hypot(x,z)<=3);
  assert.equal(freeSpot([0,0],()=>false),null);
});

test('a failed local write retries identical progress when storage becomes available',()=>{
  const stored=memory();let blocked=false;
  const gs=createGameState({...stored,setItem(key,value){
    if(blocked)throw Error('Storage temporarily unavailable');
    stored.setItem(key,value);
  }});
  gs.save();
  blocked=true;gs.unlockMemory('island');
  assert.deepEqual(readSave(stored).saved.unlockedMemories,[]);
  blocked=false;assert.equal(gs.save(),true);
  assert.deepEqual(readSave(stored).saved.unlockedMemories,['island']);
});

test('a remote spend and consumed ticket survive local progress and a stale wallet',async()=>{
  const cloud=fakeCloud(),phone=device(cloud),laptop=device(cloud);
  await phone.journey.start('Ana');phone.play(gs=>gs.addItem('ferry-ticket'));await phone.journey.sync();
  await laptop.journey.adopt(phone.journey.code);
  phone.play(gs=>{gs.state.wallet=2;gs.removeItem('ferry-ticket');});
  laptop.play(gs=>{gs.unlockMemory('island');gs.state.progress.location={region:'toronto',x:5,z:6,yaw:1};});
  await phone.journey.sync();await laptop.journey.sync();
  assert.equal(laptop.save().wallet,2);assert.deepEqual(laptop.save().inventory,[]);
  assert.deepEqual(laptop.save().unlockedMemories,['island']);
});

test('after a lost cloud reply, later spending still uses the acknowledged purchase as its base',async()=>{
  const cloud=fakeCloud(),d=device(cloud);await d.journey.start('Ana');await d.journey.sync();
  const write=cloud.write;cloud.write=async(...args)=>{await write(...args);cloud.write=write;throw Error('Lost reply');};
  d.play(gs=>{gs.state.wallet=8;gs.addItem('ferry-ticket');});await assert.rejects(d.journey.sync());
  d.play(gs=>gs.removeItem('ferry-ticket'));await d.journey.sync();
  assert.deepEqual(cloud.docs.get(d.journey.code).save.inventory,[]);
  assert.equal(d.save().wallet,8);
});

test('a startup pull that finishes after its deadline leaves the live game alone',async()=>{
  const cloud=fakeCloud(),d=device(cloud);await d.journey.start('Ana');await d.journey.sync();
  let resolveRead;
  cloud.read=()=>new Promise(resolve=>{resolveRead=resolve;});
  let allowed=true;
  const pull=d.journey.sync({pull:true,acceptPull:()=>allowed});
  const gs=createGameState(d.journey.storage);
  d.journey.attach({read:gs.snapshot,replace:gs.replace});
  allowed=false;
  resolveRead({revision:2,name:'Ana',save:{version:3,wallet:2}});
  assert.equal(await pull,'same');assert.equal(gs.state.wallet,10);
});

test('New Game flush stamps and persists the current location before awaiting cloud backup',async()=>{
  const cloud=fakeCloud(),d=device(cloud);await d.journey.start('Ana');
  const gs=createGameState(d.journey.storage);d.journey.attach({read:gs.snapshot,replace:gs.replace});
  const location={region:'toronto',x:5,z:6,yaw:1};
  const autosave=createAutosave({gameState:gs,journey:d.journey,place:()=>location});
  gs.unlockMemory('island');cloud.down=true;
  assert.equal(await autosave.flush(),'offline');
  assert.deepEqual(d.save().progress.location,location);
  cloud.down=false;assert.equal(await autosave.flush(),'saved');
  assert.deepEqual(cloud.docs.get(d.journey.code).save.unlockedMemories,['island']);
  autosave.pause();
  assert.equal(autosave.leave(),null);
});
