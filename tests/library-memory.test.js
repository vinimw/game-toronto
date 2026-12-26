// Spec 0155: memory 11, on the Yonge Street pavement in front of the main entrance of the Toronto Reference Library.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REFERENCE_LIBRARY_MEMORY,libraryMemoryAnchors} from '../src/library-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';

const sector=sectorId(...REFERENCE_LIBRARY_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const library=here.buildings.find(building=>building.tags?.name==='Toronto Reference Library');

test('the spot is on the pavement just outside the west front of the library, on Yonge Street, clear of buildings',()=>{
  assert.ok(library,'the library is on the map');
  const [x,z]=REFERENCE_LIBRARY_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  for(const building of here.buildings)assert.ok(!pointInPolygon(REFERENCE_LIBRARY_MEMORY,building.points),'not inside a building');
  const gap=Math.min(...library.points.slice(0,-1).map((a,i)=>{const b=library.points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));
  assert.ok(gap<4,'within a few metres of the front of the library');
  const yonge=here.roads.filter(road=>road.name==='Yonge Street');
  assert.ok(yonge.some(road=>road.points.some(([rx,rz])=>Math.hypot(rx-x,rz-z)<30)),'next to Yonge Street');
});

test('memory 11 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='reference-library');
  assert.equal(memory.number,11);assert.equal(memory.regionId,'toronto');assert.equal(memory.scene,'library');assert.ok(hasAura(memory));
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,REFERENCE_LIBRARY_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.library])assert.ok(LOCKED_FILES.includes(`assets/memories/library-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/library.webp'));
  // What the owner asked to see move: eyes, hands, a flickering light and something in the background.
  for(const layer of ['blink','writing','taphand','lamplight','dust','fernl'])assert.ok(MOTION_LAYERS.library.includes(layer),layer);
});

test('?spawn=memory-library starts three steps from the spot, close enough to open the memory; the far one is a short walk away',()=>{
  const [anchor,far]=libraryMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-library');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,spawn.position)?.memory.id,'reference-library');
  const gap=Math.hypot(far.position[0]-REFERENCE_LIBRARY_MEMORY[0],far.position[1]-REFERENCE_LIBRARY_MEMORY[1]);
  assert.ok(gap>16&&gap<44,'inside the screen glow, outside the ground glow');
  for(const building of here.buildings)assert.ok(!pointInPolygon(far.position,building.points),'the far start is outside buildings');
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-library-far').position,far.position);
});
