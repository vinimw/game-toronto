import {HAS_KEY,MEMORY_WORDS} from './memory-words.js';
import {OFFER_AT} from '../src/riverdale-memory.js';
import {LOCKED_FILES,MOTION_LAYERS,sealedPath} from '../src/memory-art.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createGameState} from '../src/game-state.js';
import {SQUARE_MEMORY} from '../src/square-memory.js';
import {BEAVERTAILS_MEMORY} from '../src/beavertails-spot.js';
import {ALBUM_SLOTS,KINDS,kindOf,RARITIES,localizeMemory,memories,rarityOf,nearbyMemory,resolveMemoryPoints,MEMORY_ID} from '../src/memories.js';
import {ENTRANCE_MS,memoryMarkup,unnumbered} from '../src/memory-ui.js';
import {albumMarkup,albumProgress,albumSlots,PAGE_SIZE} from '../src/memory-album.js';
import {LANGUAGES} from '../src/memory-texts.js';
import {createProgression,validateDefinitions} from '../src/progression.js';
import {COFFEE,DELIVERY,DISHES,PICK_UP} from '../src/home/home-actions.js';
import {createSettings} from '../src/settings.js';
import {prepareHighParkMap} from '../src/map-loader.js';
import {buildWorld} from '../src/world.js';
import {PARK_BENCH_MEMORY} from '../src/park-bench.js';
import {LOBLAWS_MEMORY} from '../src/loblaws-memory.js';
import {CASA_LOMA_MEMORY} from '../src/casa-loma-memory.js';
import {WYCHWOOD_MEMORY} from '../src/library-memory.js';
import {MUJAE_MEMORY} from '../src/mujae-memory.js';
import {COLISEUM_MEMORY} from '../src/coliseum-memory.js';
import {EC_ENGLISH_MEMORY} from '../src/ec-english-memory.js';
import {HAY_SUSHI_MEMORY} from '../src/hay-sushi-memory.js';
import {THE_PARKER_MEMORY} from '../src/the-parker-memory.js';
import {NO_FRILLS_MEMORY} from '../src/no-frills-memory.js';
import {ROGERS_CENTRE_MEMORY} from '../src/rogers-centre-memory.js';
import {REFERENCE_LIBRARY_MEMORY} from '../src/reference-library-memory.js';
import {CNE_MEMORY} from '../src/cne-memory.js';
import {ISLAND_MEMORY} from '../src/island-memory.js';
import {SECOND_HOME_MEMORY} from '../src/second-home-memory.js';

test('the retired demo has no High Park marker, interaction or album slot',async()=>{
  const data=JSON.parse(await readFile(new URL('../public/data/high-park.osm.json',import.meta.url)));
  const world=prepareHighParkMap(data);
  const scene=new THREE.Scene();scene.name='region:high-park';
  const stats=buildWorld(scene,world);
  assert.equal(stats.memoryPoints.some(p=>p.memory.id===MEMORY_ID),false);
  assert.equal(scene.getObjectByName('memory:'+MEMORY_ID),undefined);
  assert.equal(memories.some(m=>m.demo||m.id===MEMORY_ID),false);
  assert.equal(albumSlots(memories).length,30);
  const html=albumMarkup(memories,{unlockedMemories:[MEMORY_ID],discoveredMemories:[MEMORY_ID],memoryDates:{}},{collection:'toronto',selected:MEMORY_ID});
  assert(!html.includes('data-album-collection="demo"'));assert(!html.includes('A pause in the park'));
  assert.deepEqual(albumProgress(memories,{unlockedMemories:[MEMORY_ID]}),{unlocked:0,total:30});
  // Specs 0146 and 0151: the Toronto memories with a place of their own (the park bench, the Loblaws sidewalk) are at spots in local metres.
  assert.deepEqual(resolveMemoryPoints('toronto',world,stats.canWalk).map(({memory,position})=>[memory.id,position]),[['park-bench',PARK_BENCH_MEMORY],['loblaws-market',LOBLAWS_MEMORY],['casa-loma',CASA_LOMA_MEMORY],['wychwood-library',WYCHWOOD_MEMORY],['mujae',MUJAE_MEMORY],['coliseum',COLISEUM_MEMORY],['riverdale',OFFER_AT],['ec-english',EC_ENGLISH_MEMORY],['hay-sushi',HAY_SUSHI_MEMORY],['the-parker',THE_PARKER_MEMORY],['no-frills',NO_FRILLS_MEMORY],['rogers-centre',ROGERS_CENTRE_MEMORY],['reference-library',REFERENCE_LIBRARY_MEMORY],['cne',CNE_MEMORY],['island',ISLAND_MEMORY],['beavertails',BEAVERTAILS_MEMORY],['square',SQUARE_MEMORY],['second-home',SECOND_HOME_MEMORY]]);
  assert.deepEqual(resolveMemoryPoints('toronto',{...world,mode:'demo'},stats.canWalk),[]);
  assert.equal(resolveMemoryPoints('high-park',{...world,features:[]},stats.canWalk).some(p=>p.memory.id===MEMORY_ID),false);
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
  const definition={id:'plain-test',number:1,regionId:'high-park',kind:'toronto',title:'Test'};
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
    const html=memoryMarkup(bed,false,{language:code}),words=MEMORY_WORDS['home-bed'][code];
    assert.equal(words.paragraphs.length,4,code);
    for(const part of [unnumbered(words.label),words.title,...words.paragraphs])assert.ok(html.includes(part),code+': '+part);
    assert.match(html,new RegExp(`class="postcard" lang="${code}"`));
    assert.match(html,new RegExp(`data-memory-language="${code}" aria-pressed="true"`));
    assert.equal(html.match(/aria-pressed="true"/g).length,1);
  }
  assert.ok(memoryMarkup(bed,false).includes(MEMORY_WORDS['home-bed'].en.title));
  assert.equal(localizeMemory(bed,'fr').language,'en');
  assert.match(albumMarkup([bed],save(bed.id),{language:'ko',selected:bed.id}),new RegExp('<h3 lang="ko">'+MEMORY_WORDS['home-bed'].ko.title));
});

test('a plain memory with translations also gets the language buttons; one without does not',()=>{
  const plain={...bed,style:undefined,image:null};
  assert.match(memoryMarkup(plain,false,{language:'pt-BR'}),new RegExp(MEMORY_WORDS['home-bed']['pt-BR'].title+'[^]*data-memory-language="ko"'));
  assert.doesNotMatch(memoryMarkup({id:'plain-test',title:'Test',narrative:'Test'},false,{language:'ko'}),/data-memory-language/);
});

test('an open memory only offers the album, never another memory',()=>{
  for(const memory of [bed,{id:'plain-test',title:'Test',narrative:'Test'}]){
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

test('the Korean font has every letter of the Korean texts',{skip:!HAS_KEY&&'needs the key of the memories'},async()=>{
  const letters=new Set(await readFile(new URL('../tools/art/memory-font-letters.txt',import.meta.url),'utf8'));
  const used=Object.values(MEMORY_WORDS).flatMap(t=>[...JSON.stringify(t.ko??'')]).filter(c=>/[\u3130-\u318f\uac00-\ud7a3]/.test(c));
  assert.deepEqual([...new Set(used)].filter(c=>!letters.has(c)),[],'run tools/art/build_memory_font.py');
});

test('memories 13, 24 and 28 are legendary and 25, 29 and 30 are rare; an unknown rarity counts as normal',()=>{
  assert.deepEqual(RARITIES,{normal:'Normal',rare:'Rare',legendary:'Legendary'});
  assert.deepEqual(memories.map(m=>m.rarity),memories.map(m=>['street-grill','cherry-blossoms','square'].includes(m.id)?'legendary':['reference-library','kushi','second-home'].includes(m.id)?'rare':'normal'),'only memories 13, 24, 25, 28, 29 and 30 are not normal');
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
  assert.ok(html.includes(MEMORY_WORDS['home-bed'].en.paragraphs[3]));
  assert.doesNotMatch(html,/data-preview-rarity/);
});

test('each memory has its own block: unlocking one opens that block and no other',()=>{
  const numbers=memories.map(m=>m.number);
  assert.equal(new Set(numbers).size,memories.length);assert.ok(numbers.every(n=>Number.isInteger(n)&&n>0));
  assert.equal(bed.number,1,'the postcard says memory 01');
  assert.equal(albumSlots(memories).length,ALBUM_SLOTS);
  for(const memory of memories){
    const page=Math.floor((memory.number-1)/PAGE_SIZE),html=albumMarkup(memories,save(memory.id),{selected:memory.id,page});
    for(let n=page*PAGE_SIZE+1;n<=Math.min(ALBUM_SLOTS,(page+1)*PAGE_SIZE);n++)assert.equal(tile(html,n-page*PAGE_SIZE).includes('data-select-memory'),n===memory.number,memory.id+' '+n);
    assert.match(tile(html,memory.number-page*PAGE_SIZE),new RegExp(`aria-pressed="true"[^]*${memory.cover.src.split('/').at(-1)}`));
  }
  const fifth={...memories[0],id:'fifth',number:5};
  assert.match(tile(albumMarkup([fifth],save('fifth')),5),/data-select-memory="fifth"/);
  assert.deepEqual(albumProgress(memories,save('home-bed','gone')),{unlocked:1,total:ALBUM_SLOTS});
});

test('the covers of the memories exist',async()=>{
  for(const {cover} of memories){
    const file=cover.src.slice(1);
    await readFile(new URL('../public/'+(LOCKED_FILES.includes(file)?sealedPath(file):file),import.meta.url));
  }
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
  assert.doesNotMatch(albumMarkup(memories.filter(m=>m.number<=PAGE_SIZE),save(),{total:PAGE_SIZE}),/album-pager/);
  assert.match(albumMarkup(memories,save()),/album-pager/,'spec 0193: the owner\'s cards 16 to 22 are on the second page');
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

test('spec 0128: the balcony memory is memory 02, in three languages, with a picture that moves',async()=>{
  const balcony=memories.find(m=>m.id==='home-balcony');
  assert.equal(balcony.number,2,'its postcard says memory 02');
  assert.equal(rarityOf(balcony),'normal');
  for(const language of Object.keys(LANGUAGES)){
    const html=memoryMarkup(balcony,false,{language});
    assert.ok(html.includes(MEMORY_WORDS['home-balcony'][language].title),language);
    assert.match(html,/postcard-motion-arm/);assert.match(html,/postcard-motion-blink/);assert.match(html,/postcard-motion-glow/);
  }
  assert.doesNotMatch(memoryMarkup(bed,false),/postcard-motion/,'the other memories stay still');
  const css=await readFile(new URL('../src/memory.css',import.meta.url),'utf8');
  assert.match(css,/prefers-reduced-motion: no-preference\) \{\s*\.postcard-motion-arm \{ animation/,'the picture only moves when motion is allowed');
  for(const name of ['illustration','arm','glow','blink'])assert.ok(LOCKED_FILES.includes(`assets/memories/balcony-${name}.webp`));
});

const MADE_AT_HOME={ // number on the card, layers that move over the picture
  kitchen:[3,['vine','pin','basil','heart','glow','flour','steam','rim']],
  coffee:[4,['vine','ivy','hers','his','flowers','steam','heart','glow','blink']],
  delivery:[5,['vine','plant','bag','fry','steam','spark','glow','blink','rim']],
  bathtub:[6,['vine','towel','steam','thumb','scent','spark','glow','blink']],
};
test('spec 0128: the kitchen, coffee, delivery and bathtub memories are 03 to 06, in three languages, with pictures that move',async()=>{
  assert.equal(memories.some(m=>m.id===MEMORY_ID),false);
  for(const [name,[number,layers]] of Object.entries(MADE_AT_HOME)){
    const memory=memories.find(m=>m.id==='home-'+name);
    assert.equal(memory.number,number,'as its postcard says');assert.equal(rarityOf(memory),'normal');
    for(const language of Object.keys(LANGUAGES)){
      const html=memoryMarkup(memory,false,{language}),words=MEMORY_WORDS[memory.id][language];
      for(const part of [unnumbered(words.label),words.title,...words.paragraphs])assert.ok(html.includes(part),language+': '+part);
      assert.ok(words.label.endsWith('0'+number));
      assert.deepEqual([...html.matchAll(/class="postcard-motion postcard-motion-(\w+)"/g)].map(m=>m[1]),layers);
    }
    for(const file of [memory.image.src,memory.cover.src,...layers.map(layer=>`/assets/memories/${name}-${layer}.webp`)])assert.ok(LOCKED_FILES.includes(file.slice(1)),file);
  }
  const css=await readFile(new URL('../src/memory.css',import.meta.url),'utf8');
  for(const [,rule] of css.matchAll(/^(?:\[data-motion=[\w-]+\] )?\.postcard-motion-\w+ \{([^}]*)\}/gm))assert.doesNotMatch(rule,/animation/,'pictures only move when motion is allowed');
});

test('spec 0128: a dish unlocks the kitchen memory a coffee the coffee one and an order taken at the door the delivery one, once each',()=>{
  assert.deepEqual(validateDefinitions({memories}),[]);
  const make=option=>{
    const gs=createGameState({getItem:()=>null,setItem(){}}),engine=createProgression(gs,{memories});
    const run=()=>engine.handle({type:'interaction',objectId:option.objectId}).memories.map(m=>m.id);
    return {first:run(),again:run(),unlocked:gs.state.unlockedMemories};
  };
  const only=(...ids)=>({first:ids,again:[],unlocked:ids});
  for(const dish of DISHES)assert.deepEqual(make(dish),only('home-kitchen'),dish.id);
  assert.deepEqual(make(COFFEE),only('home-coffee'));
  for(const order of DELIVERY)assert.deepEqual(make(order),only(),order.id+' has only arrived');
  assert.deepEqual(make({objectId:PICK_UP}),only('home-delivery'));
});

test('spec 0183: memory 15 opens after the first Ddujjonku bought at the Kream counter, once, and has no spot on the street',()=>{
  const kream=memories.find(m=>m.id==='kream');
  assert.equal(kream.number,15);assert.equal(kream.regionId,'toronto');assert.equal(kream.scene,'kream');assert.equal(kream.at,undefined,'no spot on the street');
  assert.ok(['toronto','the-beginning'].includes(kindOf(kream)));
  const gs=createGameState({getItem:()=>null,setItem(){}}),engine=createProgression(gs,{memories});
  let n=0;const buy=(locationId,productId)=>engine.handle({type:'purchase',transactionId:'t'+n++,locationId,productId,status:'committed'}).memories.map(m=>m.id);
  assert.deepEqual(buy('kream','iced-coffee'),[]);assert.deepEqual(buy('second-cup','ddujjonku'),[]);
  assert.deepEqual(buy('kream','ddujjonku'),['kream']);
  assert.ok(gs.state.unlockedMemories.includes('kream'));
  assert.deepEqual(buy('kream','ddujjonku'),[],'only the first time');
  assert.equal(gs.state.unlockedMemories.filter(id=>id==='kream').length,1,'no duplicate unlock');
  // The album opens it again, and it is no memory point on the map.
  const html=albumMarkup(memories,gs.state,{selected:'kream'});
  assert.match(html,/kream\.webp/);assert.match(html,/data-select-memory="kream"/);
  assert.equal(resolveMemoryPoints('toronto',{mode:'osm'},()=>true).some(p=>p.memory.id==='kream'),false);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.kream])assert.ok(LOCKED_FILES.includes(`assets/memories/kream-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/kream.webp'));
  for(const layer of ['blink','vine','sign','shoplight','steam','crumbsa','crumbsb','flecksa','flecksb','tassel','glow'])assert.ok(MOTION_LAYERS.kream.includes(layer),layer);
});

test('spec 0142: memory 07 opens after an iced coffee at Second Cup, and nothing else opens it',()=>{
  const cup=memories.find(m=>m.id==='second-cup');
  assert.equal(cup.number,7,'as its postcard says');assert.equal(rarityOf(cup),'normal');
  const gs=createGameState({getItem:()=>null,setItem(){}}),engine=createProgression(gs,{memories});
  let n=0;const buy=(locationId,productId)=>engine.handle({type:'purchase',transactionId:'t'+n++,locationId,productId,status:'committed'}).memories.map(m=>m.id);
  for(const drink of ['coffee','iced-americano','matcha'])assert.deepEqual(buy('second-cup',drink),[],drink);
  assert.deepEqual(buy('kream','iced-coffee'),[]);
  assert.deepEqual(buy('second-cup','iced-coffee'),['second-cup']);assert.deepEqual(buy('second-cup','iced-coffee'),[],'only the first time');
  for(const language of Object.keys(LANGUAGES)){
    const html=memoryMarkup(cup,false,{language}),words=MEMORY_WORDS['second-cup'][language];
    for(const part of [unnumbered(words.label),words.title,...words.paragraphs])assert.ok(html.includes(part),language+': '+part);
    assert.match(html,/data-scene="cafe"/);assert.match(html,/second-cup-scene\.webp/);assert.doesNotMatch(html,/postcard-stamp/,'the stamp is part of the picture');
  }
  for(const name of ['scene','illustration','tassel','hand','flowers','steam','glow','blink'])assert.ok(LOCKED_FILES.includes(`assets/memories/second-cup-${name}.webp`),name);
  assert.ok(LOCKED_FILES.includes(cup.cover.src.slice(1)));
});

test('spec 0166: every memory has an explicit kind; home is green, Toronto purple, locked blocks show only the kind',()=>{
  for(const memory of memories)assert.ok(Object.hasOwn(KINDS,memory.kind),memory.id);
  assert.ok(memories.filter(m=>m.id.startsWith('home-')).every(m=>kindOf(m)==='home'));
  assert.equal(kindOf(memories.find(m=>m.id==='casa-loma')),'toronto');
  // Spec 0169: the Mujae and Coliseum memories are the third kind, blue.
  assert.deepEqual(memories.filter(m=>kindOf(m)==='the-beginning').map(m=>m.id),['mujae','coliseum']);
  const state=createGameState();
  const html=albumMarkup(memories,{unlockedMemories:[],memoryDates:{}},{});
  assert.match(html,/album-tile-locked" data-kind="home"/);
  assert.match(html,/album-tile-locked" data-kind="toronto"/);
  assert.match(html,/album-tile-locked" data-kind="the-beginning"/);
  assert.match(readFileSync(new URL('../src/memory-album.css',import.meta.url),'utf8'),/\[data-kind=the-beginning\] \{ --kind: #2f6fb8; \}/);
  assert.doesNotMatch(html,/Casa Loma|Second Cup/);
});

test('spec 0168: the album and the postcard never show the memory number',()=>{
  assert.equal(unnumbered('HOME · MEMORY 01'),'HOME · MEMORY');
  assert.equal(unnumbered('CASA · LEMBRANÇA 02'),'CASA · LEMBRANÇA');
  assert.equal(unnumbered('우리 집 · 추억 03'),'우리 집 · 추억');
  const html=albumMarkup(memories,save(bed.id),{selected:bed.id});
  assert.ok(!/<i>\d+<\/i>/.test(html)&&!/Memory \d/.test(html),'no numbers in the album');
});
