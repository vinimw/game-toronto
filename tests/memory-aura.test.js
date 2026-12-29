import test from 'node:test';
import assert from 'node:assert/strict';
import {hasAura,memoryAura,strongestAura} from '../src/memory-aura.js';
import {memories} from '../src/memories.js';

// Spec 0152: the warning grows as the player walks towards a closed memory.
test('the aura grows steadily as the player gets closer',()=>{
  const radius=4,stages=[80,40,25,15,8,4].map(d=>memoryAura(d,radius));
  assert.deepEqual(stages[0],{screen:0,ground:0,object:0,settle:0});
  for(const key of ["screen","ground","object","settle"])for(let i=1;i<stages.length;i++)assert.ok(stages[i][key]>=stages[i-1][key]);
  assert.equal(stages.at(-1).screen,1);assert.equal(stages.at(-1).ground,1);assert.equal(stages.at(-1).object,1);
  assert.ok(memoryAura(40,radius).screen>0&&memoryAura(40,radius).ground===0,'the screen warms up before the ground shines');
  assert.ok(memoryAura(30,radius).object>0&&memoryAura(30,radius).ground>=memoryAura(30,radius).object,'the ground is lit no later than the postcard');
});

test('the blinking calms down as she arrives and is gone inside the radius',()=>{
  assert.equal(memoryAura(30,4).settle,0);
  assert.ok(memoryAura(6,4).settle>0&&memoryAura(6,4).settle<1);
  assert.equal(memoryAura(4,4).settle,1);
});

test('only closed memories with the aura switch on the screen filter',()=>{
  const point=aura=>({memory:{id:'m',radius:4,regionId:'toronto',aura},position:[0,0]});
  assert.ok(strongestAura([point(true)],[2,0],()=>false).screen>.9);
  assert.equal(strongestAura([point(true)],[2,0],()=>true).screen,0);
  assert.equal(strongestAura([point(false)],[2,0],()=>false).screen,0);
});

test('city memories have an aura except the existing Line 5 marker; home memories do not',()=>{
  for(const memory of memories)assert.equal(hasAura(memory),memory.id!=='second-home'&&memory.regionId!=='parkwood-home'&&(!memory.trigger||memory.id==='riverdale'),memory.id);
  assert.equal(hasAura({regionId:'toronto',trigger:{type:'purchase'}}),false,'memories that open by an interaction have no spot');
  assert.ok(memories.some(memory=>memory.id==='loblaws-market'&&hasAura(memory)));
  assert.ok(memories.some(memory=>memory.id==='park-bench'&&hasAura(memory)));
  assert.ok(memories.some(memory=>memory.id==='casa-loma'&&hasAura(memory)));
  assert.equal(hasAura({regionId:'toronto'}),true,'a memory added later has it by default');
  assert.equal(hasAura({regionId:'toronto',aura:false}),false);
});

test('?spawn=memory-market-far starts far enough away to see everything build up: nothing is lit yet',async()=>{
  const {spawnPoint}=await import('../src/spawn-link.js'),{LOBLAWS_MEMORY}=await import('../src/loblaws-memory.js');
  const spawn=spawnPoint({landmarks:[]},'memory-market-far'),gap=Math.hypot(spawn.position[0]-LOBLAWS_MEMORY[0],spawn.position[1]-LOBLAWS_MEMORY[1]);
  const aura=memoryAura(gap,4);
  assert.ok(gap>50&&gap<56);
  assert.ok(aura.screen<.3&&aura.ground===0&&aura.object===0,'far enough to see the postcard appear');
});

test('the memory hum swells with the dark of the screen, and stays soft and steady once she arrives',async()=>{
  const {humLevel,HUM}=await import('../src/memory-hum.js');
  assert.ok(humLevel(1,1,0)>humLevel(1,0,0),'louder at the darkest moment');
  assert.ok(humLevel(1,.5,0)>humLevel(.2,.5,0),'louder when closer');
  assert.equal(humLevel(1,0,1),humLevel(1,1,1),'steady when settled');
  assert.equal(humLevel(0,1,0),0);
  assert.ok(humLevel(1,1,0)<=1&&HUM.gain<=.2,'quiet');
});
