// Spec 0175: memory 14, on the footway of Manitoba Drive in front of the main doors of the Coca-Cola Coliseum.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {COLISEUM_MEMORY,coliseumMemoryAnchors} from '../src/coliseum-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';

const sector=sectorId(...COLISEUM_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const arena=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8')).landmarks.find(landmark=>landmark.id==='coca-cola-coliseum');
const gapTo=(points,[x,z])=>Math.min(...points.slice(0,-1).map((a,i)=>{const b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));
// The CNE midway of spec 0174 (a 300 x 70 m strip from [3690,1790] along -18.4 degrees, on the lot north-west of the arena), written out so this spot stays clear of it whichever PR merges first.
const MIDWAY={origin:[3690,1790],angle:-18.4*Math.PI/180,from:-18,to:258,half:35};
const midwayGap=([x,z])=>{
  const dx=x-MIDWAY.origin[0],dz=z-MIDWAY.origin[1],u=dx*Math.cos(MIDWAY.angle)+dz*Math.sin(MIDWAY.angle),v=-dx*Math.sin(MIDWAY.angle)+dz*Math.cos(MIDWAY.angle);
  return Math.hypot(Math.max(MIDWAY.from-u,0,u-MIDWAY.to),Math.max(Math.abs(v)-MIDWAY.half,0));
};

test('the spot is on the footway in front of the main doors: outside the arena, off Manitoba Drive, clear of the midway',()=>{
  const [x,z]=COLISEUM_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  assert.ok(!pointInPolygon(COLISEUM_MEMORY,arena.points),'not inside the arena');
  for(const part of arena.parts)assert.ok(!pointInPolygon(COLISEUM_MEMORY,part.points),'not inside a part of the arena');
  for(const building of here.buildings)assert.ok(!pointInPolygon(COLISEUM_MEMORY,building.points),'not inside a building');
  assert.ok(gapTo(arena.points,COLISEUM_MEMORY)>2.5&&gapTo(arena.points,COLISEUM_MEMORY)<5,'a few metres from the front of the arena');
  const footway=here.walks.find(walk=>walk.osmId===961529680);
  assert.ok(footway&&gapTo(footway.points,COLISEUM_MEMORY)<.5,'on the footway that runs along the front');
  const road=[...here.roads,...here.edge].find(r=>r.name==='Manitoba Drive');
  assert.ok(gapTo(road.points,COLISEUM_MEMORY)>5,'off the road');
  assert.ok(midwayGap(COLISEUM_MEMORY)>30,'clear of the midway');
});

test('memory 14 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='coliseum');
  assert.equal(memory.number,14);assert.equal(memory.regionId,'toronto');assert.equal(kindOf(memory),'the-beginning');assert.equal(memory.scene,'coliseum');assert.ok(hasAura(memory));
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,COLISEUM_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.coliseum])assert.ok(LOCKED_FILES.includes(`assets/memories/coliseum-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/coliseum.webp'));
  // What moves: eyes, the jumbotron and the lights, the players, the fan, the frost, the steam of the hot pot, the flecks on his jacket, her tassel.
  for(const layer of ['blink','board','ribbon','lamps','rink','fan','sparka','sparkb','steam','flecksa','flecksb','tassel','glow'])assert.ok(MOTION_LAYERS.coliseum.includes(layer),layer);
});

test('?spawn=memory-coliseum starts three steps from the spot, close enough to open the memory; the far one is a short walk away',()=>{
  const [anchor,far]=coliseumMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-coliseum');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,spawn.position)?.memory.id,'coliseum');
  const gap=Math.hypot(far.position[0]-COLISEUM_MEMORY[0],far.position[1]-COLISEUM_MEMORY[1]);
  assert.ok(gap>16&&gap<44,'inside the screen glow, outside the ground glow');
  for(const p of [spawn.position,far.position]){
    assert.ok(!pointInPolygon(p,arena.points),'the starts are outside the arena');
    for(const building of here.buildings)assert.ok(!pointInPolygon(p,building.points),'the starts are outside the buildings');
  }
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-coliseum-far').position,far.position);
});
