// Spec 0146: the park bench of memory 08 in Sir Winston Churchill Park.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PARK_BENCH,PARK_BENCH_MEMORY,PARK_BENCH_SECTOR,benchPoint,buildParkBench,parkBenchAnchors,parkBenchObstacles} from '../src/park-bench.js';
import {memories,nearbyMemory,resolveMemoryPoints} from '../src/memories.js';
import {nearSegment} from '../src/geo.js';
import * as THREE from 'three';
import {createMesher} from '../src/dressing-mesher.js';
import {bench} from '../src/dressing-props.js';
import {spawnPoint} from '../src/spawn-link.js';

const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${PARK_BENCH_SECTOR.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));

test('the bench stands in the sector that draws it, and only there',()=>{
  const [x,z]=PARK_BENCH.point,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);assert.equal(buildParkBench('toronto:0:0'),null);
  assert.ok(parkBenchObstacles().every(o=>o.sector===PARK_BENCH_SECTOR));
});

test('it faces Spadina Rd square on, and the memory is on the walkable side in front of the seat',()=>{
  const [fx,fz]=PARK_BENCH.facing,[x,z]=PARK_BENCH.point;assert.ok(Math.abs(Math.hypot(fx,fz)-1)<.001);
  // Spadina Rd runs along (22.3, 79.1) through (4383, -3454) here: the bench is square to it and looks at it.
  const road=[22.3,79.1],length=Math.hypot(...road);
  assert.ok(Math.abs((road[0]*fx+road[1]*fz)/length)<.02,'square to the road');
  assert.ok((4383-x)*fx+(-3454-z)*fz>0,'and looks at it');
  const [mx,mz]=PARK_BENCH_MEMORY,front=(mx-x)*fx+(mz-z)*fz;
  assert.ok(front>PARK_BENCH.halfZ+.4&&front<PARK_BENCH.halfZ+2,`front ${front}`);
  // No path of this sector runs through the seat.
  for(const walk of here.walks)walk.points.forEach((q,i)=>i&&assert.ok(nearSegment([x,z],walk.points[i-1],q)>2));
});

test('the bench is one cheap mesh with a solid box and a camera box',()=>{
  const mesher=createMesher();bench(mesher,new THREE.Matrix4(),{ground:0});
  const geometry=mesher.build();assert.ok(geometry.attributes.position.count/3<4000);
  assert.equal(parkBenchObstacles().length,1);
});

test('memory 08 is placed at a local spot in Toronto and opens near it',()=>{
  const memory=memories.find(({id})=>id==='park-bench');
  assert.equal(memory.number,8);assert.equal(memory.regionId,'toronto');
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>false).filter(p=>p.memory.id===memory.id);
  assert.deepEqual(points.map(p=>p.position),[PARK_BENCH_MEMORY]);
  assert.equal(nearbyMemory(points,PARK_BENCH.point).memory.id,memory.id,'its radius reaches the bench');
  assert.equal(nearbyMemory(points,benchPoint(memory.radius+PARK_BENCH.reach+.5)),null);
});

test('?spawn=memory-bench starts three steps in front of the bench, close enough to open the memory',()=>{
  const [anchor]=parkBenchAnchors(),spawn=spawnPoint({landmarks:[]},'memory-bench');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.ok(nearbyMemory(points,spawn.position));
});
