// Spec 0169: memory 12, on the Spring Garden Avenue pavement in front of the door of Mujae Korean Bistro.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MUJAE_MEMORY,mujaeMemoryAnchors} from '../src/mujae-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';
import {villageShopAnchors,shopPatioObstacles} from '../src/village-shops.js';

const sector=sectorId(...MUJAE_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8')).landmarks;
const row=landmarks.find(landmark=>landmark.osmId===661193593);
const gapTo=(points,[x,z])=>Math.min(...points.slice(0,-1).map((a,i)=>{const b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));

test('the spot is on the pavement just outside the Spring Garden Avenue front of the bistro block, clear of buildings and patios',()=>{
  assert.ok(row,'the shop block is on the map');
  assert.ok(!pointInPolygon(MUJAE_MEMORY,row.points),'not inside the shop block');
  const [x,z]=MUJAE_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  for(const building of here.buildings)assert.ok(!pointInPolygon(MUJAE_MEMORY,building.points),'not inside a building');
  assert.ok(gapTo(row.points,MUJAE_MEMORY)<4.5,'within a few metres of the front of the block');
  const road=here.roads.find(r=>r.name==='Spring Garden Avenue');
  assert.ok(road.points.some(([rx,rz])=>Math.hypot(rx-x,rz-z)<20),'next to Spring Garden Avenue');
  const door=villageShopAnchors(landmarks).find(a=>a.id==='shop:mujae-korean-bistro');
  assert.ok(Math.hypot(door.position[0]-x,door.position[1]-z)<2,'at the door of the bistro');
  for(const o of shopPatioObstacles(landmarks))assert.ok(Math.hypot(o.x-x,o.z-z)>Math.max(o.halfX,o.halfZ)+.6,'clear of the patios');
});

test('memory 12 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='mujae');
  assert.equal(memory.number,12);assert.equal(memory.regionId,'toronto');assert.equal(memory.kind,'the-beginning');assert.equal(memory.scene,'mujae');assert.ok(hasAura(memory));
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,MUJAE_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.mujae])assert.ok(LOCKED_FILES.includes(`assets/memories/mujae-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/mujae.webp'));
  // What the owner asked to see move: eyes, hands, a light that flickers now and then, snow, the tower, headlights, breath.
  for(const layer of ['blink','hands','sign','xmasa','xmasb','snowa','snowb','snowc','tower','street','puffa','puffb','tassel'])assert.ok(MOTION_LAYERS.mujae.includes(layer),layer);
});

test('?spawn=memory-mujae starts three steps from the spot, close enough to open the memory; the far one is a short walk away',()=>{
  const [anchor,far]=mujaeMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-mujae');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,spawn.position)?.memory.id,'mujae');
  const gap=Math.hypot(far.position[0]-MUJAE_MEMORY[0],far.position[1]-MUJAE_MEMORY[1]);
  assert.ok(gap>16&&gap<44,'inside the screen glow, outside the ground glow');
  assert.ok(!pointInPolygon(far.position,row.points)&&!pointInPolygon(spawn.position,row.points),'the starts are outside the shop block');
  for(const building of here.buildings)for(const p of [spawn.position,far.position])assert.ok(!pointInPolygon(p,building.points),'the starts are outside the buildings');
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-mujae-far').position,far.position);
});
