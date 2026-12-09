import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dressingCells,planParkDressing} from '../src/park-dressing-plan.js';

const world=JSON.parse(fs.readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url)));

test('the snapshot carries the mapped trees and park furniture with their OSM ids',()=>{
  const count=type=>world.points.filter(point=>point.type===type).length;
  assert.ok(count('tree')>=500&&count('bench')>=150&&count('bin')>=100&&count('table')>=40);
  assert.equal(new Set(world.points.map(point=>point.osmId)).size,world.points.length,'one point per OSM node');
  assert.ok(world.points.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.z)));
});

test('dressing cells place mapped benches, bins and tables where OSM has them, once each',()=>{
  const cells=dressingCells(world,[]),seen=new Map();
  for(const cell of cells){
    const plan=planParkDressing(world,cell,{});
    for(const item of plan.furniture.filter(furnishing=>furnishing.mapped)){
      const key=item.type+':'+item.x+':'+item.z;
      seen.set(key,(seen.get(key)??0)+1);
      assert.ok(item.x>=cell.bounds[0]&&item.x<cell.bounds[2]&&item.z>=cell.bounds[1]&&item.z<cell.bounds[3],'inside its own cell');
      assert.ok(Number.isFinite(item.yaw));
    }
    assert.ok(!plan.furniture.some(furnishing=>!furnishing.mapped&&['bench','table'].includes(furnishing.type)),'no invented benches or tables');
  }
  assert.ok([...seen.values()].every(times=>times===1),'no mapped item placed twice');
  assert.ok(seen.size>=150,'most mapped furniture is reached: '+seen.size);
});
