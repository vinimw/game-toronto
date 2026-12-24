// Spec 0143: a bridge's sidewalk that crosses a street at grade is not drawn (the ground has one height there).
import test from 'node:test';
import assert from 'node:assert/strict';
import {dropWalksOverStreets} from '../src/toronto-corridor.js';

const path=(osmId,highway,points,bridge)=>({kind:'path',osmId,tags:{highway,...(bridge?{bridge}:{})},points});

test('a bridge sidewalk over a street is dropped; the street, the bridge road and a sidewalk beside it are kept',()=>{
  const street=path(1,'secondary',[[0,-20],[0,20]]);
  const bridgeRoad=path(2,'secondary',[[-20,5],[20,5]],'yes');
  const over=path(3,'footway',[[-20,8],[20,8]],'yes');
  const beside=path(4,'footway',[[-20,8],[-5,8]],'yes');
  const ground=path(5,'footway',[[-20,-8],[20,-8]]);
  const footbridge=path(6,'footway',[[-30,-60],[30,-60]],'yes'),farStreet=path(7,'residential',[[60,-80],[60,-40]]);
  const out=dropWalksOverStreets([street,bridgeRoad,over,beside,ground,footbridge,farStreet]);
  assert.deepEqual(out.map(f=>f.osmId),[1,2,4,5,6,7],'a footbridge that crosses no street stays');
});
