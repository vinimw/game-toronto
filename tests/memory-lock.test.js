import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {LOCKED_TEXTS} from '../src/memory-texts.js';
import {LOCKED_FILES,isLocked,sealedPath} from '../src/memory-art.js';
import {localizeMemory,memories} from '../src/memories.js';
import {memoryMarkup} from '../src/memory-ui.js';
import {memoryPicture} from '../src/memory-vault.js';
import {fromBase64,seal,toBase64,unseal} from '../src/memory-cipher.js';
import {MEMORY_FILES,memoryKey,memoryTexts,openSealed} from '../tools/memory-art.mjs';

const key=await memoryKey();

test('a sealed file opens only with its key and its name, and never twice the same way',async()=>{
  const raw=new Uint8Array(32).fill(1),data=new TextEncoder().encode('words'),sealed=await seal(raw,'a',data);
  assert.deepEqual(await unseal(raw,'a',sealed),data);
  assert.notDeepEqual(await seal(raw,'a',data),sealed);
  await assert.rejects(unseal(new Uint8Array(32).fill(2),'a',sealed));
  await assert.rejects(unseal(raw,'b',sealed));
  const changed=sealed.slice();changed[20]^=1;await assert.rejects(unseal(raw,'a',changed));
  assert.deepEqual(fromBase64(toBase64(raw)),raw);
});

test('the repository has every memory sealed, and none in the clear',async()=>{
  assert.equal(LOCKED_FILES.length,134);
  const folder=new URL('../public/assets/memories/',import.meta.url),present=(await readdir(folder,{recursive:true})).map(file=>'assets/memories/'+file);
  assert.deepEqual(present.filter(file=>file.endsWith('.enc')).sort(),MEMORY_FILES.map(sealedPath).sort());
  for(const file of LOCKED_FILES)assert.ok(!present.includes(file),file);
  for(const file of MEMORY_FILES)assert.notEqual((await readFile(new URL('../public/'+sealedPath(file),import.meta.url))).toString('latin1',0,4),'RIFF',file);
});

test('every sealed file opens with the key, and the words are complete',{skip:!key&&'needs the key of the memories'},async()=>{
  for(const file of LOCKED_FILES)assert.equal(Buffer.from(await openSealed(file,key)).toString('latin1',8,12),'WEBP',file);
  const words=await memoryTexts();
  assert.deepEqual(Object.keys(words).sort(),memories.filter(memory=>memory.texts).map(memory=>memory.id).sort());
});

test('without the key a memory says it is locked and shows no picture',async()=>{
  const memory=localizeMemory({...memories.find(({id})=>id==='home-balcony'),texts:LOCKED_TEXTS}),html=memoryMarkup(memory,false);
  assert.ok(html.includes(LOCKED_TEXTS.en.title));assert.doesNotMatch(html,/data-memory-language/);
  assert.ok(isLocked(memory.image.src));
  assert.doesNotMatch(html,/src="[^"]*balcony/,'the page never points at a file that is not published');
  await assert.rejects(memoryPicture(memory.image.src),/locked/);
  assert.equal(await memoryPicture('/assets/memories/paper.webp'),'/assets/memories/paper.webp');
});
