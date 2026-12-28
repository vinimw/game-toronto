// Spec 0226: memory 26 on the lawn of Centre Island, with the set of orange rental bikes beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ISLAND_MEMORY,ISLAND_BIKES,ISLAND_BIKES_SECTOR,islandMemoryAnchors} from '../src/island-memory.js';
import {islandBikesObstacles} from '../src/island-bikes.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf,rarityOf,ALBUM_SLOTS} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';
import {HINTS} from '../src/hints/hint-list.js';
import {sectorId} from '../src/toronto-sectors.js';

test('memory 26 waits where the owner stood on Centre Island, and both test starts look at it',()=>{
  assert.deepEqual(ISLAND_MEMORY,[7259,3591]);
  const [near,far]=islandMemoryAnchors();
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-island').position,near.position);
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-island-far').position,far.position);
  const gap=p=>Math.hypot(p[0]-ISLAND_MEMORY[0],p[1]-ISLAND_MEMORY[1]);
  assert.ok(gap(near.position)<4.5);assert.ok(gap(far.position)>16&&gap(far.position)<44,'inside the screen glow, outside the ground glow');
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,near.position)?.memory.id,'island','close enough to open it');
  assert.equal(nearbyMemory(points,far.position),null);
});

test('the orange bikes stand beside the spot, inside one sector, and block the way',()=>{
  const [bx,bz]=ISLAND_BIKES.centre,gap=Math.hypot(bx-ISLAND_MEMORY[0],bz-ISLAND_MEMORY[1]);
  assert.ok(gap>4&&gap<12,gap+' m from the spot');
  assert.equal(ISLAND_BIKES_SECTOR,sectorId(bx,bz));
  // the whole rack (a 1.9 m by 3.8 m footprint) is in the same 200 m sector as its middle
  for(const [dx,dz] of [[-2,-2],[2,-2],[2,2],[-2,2]])assert.equal(sectorId(bx+dx,bz+dz),ISLAND_BIKES_SECTOR);
  const [wall]=islandBikesObstacles();
  assert.equal(wall.sector,ISLAND_BIKES_SECTOR);assert.ok(wall.halfX>1.5&&wall.halfZ>.8);
  const near=islandMemoryAnchors()[0].position;
  assert.ok(Math.hypot(near[0]-bx,near[1]-bz)>wall.halfX+.5,'the near start is not inside the rack');
  assert.equal(ISLAND_BIKES.count,6);
});

test('memory 26 has its own album block (the demo memory moved after it), a normal card with its layers, the highlight and a paid hint',()=>{
  const memory=memories.find(m=>m.id==='island');
  assert.equal(memory.number,26);assert.equal(memory.regionId,'toronto');assert.equal(kindOf(memory),'toronto');assert.equal(rarityOf(memory),'normal');
  assert.equal(memory.scene,'island');assert.equal(memory.motion,'island');assert.ok(hasAura(memory));assert.deepEqual(memory.at,ISLAND_MEMORY);
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length);
  assert.ok(memories.every(m=>m.number<=ALBUM_SLOTS));
  for(const layer of ['illustration','scene',...MOTION_LAYERS.island])assert.ok(LOCKED_FILES.includes(`assets/memories/island-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/island.webp'));
  for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS.island.includes(layer),layer);
  const hint=HINTS.find(h=>h.memory==='island');
  assert.ok(hint&&hint.go.at===ISLAND_MEMORY&&/^[A-Za-z]/.test(hint.text));
});
