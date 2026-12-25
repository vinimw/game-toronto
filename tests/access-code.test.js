import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {accessKeys,buildAccess,rememberAccess,rememberedAccess,tryAccessCode} from '../src/access-code.js';
import {toBase64} from '../src/memory-cipher.js';

const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
const MEMORY_KEY=toBase64(new Uint8Array(32).fill(7));

test('the code opens the key of the memories as phones type it, and nothing else does',async()=>{
  const access=await buildAccess({GAME_ACCESS_CODE:'Maple Street\n',MEMORY_KEY});
  assert.match(access.verifier,/^[0-9a-f]{64}$/);
  assert.deepEqual(await tryAccessCode(' maple street ',access),{memoryKey:MEMORY_KEY});
  assert.equal(await tryAccessCode('maple stret',access),null);
  assert.equal(await tryAccessCode('',access),null);
});

test('nothing published gives away the key or what opens it',async()=>{
  const access=await buildAccess({GAME_ACCESS_CODE:'maple street',MEMORY_KEY}),{verifier,opener}=await accessKeys('maple street');
  assert.deepEqual(Object.keys(access),['verifier','lock']);
  assert.ok(!JSON.stringify(access).includes(MEMORY_KEY.slice(0,12)));
  assert.notEqual(verifier,Buffer.from(opener).toString('hex'),'the published half is not the half that opens');
  assert.deepEqual(await buildAccess({GAME_ACCESS_CODE:'Maple Street',MEMORY_KEY}),access,'a new deploy does not ask everybody again');
  const other=await buildAccess({GAME_ACCESS_CODE:'maple street',MEMORY_KEY:toBase64(new Uint8Array(32).fill(8))});
  assert.notEqual(atob(other.lock).slice(0,12),atob(access.lock).slice(0,12),'another key never repeats an iv');
});

test('a build without the code has no gate, but the deploy refuses to publish without either secret',async()=>{
  assert.equal(await buildAccess({}),null);
  assert.equal((await buildAccess({GAME_ACCESS_CODE:'x'})).lock,'');
  await assert.rejects(buildAccess({GAME_ACCESS_CODE:' ',MEMORY_KEY,ACCESS_CODE_REQUIRED:'1'}),/GAME_ACCESS_CODE is empty/);
  await assert.rejects(buildAccess({GAME_ACCESS_CODE:'x',ACCESS_CODE_REQUIRED:'1'}),/MEMORY_KEY is empty/);
  const workflow=await readFile('.github/workflows/deploy.yml','utf8');
  for(const name of ['GAME_ACCESS_CODE','MEMORY_KEY'])assert.ok(workflow.includes(`${name}: \${{ secrets.${name} }}`),name);
  assert.match(workflow,/ACCESS_CODE_REQUIRED: '1'/);
});

test('a browser that entered once is remembered until the code or the key changes',()=>{
  const browser=storage(),access={verifier:'a',lock:'l'};
  assert.equal(rememberedAccess(access,browser),null);
  rememberAccess(access,{memoryKey:'k'},browser);
  assert.deepEqual(rememberedAccess(access,browser),{memoryKey:'k'});
  assert.equal(rememberedAccess({...access,verifier:'b'},browser),null);
  assert.equal(rememberedAccess({...access,lock:'m'},browser),null);
  browser.setItem('toronto-live-access','a'); // what spec 0135 saved: the code is asked once more
  assert.equal(rememberedAccess(access,browser),null);
  const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  rememberAccess(access,{memoryKey:'k'},blocked);
  assert.equal(rememberedAccess(access,blocked),null);
});
