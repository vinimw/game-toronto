// Spec 0123: the sound of the postcard entrance follows the animation and the volume settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {ARRIVE,STAMP_AFTER,createPostcardSounds,soundPath} from '../src/postcard-sounds.js';
import {RARITIES} from '../src/memories.js';
import {ENTRANCE_MS} from '../src/memory-ui.js';

test('the sound is built for the times of the animation',async()=>{
  const css=await readFile(new URL('../src/memory.css',import.meta.url),'utf8');
  for(const [rarity,seconds] of Object.entries(ARRIVE)){
    const rule=css.match(rarity==='normal'?/\.memory-postcard \{[^}]*--arrive: ([\d.]+)s/:new RegExp(`\\.memory-postcard\\[data-rarity=${rarity}\\] \\{[^}]*--arrive: ([\\d.]+)s`));
    assert.equal(Number(rule[1]),seconds,rarity);
  }
  const [,length,delay]=css.match(/animation: postcard-stamp ([\d.]+)s .*?var\(--arrive\) \+ ([\d.]+)s/);
  const impact=Number(css.match(/@keyframes postcard-stamp \{ 0% \{[^}]*\} (\d+)%/)[1])/100;
  assert.ok(Math.abs(Number(delay)+Number(length)*impact-STAMP_AFTER)<.02);
});

test('every rarity has its own sound, longer on rarer cards and light to download',async()=>{
  assert.deepEqual(Object.keys(ARRIVE),Object.keys(RARITIES));
  let last=0;
  for(const rarity of Object.keys(RARITIES)){
    const {size}=await stat(new URL('../public/'+soundPath(rarity),import.meta.url)),seconds=size*8/96000;
    assert.ok(seconds>ENTRANCE_MS[rarity]/1000&&seconds>last,rarity);assert.ok(size<110_000,rarity);last=seconds;
  }
});

test('without Web Audio the postcard opens in silence',()=>assert.equal(createPostcardSounds(),null));

test('it follows the volume, stops when skipped and never starts late',async t=>{
  const log=[],param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(v){this.value=v;}});
  const node=extra=>({connect:to=>to,disconnect(){},...extra});
  class Context{
    state='running';currentTime=0;destination={};
    resume(){return Promise.resolve();}
    createGain(){return node({gain:param()});}
    createBufferSource(){return node({start:(_,offset)=>log.push('start'),stop:()=>log.push('stop')});}
  }
  const saved={},stub=(name,value)=>{saved[name]=Object.getOwnPropertyDescriptor(globalThis,name);Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});};
  stub('AudioContext',Context);stub('AudioBuffer',class{});stub('OfflineAudioContext',class{decodeAudioData(){return Promise.resolve({});}});
  stub('document',{hidden:false,addEventListener(){}});stub('navigator',{userActivation:{hasBeenActive:true}});stub('addEventListener',()=>{});
  let asked=0,answer=()=>Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)});
  stub('fetch',()=>{asked++;return answer();});
  t.after(()=>{for(const [name,d] of Object.entries(saved))if(d)Object.defineProperty(globalThis,name,d);else delete globalThis[name];});

  const sounds=createPostcardSounds();
  sounds.setVolume(0);sounds.prepare('normal');await sounds.play('normal');
  assert.equal(asked,0,'nothing is downloaded with the sounds off');assert.deepEqual(log,[]);
  sounds.setVolume(.55);sounds.prepare('normal');sounds.prepare('normal');await sounds.play('normal');
  assert.equal(asked,1);assert.deepEqual(log,['start']);assert.equal(sounds.state.playing,'normal');
  sounds.stop();assert.deepEqual(log,['start','stop']);assert.equal(sounds.state.playing,null);
  const skipped=sounds.play('rare');sounds.stop();await skipped; // skipped before the file arrived
  assert.deepEqual(log,['start','stop']);
  answer=()=>Promise.reject(Error('offline'));t.mock.method(console,'warn',()=>{});
  await sounds.play('legendary');assert.deepEqual(log,['start','stop']);
});
