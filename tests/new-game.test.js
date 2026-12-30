import test from 'node:test';import assert from 'node:assert/strict';
import {requestNewGame,consumeNewGameRequest,newGameUrl,newGameMarkup,NEW_GAME_REQUEST} from '../src/journey/new-game.js';
import {createGameState,SAVE_KEY,LEGACY_SAVE_KEY,LEGACY_MEMORY_KEY} from '../src/game-state.js';import {CHARACTER_KEY} from '../src/characters/selection-store.js';import {createJourney,JOURNEY_KEY} from '../src/journey/journey.js';
const store=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value)),removeItem:key=>data.delete(key)};};
const keys=[SAVE_KEY,LEGACY_SAVE_KEY,LEGACY_MEMORY_KEY,CHARACTER_KEY,JOURNEY_KEY];
function fixture(){const storage=store(),session=store();keys.forEach(k=>storage.setItem(k,'old'));storage.setItem('toronto-live-settings-v1','preferences');storage.setItem('access-cache','access');return {storage,session};}
test('only confirmed intent clears current/legacy saves, identity and character, once; preferences remain',()=>{
 const {storage,session}=fixture();assert.equal(consumeNewGameRequest(storage,{session}),false);assert(keys.every(k=>storage.getItem(k)==='old'));
 assert.equal(requestNewGame(storage,{session}),true);assert(keys.every(k=>storage.getItem(k)==='old'),'the active document still owns its autosave until navigation');
 assert.equal(consumeNewGameRequest(storage,{session}),true);assert(keys.every(k=>storage.getItem(k)===null));assert.equal(storage.getItem('toronto-live-settings-v1'),'preferences');assert.equal(storage.getItem('access-cache'),'access');assert.equal(session.getItem(NEW_GAME_REQUEST),null);
 storage.setItem(SAVE_KEY,'new progress');assert.equal(consumeNewGameRequest(storage,{session}),false);assert.equal(storage.getItem(SAVE_KEY),'new progress');
});
test('session storage failure falls back to a one-time local request; total failure never claims success',()=>{
 const {storage}=fixture(),blocked={setItem(){throw Error('blocked');},getItem(){return null;},removeItem(){throw Error('blocked');}};
 assert.equal(requestNewGame(storage,{session:blocked}),true);assert.equal(consumeNewGameRequest(storage,{session:blocked}),true);assert.equal(storage.getItem(NEW_GAME_REQUEST),null);assert.equal(requestNewGame(blocked,{session:blocked}),false);
});
test('failed clearing stops startup and retains the confirmed request for retry',()=>{
 const {storage,session}=fixture();requestNewGame(storage,{session});const blocked={...storage,removeItem(){throw Error('readonly');}};assert.throws(()=>consumeNewGameRequest(blocked,{session}),/Could not clear/);assert.ok(session.getItem(NEW_GAME_REQUEST));
});
test('navigation drops old test flags; warning exposes the recovery code or explains browser-only loss',()=>{
 assert.equal(newGameUrl('http://localhost:5174/toronto/?character=woman&wallet=999#old'),'http://localhost:5174/toronto/');
 const online=newGameMarkup({online:true,code:'23456789ABCD'});assert.match(online,/2345-6789-ABCD/);assert.match(online,/Without it, you may lose access/);assert.match(online,/data-new-game-copy/);assert.match(online,/data-new-game-cancel/);assert.match(online,/data-new-game-confirm/);
 const offline=newGameMarkup({online:false,code:null});assert.doesNotMatch(offline,/data-new-game-copy/);assert.match(offline,/only saved in this browser/);assert.match(offline,/there is no journey code/);
});

test('a stale tab cannot restore old progress or start another reset after New Game',async()=>{
 const storage=store(),session=store(),tab=createJourney({storage});
 await tab.start('First');
 const old=createGameState(tab.storage);old.unlockMemory('island');
 assert(requestNewGame(tab.storage,{session}));assert(consumeNewGameRequest(storage,{session}));
 const fresh=createJourney({storage});await fresh.start('Second');
 old.unlockMemory('square');
 assert.equal(old.save(),false);
 assert.equal(requestNewGame(tab.storage,{session}),false);
 assert.equal(fresh.name,'Second');assert.deepEqual(createGameState(fresh.storage).state.unlockedMemories,[]);
 await assert.rejects(tab.sync(),/another tab/);
});

test('a reset queued in one tab cannot erase a journey activated in the meantime',async()=>{
 const storage=store(),session=store();
 const first=createJourney({storage});await first.start('First');
 assert(requestNewGame(first.storage,{session}));
 // Another tab advances the generation independently.
 const independentSession=store();
 assert(requestNewGame(storage,{session:independentSession}));
 assert(consumeNewGameRequest(storage,{session:independentSession}));
 const next=createJourney({storage});await next.start('Second');
 createGameState(next.storage).unlockMemory('island');
 assert.equal(consumeNewGameRequest(storage,{session}),false);
 assert.deepEqual(createGameState(next.storage).state.unlockedMemories,['island']);
});
