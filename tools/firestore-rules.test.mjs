// Spec 0126: firestore.rules against the real emulator, with the game's own client. Run: npm run test:rules (needs Java).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCloud} from '../src/journey/cloud.js';
import {createCode} from '../src/journey/journey-code.js';

const host=process.env.FIRESTORE_EMULATOR_HOST;
assert.ok(host,'Start it with: npm run test:rules');
const projectId='demo-toronto-live',origin='http://'+host;
const root=`${origin}/v1/projects/${projectId}/databases/(default)/documents`;
const cloud=createCloud({origin,projectId});
const journey=(revision,extra={})=>({name:'Ana',character:'woman',revision,save:{version:3,wallet:10},...extra});
const raw=(code,fields,transform=true)=>fetch(root+':commit',{method:'POST',body:JSON.stringify({writes:[{
  update:{name:`projects/${projectId}/databases/(default)/documents/journeys/${code}`,fields},
  ...(transform?{updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}]}:{})}]})}).then(r=>r.status);
const fields=(over={})=>({name:{stringValue:'Ana'},character:{stringValue:'woman'},save:{stringValue:'{}'},revision:{integerValue:'1'},...over});

test('a journey is created, opened by its code and updated one step at a time',async()=>{
  const code=createCode();
  assert.equal(await cloud.read(code),null);
  assert.equal(await cloud.write(code,journey(2)),false);
  assert.equal(await cloud.write(code,journey(1)),true);
  assert.deepEqual(await cloud.read(code),journey(1));
  assert.equal(await cloud.write(code,journey(1)),false);
  assert.equal(await cloud.write(code,journey(3)),false);
  assert.equal(await cloud.write(code,journey(2,{save:{version:3,wallet:99}})),true);
  assert.equal(await cloud.write(code,journey(2)),false); // a second device, late
  assert.equal((await cloud.read(code)).save.wallet,99);
});
test('of two devices writing at once only one is taken',async()=>{
  const code=createCode();await cloud.write(code,journey(1));
  const taken=await Promise.all(Array.from({length:4},()=>cloud.write(code,journey(2)).catch(()=>false)));
  assert.equal(taken.filter(Boolean).length,1);
});
test('nobody lists, searches or deletes journeys, or writes elsewhere',async()=>{
  const code=createCode();await cloud.write(code,journey(1));
  assert.equal((await fetch(root+'/journeys')).status,403);
  assert.equal((await fetch(root+':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:'journeys'}]}})})).status,403);
  assert.equal((await fetch(root+'/journeys/'+code,{method:'DELETE'})).status,403);
  assert.equal((await fetch(root+'/other/'+code)).status,403);
  assert.equal(await raw('../other/'+code,fields()).then(status=>status>=400),true);
});
test('wrong codes, shapes, types and sizes are refused',async()=>{
  const refused=async(over,code=createCode(),transform=true)=>assert.equal(await raw(code,fields(over),transform),403);
  assert.equal(await raw(createCode(),fields()),200);
  for(const code of ['ABC','abcdefghjkmn','ABCDEFGHJKL0','ABCDEFGHJKMNP'])await refused({},code);
  await refused({extra:{stringValue:'x'}});
  await refused({name:{stringValue:''}});await refused({name:{stringValue:'x'.repeat(49)}});await refused({name:{integerValue:'1'}});
  await refused({character:{stringValue:'x'.repeat(25)}});
  await refused({save:{mapValue:{fields:{}}}});await refused({save:{stringValue:'x'.repeat(300_001)}});
  await refused({revision:{stringValue:'1'}});await refused({revision:{doubleValue:1.5}});
  await refused({},createCode(),false);
  await refused({updatedAt:{timestampValue:'2020-01-01T00:00:00Z'}},createCode(),false);
});
