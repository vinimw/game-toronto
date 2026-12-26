import test from 'node:test';
import assert from 'node:assert/strict';
import {slopeBase,BURIAL_LIMIT} from '../src/toronto-buildings.js';

// Spec 0176: a building on a steep slope keeps its floor on the highest ground unless that would stand it over the street on a tall plinth.
const plan={ring:[[0,0],[1,0],[1,1]]};
test('the floor stays on the highest ground when the median would bury a wall by less than the limit',()=>{
  assert.equal(slopeBase(-28.67,-38.29,plan,false,()=>-29.99),-28.67);
  assert.equal(slopeBase(10,0,plan,false,()=>10-BURIAL_LIMIT),10);
});
test('a deeper burial keeps the median rule of spec 0043',()=>{
  assert.equal(slopeBase(10,0,plan,false,()=>6),6);
});
test('gentle slopes and street-level buildings use the highest ground',()=>{
  assert.equal(slopeBase(3,0,plan,false,()=>1),3);
  assert.equal(slopeBase(10,0,plan,true,()=>6),10);
});
