import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTerrain} from '../src/high-park-terrain.js';
import {pointInPolygon} from '../src/geo.js';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {zooExhibits,zooPens,zooFenceObstacles,zooPlacements,zooSignPlacements,zooSouthGate,zooSpecies,zooBounds} from '../src/high-park-zoo.js';
import zooGeometry from '../src/high-park-zoo-osm.json' with {type:'json'};
import {southernLandmarks} from '../src/high-park-south.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name,import.meta.url)));
const world=read('high-park-expanded.osm.json');
world.terrain=createTerrain(read('high-park-terrain.json'),world.bbox,world.bboxWgs84);
const road=world.features.find(f=>f.osmId===14344718);

test('every exhibit uses a closed OSM outline inside the mapped Zoo area',()=>{
  const zoo=southernLandmarks.find(site=>site.osmId===zooGeometry.zooOsmId);
  assert.equal(zooGeometry.enclosures.length,9);
  assert.equal(zooPens.length,zooExhibits.length);
  for(const pen of zooPens){
    assert.deepEqual(pen.points[0],pen.points.at(-1));
    const [x,z]=pen.points.reduce(([a,b],[px,pz])=>[a+px/pen.points.length,b+pz/pen.points.length],[0,0]);
    assert.ok(pointInPolygon([x,z],zoo.points),'pen '+pen.osmId+' lies inside the Zoo');
  }
});

test('the exhibit plan covers the species listed by Friends of High Park Zoo',()=>{
  const shown=new Set(zooExhibits.map(exhibit=>exhibit.species));
  for(const key of ['bison','barbary','capybara','emu','llama','mouflon','peafowl','yak','reindeer'])assert.ok(shown.has(key),key);
  for(const key of shown)assert.ok(zooSpecies[key]);
});

test('fences keep visitors on Deer Pen Road without blocking the walkway',()=>{
  const grid=createObstacleGrid();
  for(const obstacle of zooFenceObstacles())grid.add(obstacle);
  for(let i=1;i<road.points.length;i++)for(const t of [0,.25,.5,.75]){
    const a=road.points[i-1],b=road.points[i];
    assert.equal(grid.query(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.32),null);
  }
  // Inside a paddock the player cannot walk out across the fence line.
  const pen=zooPens.find(item=>item.species==='bison'),[a,b]=pen.points;
  assert.ok(grid.query((a[0]+b[0])/2,(a[1]+b[1])/2,.32));
});

test('animals, props and signs stay inside their paddocks or beside the walkway',()=>{
  let animals=0;
  for(const pen of zooPens){
    const placement=zooPlacements(world,pen);
    animals+=placement.animals.length;
    for(const item of [...placement.animals,...placement.props,...placement.trees])
      assert.ok(pointInPolygon(item.position,pen.points));
  }
  assert.ok(animals>=25);
  const signs=zooSignPlacements(world);
  assert.equal(new Set(signs.map(sign=>sign.species)).size,new Set(zooExhibits.map(e=>e.species)).size);
  for(const sign of signs)assert.ok(sign.distance<11,'sign '+sign.species+' faces the walkway');
  const gate=zooSouthGate(world);
  assert.ok(gate);
  const [west,north,east,south]=zooBounds;
  assert.ok(gate.position[0]>=west&&gate.position[0]<=east&&gate.position[1]>=north&&gate.position[1]<=south);
});
