// Spec 0210: memory 24, the cherry blossoms of High Park (legendary), on the trail through Cherry Hill; and High Park opening in its expanded form by default.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CHERRY_BLOSSOMS_MEMORY,cherryBlossomsMemoryAnchors} from '../src/cherry-blossoms-memory.js';
import {memories,nearbyMemory,rarityOf,kindOf,resolveMemoryPoints} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {hasAura} from '../src/memory-aura.js';
import {HINTS} from '../src/hints/hint-list.js';
import {prepareHighParkMap} from '../src/map-loader.js';
import {createWalkTest} from '../src/movement.js';
import {cherryPlacements} from '../src/cherry-hill-art.js';
import {cherryHill} from '../src/cherry-hill-manifest.js';
import {parkIsExpanded} from '../src/park-mode.js';
import {nearestOnPath} from '../src/geo.js';

const load=async name=>prepareHighParkMap(JSON.parse(await readFile(new URL('../public/data/'+name,import.meta.url))));

test('memory 24 is a legendary one in High Park, with its own album block, its own layers and the proximity highlight',()=>{
  const memory=memories.find(m=>m.id==='cherry-blossoms');
  assert.equal(memory.number,24);assert.equal(memory.regionId,'high-park');assert.equal(rarityOf(memory),'legendary');assert.equal(kindOf(memory),'toronto');
  assert.equal(memory.scene,'cherry-blossoms');assert.equal(memory.motion,'cherry-blossoms');assert.ok(hasAura(memory));assert.deepEqual(memory.at,CHERRY_BLOSSOMS_MEMORY);
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  for(const layer of ['illustration','scene',...MOTION_LAYERS['cherry-blossoms']])assert.ok(LOCKED_FILES.includes(`assets/memories/cherry-blossoms-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/cherry-blossoms.webp'));
  for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS['cherry-blossoms'].includes(layer),layer);
});

test('the spot is on the Cherry Hill trail, among the cherry trees, walkable and clear of every tree and path edge',async()=>{
  const world=await load('high-park-expanded.osm.json'),canWalk=createWalkTest(world.features,world.bbox);
  const [x,z]=CHERRY_BLOSSOMS_MEMORY,[west,north,east,south]=cherryHill.bounds;
  assert.ok(x>west&&x<east&&z>north&&z<south,'inside Cherry Hill');
  assert.ok(canWalk(x,z),'walkable');
  const trail=world.features.find(f=>f.osmId===cherryHill.trailId);
  assert.ok(nearestOnPath([x,z],[trail]).dist<1,'on the trail');
  const trees=cherryPlacements(world),gaps=trees.map(t=>Math.hypot(t.x-x,t.z-z)).sort((a,b)=>a-b);
  assert.ok(gaps[0]>4,'no tree on top of her: '+gaps[0].toFixed(1));
  assert.ok(gaps.filter(g=>g<16).length>=5,'at least five cherry trees within 16 m: '+gaps.filter(g=>g<16).length);
  // The two starts of the test links: both walkable, the near one inside the memory's radius, the far one inside the screen glow and outside the ground glow.
  const [near,far]=cherryBlossomsMemoryAnchors();
  for(const p of [near.position,far.position])assert.ok(canWalk(...p),'start walkable '+p);
  assert.ok(Math.hypot(near.position[0]-x,near.position[1]-z)<4);
  const gap=Math.hypot(far.position[0]-x,far.position[1]-z);assert.ok(gap>16&&gap<44);
  assert.equal(near.id,'memory-cherry-blossoms');assert.equal(far.id,'memory-cherry-blossoms-far');
  // It resolves in the expanded park and opens near it, but the small north snapshot (which does not reach it) has no such point.
  const points=resolveMemoryPoints('high-park',world,canWalk);
  assert.equal(nearbyMemory(points,near.position)?.memory.id,'cherry-blossoms');
  assert.equal(resolveMemoryPoints('high-park',await load('high-park.osm.json'),()=>true).some(p=>p.memory.id==='cherry-blossoms'),false);
});

test('the paid hint sends her to the High Park gate first (the place is inside the park)',()=>{
  const hint=HINTS.find(h=>h.memory==='cherry-blossoms');
  assert.ok(hint&&hint.text.length>20);assert.equal(hint.go.region,'high-park');assert.deepEqual(hint.go.at,CHERRY_BLOSSOMS_MEMORY);
});

test('High Park opens expanded unless a development link asks for the small snapshot',()=>{
  assert.equal(parkIsExpanded(''),true);assert.equal(parkIsExpanded('?park=expanded'),true);assert.equal(parkIsExpanded('?foo=1'),true);
  assert.equal(parkIsExpanded('?park=basic'),false);
});
