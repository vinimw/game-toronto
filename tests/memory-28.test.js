import test from 'node:test';
import assert from 'node:assert/strict';
import {SQUARE_MEMORY,squareMemoryAnchors} from '../src/square-memory.js';
import {memories,MEMORY_ID,ALBUM_SLOTS,nearbyMemory,resolveMemoryPoints,localizeMemory} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {memoryMarkup,ENTRANCE_MS} from '../src/memory-ui.js';
import {hasAura} from '../src/memory-aura.js';
import {spawnPoint} from '../src/spawn-link.js';
import {albumSlots} from '../src/memory-album.js';
import {createGameState} from '../src/game-state.js';
import {HINTS} from '../src/hints/hint-list.js';
const memory=memories.find(m=>m.id==='square');

test('28 opens at the exact screenshot position, not at an estimated nearby bench',()=>{
  assert.deepEqual(SQUARE_MEMORY,[4244,-3958]);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,SQUARE_MEMORY).memory.id,'square');
  assert.ok(!memory.trigger,'the player opens it at the point, no sitting or purchase required');
  assert.equal(memory.radius,4);assert.ok(hasAura(memory));
  const [near,far]=squareMemoryAnchors();
  assert.deepEqual(spawnPoint({},near.id).position,SQUARE_MEMORY);
  assert.equal(nearbyMemory(points,far.position),null);
  assert.equal(Math.hypot(...far.position.map((v,i)=>v-SQUARE_MEMORY[i])),30);
});

test('personal 28 and demo 31 have distinct slots; existing save IDs remain valid',()=>{
  assert.equal(memory.number,28);assert.equal(memory.rarity,'legendary');
  assert.equal(ALBUM_SLOTS,31);assert.equal(memories.find(m=>m.id===MEMORY_ID).number,31);
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length);
  const gs=createGameState({storage:null});
  gs.unlockMemory(MEMORY_ID);assert.ok(gs.state.unlockedMemories.includes(MEMORY_ID));
  assert.ok(!gs.state.unlockedMemories.includes(memory.id));
  gs.unlockMemory(memory.id);gs.unlockMemory(memory.id);
  assert.equal(gs.state.unlockedMemories.filter(id=>id===memory.id).length,1);
  const slots=albumSlots(memories);assert.equal(slots[27].id,memory.id);assert.equal(slots[30].id,MEMORY_ID);
});

test('the legendary scene has private assets, motion layers, languages and navigation hint',()=>{
  assert.equal(memory.scene,'square');assert.equal(memory.motion,'square');
  for(const name of ['scene','illustration',...MOTION_LAYERS.square])assert.ok(LOCKED_FILES.includes(`assets/memories/square-${name}.webp`));
  assert.ok(LOCKED_FILES.includes('assets/memories/album/square.webp'));
  const definition={...memory,texts:Object.fromEntries(['en','pt-BR','ko'].map(code=>[code,{title:`Title ${code}`,paragraphs:['First paragraph','Second paragraph','Third paragraph'],label:'OUR SPOT',imageAlt:'A bench at sunset'}]))};
  for(const lang of ['en','pt-BR','ko']){
    const html=memoryMarkup(localizeMemory(definition,lang),true,{language:lang,entrance:true,preview:true});
    assert.match(html,/data-rarity="legendary"/);assert.match(html,/class="legendary-seed"/);assert.match(html,/class="legendary-orbit"/);assert.match(html,/class="legendary-wave"/);assert.match(html,/postcard-entering/);assert.ok(html.includes(`lang="${lang}"`));
    assert.equal((html.match(/data-memory-language=/g)||[]).length,3);
    assert.match(html,/postcard-motion-lamplight/);assert.match(html,/postcard-motion-leaves/);
    assert.equal((html.match(/class="square-maple-track"/g)||[]).length,12);
    assert.match(html,/class="square-clouds"><img data-memory-picture=/,'clouds use the existing private scene pixels');
    assert.doesNotMatch(memoryMarkup({...definition,scene:'island'},false),/square-weather/,'weather belongs only to this scene');
  }
  for(const rarity of ['normal','rare'])assert.doesNotMatch(memoryMarkup({...definition,rarity},true,{entrance:true}),/class="legendary-(?:seed|orbit|wave)/);
  assert.equal(ENTRANCE_MS.legendary,5400,'the existing audio and skip timing stay in sync');
  assert.deepEqual(HINTS.find(h=>h.memory==='square').go.at,SQUARE_MEMORY);
});
