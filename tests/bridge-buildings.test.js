// Spec 0134: buildings mapped on OSM layer 1 or 2 that cross a street stand on a deck above it, never on the asphalt.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=async name=>JSON.parse(await readFile(new URL(`../public/data/toronto-context/${name}.json`,import.meta.url)));
const BRIDGES=[
  {sector:'toronto_31_-3',building:1364392677,road:10390227,clearance:6},     // Elizabeth St at the hospitals
];
const crosses=(ring,line)=>{
  const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  for(let i=1;i<ring.length;i++)for(let j=1;j<line.length;j++){
    const [a,b,c,d]=[ring[i-1],ring[i],line[j-1],line[j]];
    if(o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0)return true;
  }
  return false;
};

test('Mount Pleasant Rd stays clear: the brick connector over it (1002170070) is gone and no building crosses the street',async()=>{
  const data=await read('toronto_34_-13');
  assert.ok(!data.buildings.some(b=>b.osmId===1002170070));
  const road=data.roads.find(r=>r.osmId===435639570);
  assert.ok(!data.buildings.some(b=>crosses(b.points,road.points)),'no building outline crosses the street');
});

for(const {sector,building,road,clearance} of BRIDGES){
  test(`building ${building} crosses street ${road} on a deck at least ${clearance} m up`,async()=>{
    const data=await read(sector);
    const b=data.buildings.find(f=>f.osmId===building),r=data.roads.find(f=>f.osmId===road);
    assert.ok(b&&r,'the building and the street are in their sector');
    assert.ok(crosses(b.points,r.points),'the outline really crosses the street');
    assert.ok(Number(b.tags.min_height)>=clearance,'min_height clears the traffic');
    assert.ok(Number(b.tags.height)>Number(b.tags.min_height)+3,'the deck is tall enough to be a building');
  });
}

// The setback strip the game puts in front of a street-facing wall must not lie across the street under a bridge.
import {corridorWorld} from '../src/toronto-corridor.js';
for(const {sector,building} of BRIDGES){
  test(`no setback strip or moved facade under building ${building}`,async()=>{
    const data=await read(sector),w=corridorWorld({city:{}},data);
    const b=data.buildings.find(f=>f.osmId===building);
    const mine=p=>b.points.some(q=>q[0]===p[0]&&q[1]===p[1]),near=e=>mine(e.a)&&mine(e.b);
    assert.ok(!w.facing.some(near),'no facing edge (and so no invisible barrier) on the bridge');
    assert.ok(!b.sourcePoints);
  });
}

// Spec 0143: the glass passage over Mount Pleasant Rd (building 995774008, `building:min_level=1`, no `min_height`) had a setback strip across the street.
test('a passage raised by building:min_level has no facing edge over the street',async()=>{
  const data=await read('toronto_34_-11'),w=corridorWorld({city:{}},data);
  const b=data.buildings.find(f=>f.osmId===995774008);
  assert.ok(b,'the passage is in its sector');
  const mine=p=>b.points.some(q=>q[0]===p[0]&&q[1]===p[1]);
  assert.ok(!w.facing.some(e=>mine(e.a)&&mine(e.b)&&Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])>10),'no long facing edge (the walls over the street) on the passage');
});

// Spec 0143: Sterling Rd runs under the raised connector of the Nestle building: the ground-level outline is split into its two wings.
test('Sterling Rd is not crossed by a ground-level outline of the Nestle building',async()=>{
  const data=await read('toronto_8_-1'),w=corridorWorld({city:{}},data);
  const road=data.roads.find(r=>r.name==='Sterling Road'&&r.points.some(p=>Math.abs(p[0]-1672)<12));
  const pieces=w.features.filter(f=>f.kind==='building'&&String(f.osmId).startsWith('67741496')),connector=pieces.find(f=>String(f.osmId).endsWith('c')),wings=pieces.filter(f=>f!==connector);
  assert.equal(wings.length,2,'two wings');
  assert.ok(connector&&Number(connector.tags['building:min_level'])>=1,'the connector is a raised building of its own');
  assert.ok(!wings.some(f=>crosses(f.points,road.points)),'no wing outline crosses the street');
  assert.ok(!w.city.buildingParts.some(p=>p.osmId===1563400794),'its part is not drawn twice');
});
