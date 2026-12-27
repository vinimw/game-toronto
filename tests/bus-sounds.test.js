// Spec 0204: the numbers behind the bus's sounds (the Web Audio part is heard, not tested).
import test from 'node:test';
import assert from 'node:assert/strict';
import {CRUISE,GAINS,HEARD,busLoudness,engineLevel,enginePitch} from '../src/bus/bus-sounds.js';

test('the engine rises with speed and idles when the bus stands',()=>{
  assert.ok(enginePitch(0)<enginePitch(12)&&enginePitch(12)<enginePitch(CRUISE));
  assert.equal(enginePitch(CRUISE*3),enginePitch(CRUISE));
  assert.ok(engineLevel(0).engine>0&&engineLevel(0).rumble===0);
  assert.ok(engineLevel(CRUISE).rumble===1);
});
test('a bus is loud beside her, faint far off, gone past HEARD, and loud inside',()=>{
  assert.ok(busLoudness(2)>busLoudness(40)&&busLoudness(40)>busLoudness(100));
  assert.equal(busLoudness(HEARD),0);assert.equal(busLoudness(900),0);
  assert.equal(busLoudness(900,true),GAINS.aboard);
});
