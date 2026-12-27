// Spec 0193: memory 21, on the lawn in front of Gate 14 of the Rogers Centre (the Blue Jays' stadium).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ROGERS_CENTRE_MEMORY,rogersCentreMemoryAnchors} from '../src/rogers-centre-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {HINTS} from '../src/hints/hint-list.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';

const read=url=>JSON.parse(readFileSync(new URL(url,import.meta.url),'utf8'));
const landmarks=read('../public/data/toronto-landmarks.json').landmarks;
const stadium=landmarks.find(l=>l.id==='rogers-centre');
const sectorOf=point=>{const id=sectorId(...point);return read(`../public/data/toronto-context/toronto_${id.slice('toronto:'.length).replace(':','_')}.json`);};
const gapTo=(points,[x,z])=>Math.min(...points.slice(0,-1).map((a,i)=>{const b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));

test('memory 21: the spot is on the pavement in front of Gate 14, outside the stadium and off the road',()=>{
  const spot=ROGERS_CENTRE_MEMORY,gate=stadium.entrances.find(e=>e.name==='Gate 14');
  assert.ok(stadium&&gate,'the Rogers Centre and its Gate 14 are on the map');
  assert.ok(!pointInPolygon(spot,stadium.points),'not inside the stadium outline');
  assert.ok(Math.hypot(spot[0]-gate.point[0],spot[1]-gate.point[1])<20,'in front of the gate');
  const here=sectorOf(spot);
  for(const b of here.buildings)assert.ok(!pointInPolygon(spot,b.points),'not inside a building');
  assert.ok(here.walks.some(walkway=>gapTo(walkway.points,spot)<6),'a footway runs by the spot');
  for(const road of [...here.roads,...here.edge].filter(r=>['primary','secondary','tertiary','residential'].includes(r.kind??r.highway)))assert.ok(gapTo(road.points,spot)>6,'off the roadway');
  // The two starts of the test links: three steps from the spot (inside its radius), and a short walk away, both outside the stadium.
  const [near,far]=rogersCentreMemoryAnchors();
  for(const p of [near.position,far.position]){assert.ok(!pointInPolygon(p,stadium.points),'the starts are outside the stadium');for(const b of here.buildings)assert.ok(!pointInPolygon(p,b.points));}
  const gapFar=Math.hypot(far.position[0]-spot[0],far.position[1]-spot[1]);
  assert.ok(gapFar>16&&gapFar<44,'inside the screen glow, outside the ground glow');
  assert.equal(near.id,'memory-rogers-centre');assert.equal(far.id,'memory-rogers-centre-far');
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-rogers-centre').position,near.position);
  assert.deepEqual(spawnPoint({landmarks:[]},'memory-rogers-centre-far').position,far.position);
  assert.equal(nearbyMemory(resolveMemoryPoints('toronto',{mode:'osm'},()=>true),near.position)?.memory.id,'rogers-centre','close enough to open it');
});

test('memory 21 has its own album block, its own card layers, the highlight of the city and a paid hint',()=>{
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  const memory=memories.find(m=>m.id==='rogers-centre'),id='rogers-centre';
  assert.equal(memory.number,21);assert.equal(memory.regionId,'toronto');assert.equal(kindOf(memory),'toronto');assert.equal(memory.scene,id);assert.equal(memory.motion,id);assert.ok(hasAura(memory));
  assert.equal(memory.trigger,undefined,'no interaction of its own');
  assert.deepEqual(memory.at,ROGERS_CENTRE_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS[id]])assert.ok(LOCKED_FILES.includes(`assets/memories/${id}-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes(`assets/memories/album/${id}.webp`));
  for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS[id].includes(layer),layer);
  const hint=HINTS.find(h=>h.memory===id);
  assert.ok(hint&&hint.text&&hint.place,'the paid hint is in the list');assert.deepEqual(hint.go.at,ROGERS_CENTRE_MEMORY);
});
