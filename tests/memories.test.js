import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {createGameState} from '../src/game-state.js';
import {ALBUM_SLOTS,RARITIES,localizeMemory,memories,rarityOf,nearbyMemory,resolveMemoryPoints,MEMORY_ID} from '../src/memories.js';
import {ENTRANCE_MS,memoryMarkup} from '../src/memory-ui.js';
import {albumMarkup,albumProgress,albumSlots} from '../src/memory-album.js';
import {LANGUAGES,MEMORY_TEXTS} from '../src/memory-texts.js';
import {createSettings} from '../src/settings.js';
import {nearestOnPath} from '../src/geo.js';
import {prepareHighParkMap} from '../src/map-loader.js';
import {buildWorld} from '../src/world.js';

test('location uses the OSM footway by the Nature Centre and matches its scene marker',async()=>{
  const data=JSON.parse(await readFile(new URL('../public/data/high-park.osm.json',import.meta.url)));
  const world=prepareHighParkMap(data);
  const scene=new THREE.Scene();scene.name='region:high-park';
  const stats=buildWorld(scene,world);
  assert.equal(stats.memoryPoints.length,1);
  const [point]=stats.memoryPoints,[x,z]=point.position;
  assert.ok(stats.canWalk(x,z));
  assert.ok(Math.hypot(x-93.23,z-102.6)<.01);
  assert.equal(nearestOnPath(point.position,world.features,f=>f.osmId===point.memory.anchor.pathId).dist,0);
  assert.deepEqual(scene.getObjectByName('memory:'+MEMORY_ID).position.toArray(),[x,0,z]);
  assert.equal(nearbyMemory(stats.memoryPoints,[x+point.memory.radius+.01,z]),null);
  assert.equal(nearbyMemory(stats.memoryPoints,[x+point.memory.radius-.01,z]),point);
  assert.deepEqual(resolveMemoryPoints('toronto',world,stats.canWalk),[]);
  assert.deepEqual(resolveMemoryPoints('high-park',{...world,features:[]},stats.canWalk),[]);
});

test('migration, discovery and explicit unlock persist once without duplicating entries',()=>{
  const key='toronto-live-progress-v1';
  let writes=0;
  const values=new Map([[key,JSON.stringify({unlockedMemories:['older','older',null],inventory:['item'],progress:{task:1}})]]);
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>{writes++;values.set(key,value);}};
  const game=createGameState(storage);
  assert.deepEqual(game.state.discoveredMemories,['older']);
  assert.equal(game.discoverMemory(MEMORY_ID),true);
  assert.equal(game.discoverMemory(MEMORY_ID),false);
  assert.ok(!game.state.unlockedMemories.includes(MEMORY_ID));
  assert.deepEqual(createGameState(storage).state,game.state);
  assert.equal(game.unlockMemory(MEMORY_ID),true);
  assert.equal(game.unlockMemory(MEMORY_ID),false);
  game.save();
  assert.equal(writes,2);
  assert.equal(JSON.parse(values.get(key)).version,3);
  assert.deepEqual(createGameState(storage).state,game.state);
  assert.deepEqual(game.state.inventory,['item']);
  assert.deepEqual(game.state.progress,{task:1});
});

test('progress saved under the previous project name migrates to the new key and never overrides it',()=>{
  const legacy='game-love-progress-v1',current='toronto-live-progress-v1';
  const legacyRaw=JSON.stringify({version:2,discoveredMemories:[MEMORY_ID],unlockedMemories:[MEMORY_ID],inventory:['item'],progress:{task:1}});
  const values=new Map([[legacy,legacyRaw]]);
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const game=createGameState(storage);
  assert.deepEqual(game.state.unlockedMemories,[MEMORY_ID]);
  assert.deepEqual(game.state.inventory,['item']);
  assert.deepEqual(game.state.progress,{task:1});
  assert.equal(values.has(current),false);
  game.save();
  assert.equal(JSON.parse(values.get(current)).version,3);
  assert.equal(values.get(legacy),legacyRaw,'legacy key is read-only');
  values.set(current,JSON.stringify({version:2,discoveredMemories:[],unlockedMemories:[],inventory:['new'],progress:{}}));
  assert.deepEqual(createGameState(storage).state.inventory,['new']);
});

const save=(...ids)=>({discoveredMemories:ids,unlockedMemories:ids,memoryDates:{}});
const tile=(html,number)=>html.match(/<ol[^]*<\/ol>/)[0].match(/<li[^]*?<\/li>/g)[number-1];

test('album hides locked content and supports configured images and illustration fallback',()=>{
  const [definition]=memories;
  const memory={...definition,title:'Título secreto',narrative:'Trecho <privado>',description:'Resumo fictício',cover:{src:'/memories/demo.jpg'},image:{src:'/memories/demo.jpg',alt:'Uma árvore'}};
  const locked=albumMarkup([memory],{...save(),discoveredMemories:[memory.id]},{selected:memory.id});
  for(const value of ['secreto','Trecho','Resumo','High Park','demo.jpg',memory.id,'data-open-memory','data-rarity'])assert.ok(!locked.includes(value),value);
  assert.match(locked,/No memories yet/);
  const unlocked=albumMarkup([memory],save(memory.id),{selected:memory.id});
  assert.match(unlocked,/data-open-memory/);
  assert.match(unlocked,/demo\.jpg/);
  assert.match(memoryMarkup(memory,true),/Trecho &lt;privado&gt;/);
  assert.match(memoryMarkup(memory,true),/alt="Uma árvore"/);
  assert.match(memoryMarkup({...memory,image:null},false),/memory-art/);
  assert.doesNotMatch(memoryMarkup({...memory,image:{src:'//external.invalid/photo.jpg'}},false),/<img/);
});

const bed=memories.find(m=>m.id==='home-bed');

test('the bed memory is a postcard in real text, in English by default and in each of its languages',()=>{
  for(const code of Object.keys(LANGUAGES)){
    const html=memoryMarkup(bed,false,{language:code}),words=MEMORY_TEXTS['home-bed'][code];
    assert.equal(words.paragraphs.length,4,code);
    for(const part of [words.label,words.title,...words.paragraphs])assert.ok(html.includes(part),code+': '+part);
    assert.match(html,new RegExp(`class="postcard" lang="${code}"`));
    assert.match(html,new RegExp(`data-memory-language="${code}" aria-pressed="true"`));
    assert.equal(html.match(/aria-pressed="true"/g).length,1);
  }
  assert.ok(memoryMarkup(bed,false).includes('Our place in the world'));
  assert.equal(localizeMemory(bed,'fr').language,'en');
  assert.match(albumMarkup([bed],save(bed.id),{language:'ko',selected:bed.id}),/<h3 lang="ko">세상 속/);
});

test('a plain memory with translations also gets the language buttons; one without does not',()=>{
  const plain={...bed,style:undefined,image:null};
  assert.match(memoryMarkup(plain,false,{language:'pt-BR'}),/Nosso lugar no mundo[^]*data-memory-language="ko"/);
  assert.doesNotMatch(memoryMarkup(memories[0],false,{language:'ko'}),/data-memory-language/);
});

test('an open memory only offers the album, never another memory',()=>{
  for(const memory of [bed,memories[0]]){
    const nav=memoryMarkup(memory,false).match(/<nav[^]*<\/nav>/)[0];
    assert.equal(nav.match(/<button/g).length,1);assert.match(nav,/data-memory-album>Album</);
  }
});

test('the language chosen on a memory is remembered, and an unknown one is refused',()=>{
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const settings=createSettings(storage);
  assert.equal(settings.get('memoryLanguage'),'en');
  assert.ok(settings.set('memoryLanguage','ko'));assert.ok(!settings.set('memoryLanguage','fr'));
  assert.equal(createSettings(storage).get('memoryLanguage'),'ko');
});

test('the Korean font has every letter of the Korean texts',async()=>{
  const letters=new Set(await readFile(new URL('../tools/art/memory-font-letters.txt',import.meta.url),'utf8'));
  const used=Object.values(MEMORY_TEXTS).flatMap(t=>[...JSON.stringify(t.ko??'')]).filter(c=>/[\u3130-\u318f\uac00-\ud7a3]/.test(c));
  assert.deepEqual([...new Set(used)].filter(c=>!letters.has(c)),[],'run tools/art/build_memory_font.py');
});

test('every memory of the game is normal; rare and legendary are ready, and an unknown rarity counts as normal',()=>{
  assert.deepEqual(RARITIES,{normal:'Normal',rare:'Rare',legendary:'Legendary'});
  assert.deepEqual(memories.map(m=>m.rarity),memories.map(()=>'normal'));
  for(const value of [undefined,'epic','toString'])assert.equal(rarityOf({rarity:value}),'normal');
  assert.doesNotMatch(memoryMarkup(bed,false),/postcard-rarity|postcard-rays/);
  for(const rarity of ['rare','legendary']){
    const html=memoryMarkup({...bed,rarity},false);
    assert.match(html,new RegExp(`data-rarity="${rarity}"`));
    assert.ok(html.includes(`<span>${RARITIES[rarity]}</span>`));
  }
  assert.ok(ENTRANCE_MS.normal<ENTRANCE_MS.rare&&ENTRANCE_MS.rare<ENTRANCE_MS.legendary);
});

test('the entrance plays only when asked for, and the words are on the page from the first moment',()=>{
  assert.doesNotMatch(memoryMarkup(bed,true),/postcard-entering/);
  const html=memoryMarkup(bed,true,{entrance:true});
  assert.match(html,/postcard-entering/);
  assert.ok(html.includes(MEMORY_TEXTS['home-bed'].en.paragraphs[3]));
  assert.doesNotMatch(html,/data-preview-rarity/);
});

test('each memory has its own block: unlocking one opens that block and no other',()=>{
  const numbers=memories.map(m=>m.number);
  assert.equal(new Set(numbers).size,memories.length);assert.ok(numbers.every(n=>Number.isInteger(n)&&n>0));
  assert.equal(bed.number,1,'the postcard says memory 01');
  assert.equal(albumSlots(memories).length,ALBUM_SLOTS);
  for(const memory of memories){
    const html=albumMarkup(memories,save(memory.id),{selected:memory.id});
    for(let n=1;n<=ALBUM_SLOTS;n++)assert.equal(tile(html,n).includes('data-select-memory'),n===memory.number,memory.id+' '+n);
    assert.match(tile(html,memory.number),new RegExp(`aria-pressed="true"[^]*${memory.cover.src.split('/').at(-1)}`));
  }
  const fifth={...memories[0],id:'fifth',number:5};
  assert.match(tile(albumMarkup([fifth],save('fifth')),5),/data-select-memory="fifth"/);
  assert.deepEqual(albumProgress(memories,save('home-bed','gone')),{unlocked:1,total:ALBUM_SLOTS});
});

test('the covers of the memories exist',async()=>{
  for(const {cover} of memories)await readFile(new URL('../public'+cover.src,import.meta.url));
});

test('the date of a discovery is kept, and never made up for an older save',()=>{
  const store=new Map([['toronto-live-progress-v1',JSON.stringify({version:3,unlockedMemories:['home-balcony'],memoryDates:{x:5}})]]);
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},game=createGameState(storage);
  game.unlockMemory('home-bed','2026-12-14T17:00:00.000Z');game.unlockMemory('home-bed','2027-01-01T17:00:00.000Z');
  const {state}=createGameState(storage);
  assert.deepEqual(state.memoryDates,{'home-bed':'2026-12-14T17:00:00.000Z'});
  assert.deepEqual(state.unlockedMemories,['home-balcony','home-bed']);
  assert.match(albumMarkup(memories,state,{selected:'home-bed'}),/Discovered on Dec\.? 14, 2026/);
  assert.match(albumMarkup(memories,state,{selected:'home-balcony'}),/Discovery date not recorded/);
});

test('the album only has pages when the blocks do not fit in one',()=>{
  assert.doesNotMatch(albumMarkup(memories,save()),/album-pager/);
  const second=albumMarkup(memories,save(),{total:40,page:1});
  assert.match(second,/start="16"/);assert.match(second,/aria-label="Page 2" aria-current="page"/);
  assert.equal(second.match(/album-tile-locked/g).length,15);
  assert.equal(albumMarkup(memories,save(),{total:40,page:2}).match(/album-tile-locked/g).length,10);
});

test('the album names the kind of an unlocked memory, normal unless the memory says otherwise',()=>{
  const kind=rarity=>albumMarkup([{...bed,rarity}],save(bed.id),{selected:bed.id});
  assert.match(kind(undefined),/data-rarity="normal"[^]*Normal/);
  assert.match(kind('legendary'),/data-rarity="legendary"[^]*Legendary/);
  assert.match(kind('unknown'),/data-rarity="normal"/);
});

test('spec 0127: the balcony memory is memory 02, in three languages, with a picture that moves',async()=>{
  const balcony=memories.find(m=>m.id==='home-balcony');
  assert.equal(balcony.number,2,'its postcard says memory 02');
  assert.equal(rarityOf(balcony),'normal');
  for(const language of Object.keys(LANGUAGES)){
    const html=memoryMarkup(balcony,false,{language});
    assert.ok(html.includes(MEMORY_TEXTS['home-balcony'][language].title),language);
    assert.match(html,/postcard-motion-arm/);assert.match(html,/postcard-motion-blink/);assert.match(html,/postcard-motion-glow/);
  }
  assert.doesNotMatch(memoryMarkup(bed,false),/postcard-motion/,'the other memories stay still');
  const css=await readFile(new URL('../src/memory.css',import.meta.url),'utf8');
  assert.match(css,/prefers-reduced-motion: no-preference\) \{\s*\.postcard-motion-arm \{ animation/,'the picture only moves when motion is allowed');
  for(const name of ['illustration','arm','glow','blink'])await readFile(new URL(`../public/assets/memories/balcony-${name}.webp`,import.meta.url));
});
