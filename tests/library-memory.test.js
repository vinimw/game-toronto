// Spec 0155: memory 11, on the Bathurst Street pavement in front of the entrance of the Wychwood Library.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WYCHWOOD_MEMORY,libraryMemoryAnchors} from '../src/library-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';

const sector=sectorId(...WYCHWOOD_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const library=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8')).landmarks.find(landmark=>landmark.id==='wychwood-library');

test('the spot is on the pavement just outside the Bathurst Street front of the library, clear of buildings',()=>{
  assert.ok(library,'the library is on the map');
  assert.ok(!pointInPolygon(WYCHWOOD_MEMORY,library.points),'not inside the library');
  const [x,z]=WYCHWOOD_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  for(const building of here.buildings)assert.ok(!pointInPolygon(WYCHWOOD_MEMORY,building.points),'not inside a building');
  const gap=Math.min(...library.points.slice(0,-1).map((a,i)=>{const b=library.points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));
  assert.ok(gap<4,'within a few metres of the front of the library');
  const bathurst=here.roads.filter(road=>road.name==='Bathurst Street');
  assert.ok(bathurst.some(road=>road.points.some(([rx,rz])=>Math.hypot(rx-x,rz-z)<40)),'next to Bathurst Street');
});

test('memory 11 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='wychwood-library');
  assert.equal(memory.number,11);assert.equal(memory.regionId,'toronto');assert.equal(memory.scene,'library');assert.ok(hasAura(memory));
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,WYCHWOOD_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.library])assert.ok(LOCKED_FILES.includes(`assets/memories/library-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/library.webp'));
  // What the owner asked to see move: eyes, hands, a flickering light and something in the background.
  for(const layer of ['blink','writing','taphand','lamplight','dust','fernl'])assert.ok(MOTION_LAYERS.library.includes(layer),layer);
});

test('?spawn=memory-library starts three steps from the spot, close enough to open the memory; the far one is a short walk away',()=>{
  const [anchor,far]=libraryMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-library');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,spawn.position)?.memory.id,'wychwood-library');
  const gap=Math.hypot(far.position[0]-WYCHWOOD_MEMORY[0],far.position[1]-WYCHWOOD_MEMORY[1]);
  assert.ok(gap>16&&gap<44,'inside the screen glow, outside the ground glow');
  assert.ok(!pointInPolygon(far.position,library.points)&&!pointInPolygon(spawn.position,library.points),'the starts are outside the library');
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-library-far').position,far.position);
});
