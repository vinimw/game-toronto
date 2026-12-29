import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SECOND_HOME_MEMORY} from '../src/second-home-memory.js';
import {line5Entrance,line5Anchors} from '../src/line-5-condos.js';
import {memories,MEMORY_ID,ALBUM_SLOTS,resolveMemoryPoints,nearbyMemory,rarityOf} from '../src/memories.js';
import {createGameState} from '../src/game-state.js';
import {albumSlots} from '../src/memory-album.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {hasAura} from '../src/memory-aura.js';
import {memoryMarkup,ENTRANCE_MS} from '../src/memory-ui.js';
import {HINTS} from '../src/hints/hint-list.js';
const memory=memories.find(m=>m.id==='second-home');
const data=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url))),landmark=data.landmarks.find(l=>l.id==='line-5-condos');
test('30 uses the existing Line 5 lobby point and is within reach of the existing safe spawn',()=>{
 assert.deepEqual(SECOND_HOME_MEMORY,line5Entrance(landmark).point);
 const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true),spawn=line5Anchors(data.landmarks).find(a=>a.id==='line-5-condos:entrance');
 assert.equal(nearbyMemory(points,spawn.position).memory.id,memory.id);assert.equal(nearbyMemory(points,SECOND_HOME_MEMORY).memory.id,memory.id);
 assert.equal(memory.radius,4);assert.equal(memory.trigger,undefined);assert.equal(memory.timeWindow,undefined);assert.equal(hasAura(memory),false);assert.notEqual(memory.visual,'glow','the landmark already supplies its marker');
});
test('a save that already visited Line 5 can still collect memory 30 exactly once and keep it after reload',()=>{
 const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},gs=createGameState(store);
 gs.markArrival('line-5-condos');gs.unlockMemory(MEMORY_ID);assert.equal(gs.unlockMemory(memory.id),true);assert.equal(gs.unlockMemory(memory.id),false);
 const restored=createGameState(store);assert.ok(restored.hasArrived('line-5-condos'));assert.deepEqual(restored.state.unlockedMemories,[MEMORY_ID,memory.id]);
});
test('rare personal slot 30 and demo slot 31 preserve all owner numbers and existing save IDs',()=>{
 assert.equal(memory.number,30);assert.equal(rarityOf(memory),'rare');assert.equal(ALBUM_SLOTS,31);assert.equal(memories.find(m=>m.id===MEMORY_ID).number,31);
 assert.equal(new Set(memories.map(m=>m.number)).size,31);assert.equal(albumSlots(memories)[29].id,memory.id);assert.equal(albumSlots(memories)[30].id,MEMORY_ID);
 assert.equal(HINTS.find(h=>h.memory===memory.id).go.anchor,'line-5-condos:entrance');
});
test('second-home has private art, three independently moving photos and localized rare entrance',()=>{
 assert.deepEqual(MOTION_LAYERS['second-home'].slice(0,3),['home-photo','kitchen-photo','gym-photo']);
 for(const name of ['scene','illustration',...MOTION_LAYERS['second-home']])assert.ok(LOCKED_FILES.includes(`assets/memories/second-home-${name}.webp`));assert.ok(LOCKED_FILES.includes('assets/memories/album/second-home.webp'));
 const definition={...memory,texts:Object.fromEntries(['en','pt-BR','ko'].map(code=>[code,{title:`Our home ${code}`,paragraphs:['One','Two','Three'],imageAlt:'Three photos',label:'OUR HOME'}]))};
 for(const language of ['en','pt-BR','ko']){const html=memoryMarkup(definition,true,{language,entrance:true});assert.match(html,/data-rarity="rare"/);assert.match(html,/postcard-entering/);assert.match(html,/postcard-motion-home-photo/);assert.match(html,/second-home-spark/);assert.equal((html.match(/data-memory-language=/g)||[]).length,3);}
 assert.equal(ENTRANCE_MS.rare,4100);
});
