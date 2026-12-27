// Spec 0120: the sounds of the apartment.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as synth from '../src/home/home-sound-synth.js';
import {placeSound} from '../src/home/home-sounds.js';
import {STEP_CLIPS,STEP_CLIP_SECONDS,createStepClock,cutClips} from '../src/audio-output.js';
import {FLAGS,LEVELS,SETTINGS_KEY,createSettings} from '../src/settings.js';
import {COFFEE,DISHES} from '../src/home/home-actions.js';

const {RATE}=synth;
test('every sound is audible, never clips, and ends in silence unless it repeats',()=>{
  const once={doorbell:synth.doorbell(),phoneOrder:synth.phoneOrder(),plate:synth.plate(),eating:synth.eating(),drinking:synth.drinking(),done:synth.coffeeDone()};
  for(const floor of ['wood','tile'])for(const seed of [1,2,3,4])once[floor+seed]=synth.step(floor,seed);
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

test('each step is booked for the moment the foot lands, whatever the frame rate and the delay of the speakers',()=>{
  for(const fps of [60,30,12])for(const latency of [0,.04,.2]){
    const clock=createStepClock({picture:0}),rate=1.2,dt=1/fps,heard=[];
    for(let i=0;i<5*fps;i++){const t=i*dt,wait=clock({phase:t*rate%1,rate},dt,latency);if(wait!==null)heard.push(t+wait+latency);}
    const label=fps+' fps, '+latency+' s';
    assert.ok(heard.length>=11&&heard.length<=12,label+': '+heard.length);
    heard.forEach((at,i)=>assert.ok(Math.abs(at-(i+1)*.5/rate)<.002,label+': step '+i+' at '+at));
  }
});

test('standing, starting and changing clips make no extra step',()=>{
  const clock=createStepClock({picture:0}),walk=phase=>clock({phase,rate:1},1/60);
  assert.equal(clock(null,1/60),null);assert.equal(clock({phase:.49,rate:0},1/60),null);
  assert.equal(walk(0),null,'the first frame of a walk is not a landing');assert.equal(walk(.02),null);
  assert.equal(walk(.7),null,'a jump inside the clip');
  assert.ok(walk(.96)>.03);assert.equal(walk(.98),null,'booked once');assert.equal(walk(.01),null);
  assert.equal(clock(null,1/60),null);assert.equal(walk(.1),null);
});

test('the balcony steps are clean cuts of the recording: they start at once and end in silence',async()=>{
  const file=await readFile(new URL('../public/assets/home/balcony-steps.wav',import.meta.url));
  const steps=cutClips(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),STEP_CLIPS,STEP_CLIP_SECONDS);
  assert.equal(steps.length,STEP_CLIPS);assert.ok(file.length<50_000);
  for(const {rate,data} of steps){
    const peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);assert.ok(peak>.5&&peak<=.9);
    assert.ok(data.findIndex(v=>Math.abs(v)>peak*.3)/rate<.012);assert.ok(Math.abs(data.at(-1))<1e-3);
  }
  assert.throws(()=>cutClips(file.buffer.slice(file.byteOffset,file.byteOffset+1044),STEP_CLIPS,STEP_CLIP_SECONDS),/incomplete/);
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
  data.set(SETTINGS_KEY,'{"soundVolume":"loud","sounds":7}');assert.equal(createSettings(storage).get('soundVolume'),LEVELS.soundVolume.default);assert.equal(createSettings(storage).get('sounds'),true);
});
