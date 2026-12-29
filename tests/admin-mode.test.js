import test from 'node:test';
import assert from 'node:assert/strict';
import {ADMIN_CODE,createCodeWatcher,nearestStreet,standingCandidates} from '../src/admin-mode.js';
import {FLAGS,createSettings} from '../src/settings.js';
import {albumMarkup} from '../src/memory-album.js';

test('the code fires once, after the exact keys, whatever came before', () => {
  let hits=0;const feed=createCodeWatcher(ADMIN_CODE,()=>hits++);
  for(const k of 'wwq1w2e3')feed(k);
  assert.equal(hits,1);
  for(const k of 'q1w2e')feed(k);feed('x');feed('3');assert.equal(hits,1);
  for(const k of 'Q1W2E3')feed(k);assert.equal(hits,2);
});

test('nearestStreet snaps to the closest drivable street and skips footways', () => {
  const roads=[{name:'Main St',highway:'primary',points:[[0,0],[100,0]]},{name:'Path',highway:'footway',walk:true,points:[[50,10],[50,40]]}];
  const found=nearestStreet(roads,[50,30]);
  assert.equal(found.name,'Main St');assert.deepEqual(found.point.map(Math.round),[50,0]);assert.equal(Math.round(found.distance),30);
  assert.equal(nearestStreet([],[0,0]),null);
  assert.equal(nearestStreet(roads,[50,5000]),null);
});

test('standing candidates start at the street point and widen', () => {
  const list=standingCandidates([10,20]);
  assert.deepEqual(list[0],[10,20]);assert.ok(list.length>10);
});

test('admin mode is off by default and hidden until the code is typed', () => {
  assert.equal(FLAGS.admin.default,false);assert.equal(FLAGS.admin.hidden,true);
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const s=createSettings(storage);assert.equal(s.get('adminUnlocked'),false);
  s.set('adminUnlocked',true);s.set('admin',true);
  const again=createSettings(storage);assert.equal(again.get('adminUnlocked'),true);assert.equal(again.get('admin'),true);
});

test('the album makes a locked memory tappable only in admin mode', () => {
  const memories=[{id:'a',number:1,title:'A',kind:'photo'}];
  const state={unlockedMemories:[],memoryDates:{}};
  assert.ok(!albumMarkup(memories,state).includes('data-admin-unlock'));
  assert.ok(albumMarkup(memories,state,{admin:true}).includes('data-admin-unlock="a"'));
});

test('an unlocked memory can be locked again in admin mode', async () => {
  const {createGameState}=await import('../src/game-state.js');
  const game=createGameState(null);
  game.unlockMemory('a');assert.ok(game.state.unlockedMemories.includes('a'));
  assert.equal(game.lockMemory('a'),true);
  assert.ok(!game.state.unlockedMemories.includes('a')&&!game.state.discoveredMemories.includes('a')&&!game.state.memoryDates.a);
  assert.equal(game.lockMemory('a'),false);
  const memories=[{id:'a',number:1,title:'A',kind:'photo'}];
  const open={unlockedMemories:['a'],memoryDates:{}};
  assert.ok(albumMarkup(memories,open,{admin:true,selected:'a'}).includes('data-admin-lock="a"'));
  assert.ok(!albumMarkup(memories,open,{selected:'a'}).includes('data-admin-lock'));
});

test('test settings require the unlocked admin switch to be on; old snow preferences do not grant access', async()=>{
  const {adminEnabled,visibleFlags,SETTINGS_KEY}=await import('../src/settings.js');
  const map=new Map([[SETTINGS_KEY,JSON.stringify({version:2,admin:false,adminUnlocked:true,snow:true,metroAllStations:false})]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const settings=createSettings(storage),names=()=>visibleFlags(settings).map(([key])=>key);
  assert.equal(adminEnabled(settings),false);assert.ok(names().includes('admin'));assert.ok(!names().includes('snow'));assert.equal(settings.set('snow',false),false);
  assert.equal(settings.get('metroAllStations'),undefined);assert.equal(settings.set('metroAllStations',false),false);
  settings.set('admin',true);assert.equal(adminEnabled(settings),true);assert.ok(names().includes('snow'));assert.equal(settings.set('snow',false),true);
  settings.set('admin',false);assert.equal(adminEnabled(settings),false);assert.ok(!names().includes('snow'));assert.equal(settings.set('snow',true),false);
  assert.ok(!('metroAllStations' in JSON.parse(map.get(SETTINGS_KEY))),'obsolete subway preference is not saved again');
  const locked=createSettings(null);assert.equal(locked.set('admin',true),false);assert.equal(adminEnabled(locked),false);assert.ok(!visibleFlags(locked).some(([key])=>['admin','snow'].includes(key)));
});
