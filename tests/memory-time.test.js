import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryAvailableAt,memoryHoursNotice} from '../src/memory-time.js';
import {memories,resolveMemoryPoints} from '../src/memories.js';
import {createGameClock} from '../src/game-clock.js';
const square=memories.find(m=>m.id==='square');

test('the square opens at 19:30 and stays open through midnight until 05:00',()=>{
  assert.deepEqual(square.timeWindow,{start:19.5,end:5});
  for(const hour of [19.5,20,23.999,0,1,4.999])assert.ok(memoryAvailableAt(square,hour),String(hour));
  for(const hour of [5,5.001,12,19,19.49999])assert.equal(memoryAvailableAt(square,hour),false,String(hour));
  assert.equal(memoryAvailableAt(square,NaN),false);
});
test('availability follows the restored game clock and changes at the boundary without reloading',()=>{
  const clock=createGameClock();clock.setHour(19.4999);assert.equal(memoryAvailableAt(square,clock.hour),false);
  clock.advance(.1);assert.equal(memoryAvailableAt(square,clock.hour),true);
  clock.setHour(4.9999);clock.advance(.1);assert.equal(memoryAvailableAt(square,clock.hour),false);
  assert.ok(clock.restore({hour:23.5,day:3}));assert.equal(memoryAvailableAt(square,clock.hour),true);
});
test('daytime keeps the same memory point and every other memory has its usual availability',()=>{
  assert.ok(resolveMemoryPoints('toronto',{mode:'osm'},()=>true).some(p=>p.memory.id==='square'));
  for(const memory of memories.filter(m=>m.id!=='square'))for(const hour of [0,5,12,19.5])assert.ok(memoryAvailableAt(memory,hour),memory.id);
  assert.equal(memoryAvailableAt({timeWindow:{start:9,end:17}},8.99),false);
  assert.equal(memoryAvailableAt({timeWindow:{start:9,end:17}},9),true);
  assert.equal(memoryAvailableAt({timeWindow:{start:9,end:17}},17),false);
});
test('the existing hint character can explain both exact hours in English without revealing the personal text',()=>{
  const notice=memoryHoursNotice(square);
  assert.equal(notice.length,2);assert.match(notice[0],/19:30 and 05:00/);assert.match(notice[0],/game clock/);
  assert.match(notice[1],/Come back/);
});
