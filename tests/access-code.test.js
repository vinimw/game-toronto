import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {accessRemembered,accessVerifier,buildAccessVerifier,rememberAccess} from '../src/access-code.js';

const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};

test('the verifier accepts the code as phones type it, and nothing else',async()=>{
  const verifier=await buildAccessVerifier({GAME_ACCESS_CODE:'Maple Street\n'});
  assert.match(verifier,/^[0-9a-f]{64}$/);
  assert.equal(await accessVerifier(' maple street '),verifier);
  assert.notEqual(await accessVerifier('maple stret'),verifier);
  assert.notEqual(await accessVerifier(''),verifier);
});

test('a build without the code has no gate, but the deploy refuses to publish that way',async()=>{
  assert.equal(await buildAccessVerifier({}),'');
  await assert.rejects(buildAccessVerifier({GAME_ACCESS_CODE:' ',ACCESS_CODE_REQUIRED:'1'}),/GAME_ACCESS_CODE is empty/);
  const workflow=await readFile('.github/workflows/deploy.yml','utf8');
  assert.match(workflow,/GAME_ACCESS_CODE: \$\{\{ secrets\.GAME_ACCESS_CODE \}\}/);
  assert.match(workflow,/ACCESS_CODE_REQUIRED: '1'/);
});

test('a browser that entered once is remembered until the code changes',()=>{
  const browser=storage();
  assert.equal(accessRemembered('a',browser),false);
  rememberAccess('a',browser);
  assert.equal(accessRemembered('a',browser),true);
  assert.equal(accessRemembered('b',browser),false);
  const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  rememberAccess('a',blocked);
  assert.equal(accessRemembered('a',blocked),false);
});
