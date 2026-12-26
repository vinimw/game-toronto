// Spec 0173: the numbers behind the streetcar's sounds (the Web Audio part is heard, not tested).
import test from 'node:test';
import assert from 'node:assert/strict';
import {BELL,bellDue,CRUISE,GAINS,HEARD,carLoudness,doorCue,motorLevel,motorPitch} from '../src/streetcar-sounds.js';

test('the whine rises with speed',()=>{
  assert.ok(motorPitch(0)<motorPitch(10)&&motorPitch(10)<motorPitch(CRUISE));
  assert.equal(motorPitch(CRUISE*3),motorPitch(CRUISE));
});
test('a standing car is silent, a running one whines and rumbles',()=>{
  assert.deepEqual(motorLevel(0),{whine:0,rumble:0});
  const m=motorLevel(CRUISE);assert.ok(m.whine>.9&&m.rumble===1);
  assert.ok(motorLevel(3).rumble>motorLevel(3).whine);
});
test('a car is loud beside her, faint in the distance and gone past HEARD',()=>{
  assert.ok(carLoudness(0)>carLoudness(30)&&carLoudness(30)>carLoudness(90));
  assert.equal(carLoudness(HEARD),0);assert.equal(carLoudness(500),0);
  assert.equal(carLoudness(500,true),GAINS.aboard);
});
test('the doors make a sound when they start to open and when they start to close',()=>{
  assert.equal(doorCue('running','opening'),'open');assert.equal(doorCue('opening','open'),null);
  assert.equal(doorCue('open','closing'),'close');assert.equal(doorCue('closing','closing'),null);assert.equal(doorCue('closing','running'),null);
});
test('the bell rings once while a moving car slows into its stop',()=>{
  assert.ok(bellDue(BELL.from-1,8,false));assert.ok(!bellDue(BELL.from-1,8,true));
  assert.ok(!bellDue(BELL.to-1,8,false));assert.ok(!bellDue(BELL.from+20,8,false));assert.ok(!bellDue(20,.5,false));
});
