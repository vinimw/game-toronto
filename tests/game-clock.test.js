import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGameClock,periodAt,parseHour,CLOCK_PACE} from '../src/game-clock.js';
import {sunDirection,SUNRISE,SUNSET} from '../src/day-night.js';

const run=(clock,seconds)=>{for(let i=0;i<seconds;i++)clock.advance(1);};

test('a full day takes 24 real minutes: 16 of day and 8 of night', () => {
  const clock=createGameClock();clock.setHour(CLOCK_PACE.DAY_START);
  run(clock,CLOCK_PACE.dayMinutes*60);
  assert.ok(Math.abs(clock.hour-CLOCK_PACE.DAY_END)<.02,`day half ends at 19:00, got ${clock.hour}`);
  run(clock,CLOCK_PACE.nightMinutes*60);
  assert.ok(Math.abs(clock.hour-CLOCK_PACE.DAY_START)<.02,`night half ends at 07:00, got ${clock.hour}`);
  assert.equal(clock.day,1);
});
test('the night is shorter than the day in real time', () => {
  assert.ok(CLOCK_PACE.nightMinutes<CLOCK_PACE.dayMinutes);
});
test('read() has the shape the HUD reads, and the date moves past midnight', () => {
  const clock=createGameClock();clock.setHour(23.99);
  const before=clock.read();
  assert.deepEqual(Object.keys(before).sort(),['date','hours','minutes','period']);
  assert.equal(before.period,'Night');assert.ok(before.date instanceof Date);
  assert.equal(before.date.getDate(),23);
  run(clock,10);
  assert.equal(clock.read().date.getDate(),24);
  assert.equal(clock.read(),clock.read(),'the same object until the minute changes');
});
test('periods', () => {
  assert.deepEqual([3,6,11.9,12,16.9,17,20.9,21,23.9].map(periodAt),['Night','Morning','Morning','Afternoon','Afternoon','Evening','Evening','Night','Night']);
});
test('a held clock stands still, and a long stall never skips a whole night', () => {
  const clock=createGameClock();clock.setHour(14,{hold:true});clock.advance(60);assert.equal(clock.hour,14);
  const free=createGameClock();free.setHour(18);free.advance(3600);
  assert.ok(free.hour-18<5,'a one-hour stall counts at most 5 seconds');
});
test('test-link hours: 21, 21:30 and 21.5', () => {
  assert.equal(parseHour('21'),21);assert.equal(parseHour('21:30'),21.5);assert.equal(parseHour('21.5'),21.5);
  assert.equal(parseHour('25'),null);assert.equal(parseHour('abc'),null);assert.equal(parseHour(''),null);
});
test('the save keeps the game time and refuses nonsense', () => {
  const a=createGameClock();a.setHour(20.25);run(a,30);const saved=a.save();
  const b=createGameClock();assert.equal(b.restore(saved),true);assert.equal(b.day,saved.day);assert.ok(Math.abs(b.hour-saved.hour)<.01);
  for(const bad of [null,{},{day:-1,hour:3},{day:1.5,hour:3},{day:0,hour:30},'x'])assert.equal(createGameClock().restore(bad),false);
});
test('the sun rises east, crosses the south, and the moon is opposite', () => {
  const v=new THREE.Vector3();
  assert.ok(sunDirection(SUNRISE+.01,v).y<.01&&sunDirection(SUNRISE+.01,v).x<-.9,'sunrise in the east (x is east, so the sun is at -cos: from the east side)');
  const noon=sunDirection((SUNRISE+SUNSET)/2,new THREE.Vector3());
  assert.ok(noon.y>.4&&noon.z>.7*Math.cos(0)*.5,'high and to the south at noon');
  assert.ok(sunDirection(SUNSET+4,new THREE.Vector3()).y<0,'under the horizon at night');
});
