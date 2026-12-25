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

test('the spot is on the mapped footway in front of the store, between its door and the station entrance',()=>{
  const [x,z]=LOBLAWS_MEMORY,[w,n,e,s]=here.bounds;
  assert.ok(x>w&&x<e&&z>n&&z<s);
  const footway=here.walks.filter(walk=>walk.highway==='footway'&&!walk.crossing);
  const gap=Math.min(...footway.flatMap(walk=>walk.points.slice(1).map((q,i)=>nearSegment(LOBLAWS_MEMORY,walk.points[i],q))));
  assert.ok(gap<1,`${gap} m from the footway`);
  const door=along(layout.store),station=along(layout.station);
  assert.ok(Math.hypot(x-door[0],z-door[1])<35,'near the store door');
  assert.ok(Math.hypot(x-station[0],z-station[1])<25,'and the station entrance');
  assert.ok(x>door[0]&&x<station[0],'between them');
  for(const building of here.buildings)assert.ok(!pointInPolygon(LOBLAWS_MEMORY,building.points),'not inside a building');
});

test('memory 09 has its own album block, its own card layers and a place in Toronto',()=>{
  const memory=memories.find(({id})=>id==='loblaws-market');
  assert.equal(memory.number,9);assert.equal(memory.regionId,'toronto');assert.equal(memory.scene,'market');
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  assert.deepEqual(memory.at,LOBLAWS_MEMORY);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.market])assert.ok(LOCKED_FILES.includes(`assets/memories/market-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/market.webp'));
});

test('?spawn=memory-market starts three steps from the spot, close enough to open the memory',()=>{
  const [anchor]=loblawsMemoryAnchors(),spawn=spawnPoint({landmarks:[]},'memory-market');
  assert.deepEqual(spawn.position,anchor.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true),near=nearbyMemory(points,spawn.position);
  assert.equal(near?.memory.id,'loblaws-market');
  const footway=here.walks.filter(walk=>walk.highway==='footway'&&!walk.crossing);
  assert.ok(Math.min(...footway.flatMap(walk=>walk.points.slice(1).map((q,i)=>nearSegment(spawn.position,walk.points[i],q))))<1.5,'she starts on the footway');
});
