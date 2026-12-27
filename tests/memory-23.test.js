// Spec 0213: memory 23 on the Woodbine Beach boardwalk, in its own region (reached by subway), with the sunflower planter beside the spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WOODBINE_MEMORY,WOODBINE_WALK,SUNFLOWER_PLANTER,woodbineMemoryAnchors} from '../src/woodbine-memory.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf,rarityOf} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {regionManifest,WOODBINE_ORIGIN} from '../src/regions.js';
import {HINTS} from '../src/hints/hint-list.js';
import {pointInPolygon} from '../src/geo.js';
import {hasAura} from '../src/memory-aura.js';

const data=JSON.parse(readFileSync(new URL('../public/data/woodbine-beach.osm.json',import.meta.url)));
const gapTo=(points,[x,z])=>Math.min(...points.slice(0,-1).map((a,i)=>{const b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));
const walks=data.features.filter(f=>f.tags?.boardwalk==='yes');

test('the spot is on the boardwalk deck, outside every building and off the water, and the walk direction matches the boardwalk there',()=>{
  assert.ok(Math.min(...walks.map(w=>gapTo(w.points,WOODBINE_MEMORY)))<2.8,'on the deck (5.6 m wide)');
  for(const b of data.features.filter(f=>f.kind==='building'))assert.ok(!pointInPolygon(WOODBINE_MEMORY,b.points),'not in a building');
  for(const w of data.features.filter(f=>f.kind==='water'))assert.ok(!pointInPolygon(WOODBINE_MEMORY,w.points),'not in the lake');
  const line=walks.find(w=>gapTo(w.points,WOODBINE_MEMORY)<2.8).points;
  const i=line.findIndex((p,k)=>k&&gapTo([line[k-1],p],WOODBINE_MEMORY)<2.8),a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  assert.ok(Math.abs(((b[0]-a[0])*WOODBINE_WALK[0]+(b[1]-a[1])*WOODBINE_WALK[1])/l)>.99,'WOODBINE_WALK runs along the boardwalk');
  assert.ok(Math.abs(Math.hypot(...WOODBINE_WALK)-1)<.01);
  // The planter stands just off the deck, a little way from the spot.
  const gap=gapTo(line,SUNFLOWER_PLANTER.at);assert.ok(gap>2.8&&gap<4.2,gap+' m from the middle of the deck');
});

test('the test links start on the boardwalk, close to and far from the spot, as entries of the region',()=>{
  const [near,far]=woodbineMemoryAnchors();
  assert.deepEqual([near.spawn,far.spawn],['memory-woodbine','memory-woodbine-far']);
  assert.ok(Math.hypot(near.position[0]-WOODBINE_MEMORY[0],near.position[1]-WOODBINE_MEMORY[1])<4);
  const gapFar=Math.hypot(far.position[0]-WOODBINE_MEMORY[0],far.position[1]-WOODBINE_MEMORY[1]);assert.ok(gapFar>16&&gapFar<44);
  for(const a of [near,far]){assert.ok(Math.min(...walks.map(w=>gapTo(w.points,a.position)))<2.8);assert.ok(regionManifest['woodbine-beach'].entries[a.id],a.id);}
  assert.ok(WOODBINE_ORIGIN);
  const points=resolveMemoryPoints('woodbine-beach',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,near.position)?.memory.id,'woodbine','close enough to open it');
  assert.equal(nearbyMemory(points,far.position),null);
  assert.deepEqual(resolveMemoryPoints('toronto',{mode:'osm'},()=>true).filter(p=>p.memory.id==='woodbine'),[]);
});

test('memory 23 is a normal card in its own album block with the proximity highlight, and its layers and paid hint',()=>{
  const memory=memories.find(m=>m.id==='woodbine');
  assert.equal(memory.number,23);assert.equal(memory.regionId,'woodbine-beach');assert.equal(rarityOf(memory),'normal');assert.equal(kindOf(memory),'toronto');
  assert.equal(memory.scene,'woodbine');assert.equal(memory.motion,'woodbine');assert.ok(hasAura(memory));assert.deepEqual(memory.at,WOODBINE_MEMORY);
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.woodbine])assert.ok(LOCKED_FILES.includes(`assets/memories/woodbine-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/woodbine.webp'));
  for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS.woodbine.includes(layer));
  const hint=HINTS.find(h=>h.memory==='woodbine');
  assert.ok(hint&&hint.go.region==='woodbine-beach'&&hint.go.at===WOODBINE_MEMORY&&/^[A-Za-z]/.test(hint.text));
});
