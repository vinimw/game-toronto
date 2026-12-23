// Spec 0120: the sounds of the apartment.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as synth from '../src/home/home-sound-synth.js';
import {createFootfalls,placeSound} from '../src/home/home-sounds.js';
import {FLAGS,LEVELS,SETTINGS_KEY,createSettings} from '../src/settings.js';
import {COFFEE,DISHES} from '../src/home/home-actions.js';

const {RATE}=synth;
test('every sound is audible, never clips, and ends in silence unless it repeats',()=>{
  const once={doorbell:synth.doorbell(),plate:synth.plate(),done:synth.coffeeDone()};
  for(const floor of ['wood','tile','deck'])for(const seed of [1,2,3,4])once[floor+seed]=synth.step(floor,seed);
  for(const [name,data] of Object.entries({...once,cooking:synth.cooking(),coffee:synth.coffee()})){
    let peak=0;for(const v of data){assert.ok(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));}
    assert.ok(peak>.3&&peak<=.9,name+' '+peak);
    if(name in once)assert.ok(Math.abs(data.at(-1))<1e-3,name);
  }
  assert.deepEqual(synth.step('wood',1),synth.step('wood',1));assert.notDeepEqual(synth.step('wood',1),synth.step('wood',2));
});

test('cooking and brewing repeat without a click for as long as they take',()=>{
  for(const [data,[from,to],seconds] of [[synth.cooking(),synth.COOK_LOOP,DISHES[0].seconds],[synth.coffee(),synth.COFFEE_LOOP,COFFEE.seconds]]){
    assert.equal(data.length,Math.round(to*RATE));assert.ok(to>=seconds,'heard once before it repeats');
    let usual=0;for(let i=Math.round(from*RATE)+1;i<data.length;i++)usual=Math.max(usual,Math.abs(data[i]-data[i-1]));
    assert.ok(Math.abs(data[Math.round(from*RATE)]-data.at(-1))<=usual,'the jump back is no bigger than its own texture');
  }
});

test('one step is heard each time a foot lands, and none while standing',()=>{
  const falls=createFootfalls();let steps=0;
  const walk=(seconds,fps,moving=true)=>{for(let i=0;i<seconds*fps;i++){const t=i/fps*Math.PI*2,foot=p=>({ahead:.3*Math.sin(p),height:.12+Math.max(0,Math.cos(p))*.12});steps+=falls([foot(t),foot(t+Math.PI)],moving,1/fps).length;}};
  walk(5,60);assert.ok(steps>=9&&steps<=10,'two a second: '+steps);steps=0;walk(5,60,false);assert.equal(steps,0);
  walk(5,12);assert.ok(steps>=9&&steps<=11,'also at 12 frames per second: '+steps);
  steps=0;const shuffle=createFootfalls();for(let i=0;i<60;i++)steps+=shuffle([{ahead:Math.sin(i)*.02,height:.12},{ahead:0,height:.12}],true,1/60).length;assert.equal(steps,0,'a small shuffle is not a step');
});

test('sounds get quieter with distance and come from their side',()=>{
  assert.ok(placeSound([1,0],[0,0],0).gain>placeSound([8,0],[0,0],0).gain);
  assert.ok(placeSound([5,0],[0,0],0).pan>0);assert.ok(placeSound([-5,0],[0,0],0).pan<0);
  assert.ok(placeSound([5,0],[0,0],Math.PI).pan<0,'behind her the sides swap');
  assert.ok(placeSound([0,40],[0,0],0,{least:.55}).gain>=.55,'the doorbell reaches every room');
});

test('sound and volume are settings: on by default, kept, and safe against a damaged save',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},s=createSettings(storage);
  assert.equal(FLAGS.sounds.default,true);assert.equal(s.get('soundVolume'),LEVELS.soundVolume.default);
  assert.ok(s.set('sounds',false)&&s.set('soundVolume',.25));assert.equal(s.set('soundVolume',3),false);
  assert.equal(createSettings(storage).get('sounds'),false);assert.equal(createSettings(storage).get('soundVolume'),.25);
  data.set(SETTINGS_KEY,'{"soundVolume":"loud","sounds":7}');assert.equal(createSettings(storage).get('soundVolume'),.7);assert.equal(createSettings(storage).get('sounds'),true);
});
