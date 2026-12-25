import test from 'node:test';
import assert from 'node:assert/strict';
import {mark,setLoading,setProbe,traceText} from '../src/crash-log.js';

test('spec 0149: the trace keeps steps, counters and the loading flag, and skips streaming noise outside loading',()=>{
  setProbe(()=>({geometries:3,textures:2,programs:1,triangles:10}));
  mark('sector:build','ignored while not loading');
  setLoading(true,'toronto');
  mark('sector:build','toronto:0:0');
  setLoading(false);
  const text=traceText();
  assert.match(text,/loading:start · toronto/);
  assert.match(text,/sector:build · toronto:0:0/);
  assert.doesNotMatch(text,/ignored while not loading/);
  assert.match(text,/geo 3 tex 2 prog 1 tri 10/);
  assert.match(text,/Ended while loading: no/);
});
