import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {woodlandTrees,isWood,WOOD_CLEAR} from '../src/corridor-woods.js';
import {nearSegment} from '../src/geo.js';

const square=(x0,z0,s)=>[[x0,z0],[x0+s,z0],[x0+s,z0+s],[x0,z0+s]];
const wood={osmId:1,tags:{natural:'wood'},points:square(0,0,100)};

test('spec 0095: a mapped wood gets an estimated canopy, lawns do not', () => {
  const trees=woodlandTrees([wood,{osmId:2,tags:{landuse:'grass'},points:square(200,0,100)}]);
  assert.ok(trees.length>=70&&trees.length<=100,`${trees.length} trees in a hectare`);
  assert.ok(trees.every(t=>t.x>=0&&t.x<=100&&t.z>=0&&t.z<=100&&t.source==='wood'));
  assert.equal(new Set(trees.map(t=>t.id)).size,trees.length);
  assert.ok(isWood({tags:{landuse:'forest'}})&&!isWood({tags:{leisure:'park'}}));
});

test('spec 0095: trails, streets and buildings stay clear', () => {
  const walk={points:[[0,50],[100,50]],half:1},road={points:[[50,0],[50,100]],half:5};
  const house=square(10,10,15);
  const trees=woodlandTrees([wood],{walks:[walk],roads:[road],buildings:[house]});
  assert.ok(trees.length>20);
  for(const t of trees){
    assert.ok(nearSegment([t.x,t.z],...walk.points)>=walk.half+WOOD_CLEAR.walk);
    assert.ok(nearSegment([t.x,t.z],...road.points)>=road.half+WOOD_CLEAR.road);
    assert.ok(!(t.x>8&&t.x<27&&t.z>8&&t.z<27));
  }
});

test('spec 0095: the canopy continues across sector edges with no seam or double', () => {
  const whole=woodlandTrees([wood]);
  const halves=[[0,0,50,100],[50,0,100,100]].flatMap(bounds=>woodlandTrees([wood],{bounds}));
  assert.deepEqual(halves.map(t=>t.id).sort(),whole.map(t=>t.id).sort());
  assert.deepEqual(woodlandTrees([wood]),whole); // the same trees on every visit
});

test('spec 0095: Cedarvale Ravine at Bathurst St has trees', () => {
  const sector=JSON.parse(readFileSync(new URL('../public/data/toronto-context/toronto_17_-22.json',import.meta.url)));
  assert.ok(woodlandTrees(sector.greens,{bounds:sector.bounds}).length>40);
});
