// Spec 0192: memory 20, on the pavement of Mount Pleasant Rd in front of the door of No Frills, and the storefront it stands in front of.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NO_FRILLS_MEMORY,noFrillsMemoryAnchors} from '../src/no-frills-memory.js';
import {NO_FRILLS_ID,NF,noFrillsLayout} from '../src/no-frills.js';
import {memories,nearbyMemory,resolveMemoryPoints,kindOf} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {pointInPolygon} from '../src/geo.js';
import {sectorId} from '../src/toronto-sectors.js';
import {spawnPoint} from '../src/spawn-link.js';
import {hasAura} from '../src/memory-aura.js';

const read=url=>JSON.parse(readFileSync(new URL(url,import.meta.url),'utf8'));
const landmarks=read('../public/data/toronto-landmarks.json').landmarks;
const sectorOf=point=>{const id=sectorId(...point);return read(`../public/data/toronto-context/toronto_${id.slice('toronto:'.length).replace(':','_')}.json`);};
const gapTo=(points,[x,z])=>Math.min(...points.slice(0,-1).map((a,i)=>{const b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-(a[0]+t*dx),z-(a[1]+t*dz));}));
const roadGap=(here,point)=>Math.min(...[...here.roads,...here.edge].filter(r=>r.name&&!/cycleway/.test(r.name+(r.kind??''))&&['primary','residential'].includes(r.kind??r.highway)).map(r=>gapTo(r.points,point)));

const CASES=[
  {id:'no-frills',number:20,spot:NO_FRILLS_MEMORY,anchors:noFrillsMemoryAnchors,slug:'memory-no-frills',walk:[986388196],building:NO_FRILLS_ID,front:[1.8,4]},
];

for(const {id,number,spot,anchors,slug,walk,building,front} of CASES)test(`memory ${number} (${id}): the spot is on the pavement in front of the place, outside the buildings and off the road`,()=>{
  const here=sectorOf(spot),[w,n,e,s]=here.bounds,place=landmarks.find(l=>l.id===building);
  assert.ok(place,'the place is a landmark of the map');
  assert.ok(spot[0]>w&&spot[0]<e&&spot[1]>n&&spot[1]<s);
  assert.ok(!pointInPolygon(spot,place.points),'not inside the place');
  for(const part of place.parts??[])assert.ok(!pointInPolygon(spot,part.points),'not inside a part of the place');
  for(const b of here.buildings)assert.ok(!pointInPolygon(spot,b.points),'not inside a building');
  const gap=gapTo(place.points,spot);
  assert.ok(gap>front[0]&&gap<front[1],`${gap.toFixed(1)} m from the front`);
  const footways=here.walks.filter(walkway=>walk.includes(walkway.osmId));
  assert.ok(footways.length&&Math.min(...footways.map(walkway=>gapTo(walkway.points,spot)))<2.5,'on the footway or the cycle lane that runs along the front');
  assert.ok(roadGap(here,spot)>3.5,'off the roadway');
  // The two starts of the test links: three steps from the spot (inside its radius), and a short walk away, both outside the buildings.
  const [near,far]=anchors();
  for(const p of [near.position,far.position]){
    for(const b of here.buildings)assert.ok(!pointInPolygon(p,b.points),'the starts are outside the buildings');
    assert.ok(!pointInPolygon(p,place.points));
  }
  const gapFar=Math.hypot(far.position[0]-spot[0],far.position[1]-spot[1]);
  assert.ok(gapFar>16&&gapFar<44,'inside the screen glow, outside the ground glow');
  assert.equal(near.id,slug);assert.equal(far.id,slug+'-far');
  assert.deepEqual(spawnPoint({landmarks:[]},slug).position,near.position);
  assert.deepEqual(spawnPoint({landmarks:[]},slug+'-far').position,far.position);
  const points=resolveMemoryPoints('toronto',{mode:'osm'},()=>true);
  assert.equal(nearbyMemory(points,near.position)?.memory.id,id,'close enough to open it');
});

test('memory 20 has its own album block, their own card layers and the highlight of the city',()=>{
  assert.equal(new Set(memories.map(m=>m.number)).size,memories.length,'every block of the album has one memory');
  for(const {id,number,spot} of CASES){
    const memory=memories.find(m=>m.id===id);
    assert.equal(memory.number,number);assert.equal(memory.regionId,'toronto');assert.equal(kindOf(memory),'toronto');assert.equal(memory.scene,id);assert.equal(memory.motion,id);assert.ok(hasAura(memory));
    assert.deepEqual(memory.at,spot);
    for(const layer of ['illustration','scene',...MOTION_LAYERS[id]])assert.ok(LOCKED_FILES.includes(`assets/memories/${id}-${layer}.webp`),id+' '+layer);
    assert.ok(LOCKED_FILES.includes(`assets/memories/album/${id}.webp`));
    // What moves in every card: the blink of the eyes, the blush and light on their faces, and her tassel.
    for(const layer of ['blink','glow','tassel'])assert.ok(MOTION_LAYERS[id].includes(layer),id+' '+layer);
  }
});

test('the No Frills front is one 16.8 m wall with the door dead centre, as in the street-level photo',()=>{
  const l=landmarks.find(x=>x.id===NO_FRILLS_ID),{front,entrance}=noFrillsLayout(l);
  assert.ok(Math.abs(entrance.edge.length-16.8)<.3,'the two collinear outline edges are one wall');
  assert.ok(Math.abs(entrance.t-entrance.edge.length/2)<.1,'the entrance node is in the middle of it');
  assert.ok(front.length>=2&&front.every(e=>e.normal[0]<-.7));
  // The proportions measured from the photo: a grey wall about 4.4 m high, a yellow sign 2.4 m tall standing above it, an entrance set 3.4 m wide.
  assert.ok(NF.ground>4&&NF.ground<5&&NF.signTop>NF.parapet&&NF.signTop-NF.signBottom>2&&NF.signTop-NF.signBottom<3&&NF.door>3&&NF.door<4);
  assert.ok(NF.canopyDepth<=1.5,'a shallow canopy leaves the pavement free');
});
