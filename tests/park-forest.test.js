import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {nearSegment,pointInPolygon} from '../src/geo.js';
import {createTerrain} from '../src/high-park-terrain.js';
import {prepareHighParkMap} from '../src/map-loader.js';
import {createForestPlacements,forestSectors} from '../src/park-forest.js';

test('expanded forest art is deterministic, OSM-grounded, walkable and split for streaming',async()=>{
  const [source,terrainSource]=await Promise.all([
    readFile(new URL('../public/data/high-park-expanded.osm.json',import.meta.url),'utf8'),
    readFile(new URL('../public/data/high-park-terrain.json',import.meta.url),'utf8'),
  ]);
  const data=JSON.parse(source),terrainData=JSON.parse(terrainSource);
  const world={...prepareHighParkMap(data),terrain:createTerrain(terrainData,data.bbox,data.bboxWgs84)};
  const placements=createForestPlacements(world),again=createForestPlacements(world);
  assert.deepEqual(again,placements);
  const mapped=placements.filter(tree=>tree.osmId),invented=placements.filter(tree=>!tree.osmId);
  assert.ok(mapped.length>=300&&mapped.length<=world.points.filter(point=>point.type==='tree').length,'mapped OSM trees stand in the forest: '+mapped.length);
  assert.ok(invented.length<=1700&&placements.length>=1900&&placements.length<2400,'fewer trees than before: '+placements.length);
  for(const tree of mapped){
    const source=world.points.find(point=>point.osmId===tree.osmId);
    assert.deepEqual([tree.x,tree.z],[source.x,source.z],'planted at the mapped position');
  }
  const woodlands=world.features.filter(feature=>feature.kind==='green'&&
    (feature.tags.natural==='wood'||feature.tags.landuse==='forest'));
  const paths=world.features.filter(feature=>feature.kind==='path');
  const obstacles=world.features.filter(feature=>['building','water','sport'].includes(feature.kind));
  for(const tree of invented){
    const point=[tree.x,tree.z];
    assert.ok(woodlands.some(feature=>pointInPolygon(point,feature.points)));
  }
  for(const tree of placements.filter((_,index)=>index%9===0)){
    if(tree.osmId)continue;
    const point=[tree.x,tree.z];
    assert.ok(!obstacles.some(feature=>pointInPolygon(point,feature.points)));
    for(const path of paths)for(let i=1;i<path.points.length;i++)
      assert.ok(nearSegment(point,path.points[i-1],path.points[i])>=2.1);
  }
  for(const tree of mapped){
    const point=[tree.x,tree.z];
    assert.ok(!obstacles.some(feature=>pointInPolygon(point,feature.points)),'mapped tree not inside a building or water');
    for(const path of paths)for(let i=1;i<path.points.length;i++)
      assert.ok(nearSegment(point,path.points[i-1],path.points[i])>=.5,'mapped tree off the walking surface');
  }
  const sectors=forestSectors(placements);
  assert.ok(sectors.length>=50);
  assert.equal(new Set(sectors.map(sector=>sector.id)).size,sectors.length);
  assert.equal(sectors.reduce((total,sector)=>total+sector.trees.length,0),placements.length);
  assert.ok(sectors.every(sector=>sector.bounds[2]-sector.bounds[0]===160&&sector.bounds[3]-sector.bounds[1]===160));
});
