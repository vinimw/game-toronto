import test from 'node:test';import assert from 'node:assert/strict';
import {createIntroImagePreloader,createSelectionWarmup} from '../src/intro/intro-preload.js';
import {createIntroSounds} from '../src/intro/intro-sounds.js';

test('next-step images are fetched once, decoded and retained; an unavailable image does not reject navigation',async()=>{
 const made=[];const preloader=createIntroImagePreloader({makeImage:()=>{const image={decode:async()=>{image.decoded=true;}};made.push(image);return image;}});
 const first=preloader.preload(['man','lids','man']),again=preloader.preload(['man']);assert.equal(made.length,2);made[0].onload();made[1].onerror();assert.deepEqual(await first,[true,false,true]);assert.deepEqual(await again,[true]);assert.equal(made[0].decoded,true);preloader.dispose();
});
test('selection shaders and first texture/shadow draw happen once in idle time, independently of Next',async()=>{
 let run;const calls=[];const warm=createSelectionWarmup({renderer:{compileAsync:async()=>calls.push('compile'),render:()=>calls.push('render')},scene:{},camera:{},schedule:fn=>(run=fn,1)});
 const done=warm.prepare();assert.equal(warm.prepare(),done);assert.deepEqual(calls,[]);await run();assert.equal(await done,true);assert.deepEqual(calls,['compile','render']);
});
test('leaving before or during shader preparation cancels the hidden draw',async()=>{
 let run,cancelled=false,finishCompile;const calls=[];const warm=createSelectionWarmup({renderer:{render:()=>calls.push('draw')},schedule:fn=>(run=fn,3),cancel:id=>{cancelled=id===3;}});const done=warm.prepare();warm.dispose();assert.equal(await done,false);await run();assert.equal(cancelled,true);assert.deepEqual(calls,[]);
 const next=createSelectionWarmup({renderer:{compileAsync:()=>new Promise(r=>{finishCompile=r;}),render:()=>calls.push('late draw')},schedule:fn=>(run=fn,4)});const pending=next.prepare(),running=run();next.dispose();finishCompile();await running;assert.equal(await pending,false);assert.deepEqual(calls,[]);
});
test('an unavailable precompile falls back to normal selection rendering without rejecting',async()=>{
 let run;const warm=createSelectionWarmup({renderer:{compileAsync:async()=>{throw Error('GPU busy');}},schedule:fn=>(run=fn,1)});const done=warm.prepare();await run();assert.equal(await done,false);
});
function audio(){let running=false,level=.55,on=true,plays=0;const events=new EventTarget(),context=new EventTarget();const out={get running(){return running;},get context(){return context;}};
 const sounds=createIntroSounds({events,output:()=>out,volume:()=>level,enabled:()=>on,sounds:{appear:()=>plays++}});
 return {sounds,events,get plays(){return plays;},unlock(){running=true;context.dispatchEvent(new Event('statechange'));},mute(){on=false;},zero(){level=0;}};
}
test('only the current appearance is retained before browser audio unlock; subsequent pages each chime once',()=>{
 const a=audio();a.sounds.appear();a.sounds.appear();assert.equal(a.plays,0);a.unlock();assert.equal(a.plays,1);a.sounds.appear();assert.equal(a.plays,2);a.sounds.dispose();a.sounds.appear();assert.equal(a.plays,2);
});
test('sound-off, zero volume and disposal discard pending appearances',()=>{
 for(const cancel of ['mute','zero']){const a=audio();a.sounds.appear();a[cancel]();a.unlock();assert.equal(a.plays,0);}
 const a=audio();a.sounds.appear();a.sounds.dispose();a.unlock();assert.equal(a.plays,0);
});

test('a first gesture on Next discards the old queued appearance before browser audio unlock',async()=>{
 const a=audio();a.sounds.appear();a.events.closest=()=>({});a.events.dispatchEvent(new Event('pointerup'));await Promise.resolve();a.unlock();assert.equal(a.plays,0);a.sounds.appear();assert.equal(a.plays,1);a.sounds.dispose();
});
