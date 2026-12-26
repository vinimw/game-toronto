// Spec 0183: memory 15, on the Yonge Street pavement in front of the door of Kream (526 Yonge Street).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KREAM_MEMORY,kreamMemoryAnchors} from '../src/kream-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {villageShopAnchors} from '../src/village-shops.js';
import {hasAura} from '../src/memory-aura.js';
import {SHOP_RADIUS} from '../src/shops.js';

const sector=sectorId(...KREAM_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8')).landmarks;
const shop=landmarks.find(landmark=>landmark.id==='shop-156529595');
const gapTo=(points,[x,z])=>Math.min(...points.slice(0,-1).map((a,i)=>{const b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));

test('the spot is the one in front of the Kream door: on the pavement, outside the buildings, off Yonge Street, at the lat/lon of the shop',()=>{
  const [x,z]=KREAM_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  assert.ok(shop.features.some(f=>f.tags.name==='Kream'),'the shop is the Kream block');
  const door=shop.features.find(f=>f.tags.name==='Kream').point;
  assert.ok(Math.hypot(x-door[0],z-door[1])<14,'a short walk from the Kream door');
  const link=villageShopAnchors([shop]).find(a=>a.id==='shop:kream');
  const apart=Math.hypot(x-link.position[0],z-link.position[1]);
  assert.ok(apart>SHOP_RADIUS+4+.2&&apart<10,'beyond the counter of Kream (E buys there), so the two prompts never overlap, but in front of the same shopfronts');
  assert.ok(!pointInPolygon(KREAM_MEMORY,shop.points),'not inside the shop');
  for(const building of here.buildings)assert.ok(!pointInPolygon(KREAM_MEMORY,building.points),'not inside a building');
  const road=here.roads.filter(r=>r.name==='Yonge Street');
  assert.ok(Math.min(...road.map(r=>gapTo(r.points,KREAM_MEMORY)))>4,'off the road');
});

test('memory 15 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='kream');
  assert.equal(memory.number,15);assert.equal(memory.regionId,'toronto');assert.ok(['toronto','the-beginning'].includes(kindOf(memory)));assert.equal(memory.scene,'kream');assert.ok(hasAura(memory));
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,KREAM_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.kream])assert.ok(LOCKED_FILES.includes(`assets/memories/kream-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/kream.webp'));
  // What moves: eyes, the vine, the neon sign and the tube light, the steam of the mugs, the pistachio glitter, the flecks on his jacket, her tassel.
  for(const layer of ['blink','vine','sign','shoplight','steam','crumbsa','crumbsb','flecksa','flecksb','tassel','glow'])assert.ok(MOTION_LAYERS.kream.includes(layer),layer);
});

test('?spawn=memory-kream starts three steps from the spot, close enough to open the memory; the far one is a short walk away',()=>{
  const [anchor,far]=kreamMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-kream');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,spawn.position)?.memory.id,'kream');
  const gap=Math.hypot(far.position[0]-KREAM_MEMORY[0],far.position[1]-KREAM_MEMORY[1]);
  assert.ok(gap>16&&gap<44,'inside the screen glow, outside the ground glow');
  for(const p of [spawn.position,far.position]){
    assert.ok(!pointInPolygon(p,shop.points),'the starts are outside the shop');
    for(const building of here.buildings)assert.ok(!pointInPolygon(p,building.points),'the starts are outside the buildings');
  }
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-kream-far').position,far.position);
});
