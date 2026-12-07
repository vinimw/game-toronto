import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTerrain,terrainSectors} from '../src/high-park-terrain.js';
import {reprojectLocal} from '../src/geo.js';
import {HIGH_PARK_GATE} from '../src/regions.js';
import {southernLandmarks,southernPlacements} from '../src/high-park-south.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name,import.meta.url)));
const world=read('high-park-expanded.osm.json');

test('terrain chunks cover each HRDEM cell once and align with the OSM bounds',()=>{
  const terrain=createTerrain(read('high-park-terrain.json'),world.bbox,world.bboxWgs84);
  const visited=new Set();
  for(const {row,col,rows,cols} of terrainSectors(terrain,32)){
    for(let z=row;z<row+rows;z++)for(let x=col;x<col+cols;x++){
      const key=x+':'+z;
      assert.ok(!visited.has(key));
      visited.add(key);
      assert.ok(Math.abs(terrain.at(terrain.xAt(x),terrain.zAt(z))-terrain.get(x,z))<1e-8);
    }
  }
  assert.equal(visited.size,(terrain.width-1)*(terrain.height-1));
});

test('High Park can project a local point into the Toronto frame and back',()=>{
  const point=[-18,-108];
  const torontoPoint=reprojectLocal(point,world.origin,HIGH_PARK_GATE);
  const roundtrip=reprojectLocal(torontoPoint,HIGH_PARK_GATE,world.origin);
  roundtrip.forEach((value,i)=>assert.ok(Math.abs(value-point[i])<.001));
});

test('the southern snapshot fits the expanded map and preserves exterior anchors',()=>{
  const [minX,minZ,maxX,maxZ]=world.bbox;
  for(const site of southernLandmarks){
    assert.ok(site.points.every(([x,z])=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ));
    assert.deepEqual(site.points[0],site.points.at(-1));
    assert.ok(southernPlacements(world,site).sign);
  }
  assert.equal(southernPlacements(world,southernLandmarks[1]).towers.length,3);
});
