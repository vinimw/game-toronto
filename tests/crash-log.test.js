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

test('spec 0163: leaving the page on purpose while loading is not a stopped run',async()=>{
  const handlers={};
  globalThis.addEventListener=(type,fn)=>{handlers[type]=fn;};
  const store=new Map();globalThis.document={addEventListener(){}};
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const fresh=await import('../src/crash-log.js?unload');
  fresh.setLoading(true,'toronto');
  handlers.pagehide({persisted:false});
  assert.equal(JSON.parse(store.get('toronto-live-trace-v1')).loading,false);
  fresh.setLoading(true,'toronto');
  handlers.pagehide({persisted:true});
  assert.equal(JSON.parse(store.get('toronto-live-trace-v1')).loading,true,'going to the background can still end in a kill');
  delete globalThis.addEventListener;delete globalThis.document;delete globalThis.localStorage;
});
