// Spec 0151: memory 09, on the St Clair Ave W sidewalk between Loblaws and the north entrance of St Clair West Station.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LOBLAWS_MEMORY,loblawsMemoryAnchors} from '../src/loblaws-memory.js';
import {LOBLAWS_ID,loblawsLayout} from '../src/loblaws.js';
import {memories,nearbyMemory,resolveMemoryPoints} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {nearSegment,pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';

const sector=sectorId(...LOBLAWS_MEMORY);
const here=JSON.parse(readFileSync(new URL(`../public/data/toronto-context/toronto_${sector.slice('toronto:'.length).replace(':','_')}.json`,import.meta.url),'utf8'));
const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8')).landmarks;
const layout=loblawsLayout(landmarks.find(l=>l.id===LOBLAWS_ID));
const along=({edge,t})=>[edge.a[0]+edge.d[0]*t,edge.a[1]+edge.d[1]*t];

test('the spot is on the pavement in front of the store entrance, clear of buildings and of the road',()=>{
  const [x,z]=LOBLAWS_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  const door=along(layout.store),station=along(layout.station);
  assert.ok(Math.hypot(x-door[0],z-door[1])<8,'right at the store door');
  assert.ok(Math.hypot(x-station[0],z-station[1])<60,'and near the station entrance');
  for(const building of here.buildings)assert.ok(!pointInPolygon(LOBLAWS_MEMORY,building.points),'not inside a building');
  const roads=here.roads.filter(road=>!['footway','path','pedestrian'].includes(road.highway));
  assert.ok(Math.min(...roads.flatMap(road=>road.points.slice(1).map((q,i)=>nearSegment(LOBLAWS_MEMORY,road.points[i],q))))>5,'not on a road');
});

test('memory 09 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='loblaws-market');
  assert.equal(memory.number,9);assert.equal(memory.regionId,'toronto');assert.equal(memory.scene,'market');
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,LOBLAWS_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.market])assert.ok(LOCKED_FILES.includes(`assets/memories/market-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/market.webp'));
});

test('?spawn=memory-market starts three steps south of the spot, close enough to open the memory',()=>{
  const [anchor]=loblawsMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-market');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true),near=nearbyMemory(points,spawn.position);
  assert.equal(near?.memory.id,'loblaws-market');
});
