// Spec 0212: memory 22, in the middle of the CNE Midway lane just short of the FOOD & TREATS arch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CNE_MEMORY,cneMemoryAnchors,cneLane} from '../src/cne-memory.js';
import {LANE,onPaving} from '../src/cne-midway.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf,rarityOf} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';
import {HINTS} from '../src/hints/hint-list.js';

test('memory 22: the spot is on the midway lane, clear of the stalls, and both test starts are on the lane',()=>{
  const {u,v}=cneLane(CNE_MEMORY);
  assert.ok(Math.abs(v)<1.5&&u>70&&u<90,'in the middle of the lane, before the arch');
  assert.ok(Math.abs(v)<LANE.halfWidth-3,'well away from the stalls on both sides');
  const [near,far]=cneMemoryAnchors();
  assert.equal(near.id,'memory-cne');assert.equal(far.id,'memory-cne-far');
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-cne').position,near.position);
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-cne-far').position,far.position);
  for(const p of [near.position,far.position])assert.ok(Math.abs(cneLane(p).v)<1.5&&onPaving(...Object.values(cneLane(p))),'on the lane paving');
  const gapFar=Math.hypot(far.position[0]-CNE_MEMORY[0],far.position[1]-CNE_MEMORY[1]);
  assert.ok(gapFar>16&&gapFar<44,'inside the screen glow, outside the ground glow');
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,near.position)?.memory.id,'cne','close enough to open it');
  assert.equal(nearbyMemory(points,far.position),null,'not from the far start');
});

test('memory 22 has its own album block, a normal card with its layers, the highlight of the city and a paid hint',()=>{
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length);
  const memory=memories.find(m=>m.id==='cne');
  assert.equal(memory.number,22);assert.equal(memory.regionId,'toronto');assert.equal(kindOf(memory),'toronto');assert.equal(rarityOf(memory),'normal');
  assert.equal(memory.scene,'cne');assert.equal(memory.motion,'cne');assert.ok(hasAura(memory));assert.deepEqual(memory.at,CNE_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.cne])assert.ok(LOCKED_FILES.includes(`assets/memories/cne-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/cne.webp'));
  for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS.cne.includes(layer),layer);
  const hint=HINTS.find(h=>h.memory==='cne');
  assert.ok(hint&&hint.go.at===CNE_MEMORY);
});
