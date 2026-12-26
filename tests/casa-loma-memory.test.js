// Spec 0154: memory 10, on the forecourt of Casa Loma in front of the main entrance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hasAura} from '../src/memory-aura.js';
import {CASA_LOMA_MEMORY,casaLomaMemoryAnchors} from '../src/casa-loma-memory.js';
import {CASA_LOMA_ID,casaLomaEntrance} from '../src/casa-loma.js';
import {memories,nearbyMemory,resolveMemoryPoints} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';

const sector=sectorId(...CASA_LOMA_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8')).landmarks;

test('the spot is the discovery point in front of the porte-cochère, clear of buildings',()=>{
  const [x,z]=CASA_LOMA_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  const door=casaLomaEntrance(landmarks.find(l=>l.id===CASA_LOMA_ID)).point;
  assert.ok(Math.hypot(x-door[0],z-door[1])<1,'on the entrance point of spec 0085');
  for(const building of here.buildings)assert.ok(!pointInPolygon(CASA_LOMA_MEMORY,building.points),'not inside a building');
});

test('memory 10 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='casa-loma');
  assert.equal(memory.number,10);assert.equal(memory.regionId,'toronto');assert.equal(memory.scene,'castle');assert.ok(hasAura(memory));
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,CASA_LOMA_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.castle])assert.ok(LOCKED_FILES.includes(`assets/memories/castle-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/castle.webp'));
});

test('?spawn=memory-castle starts three steps north of the spot, close enough to open the memory; the far one is a short walk away',()=>{
  const [anchor,far]=casaLomaMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-castle');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,spawn.position)?.memory.id,'casa-loma');
  const gap=Math.hypot(far.position[0]-CASA_LOMA_MEMORY[0],far.position[1]-CASA_LOMA_MEMORY[1]);
  assert.ok(gap>16&&gap<44,'inside the screen glow, outside the ground glow');
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-castle-far').position,far.position);
});
