import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCnDistrictDetails} from '../src/cn-district-details.js';
import {landmarkBaseY} from '../src/landmark-frame.js';

// docs/specs/0043 (revisão de fidelidade): ground detail of the CN Tower district from OSM.
const sector={district:'cn-tower',walks:[
  {osmId:1,highway:'steps',points:[[0,0],[12,0]]},
  {osmId:2,highway:'footway',points:[[20,-5],[20,5]]},
  {osmId:3,highway:'steps',conveying:'yes',points:[[0,10],[10,10]]}],
  barriers:[{osmId:4,barrier:'retaining_wall',points:[[14,0],[26,0]]}],
  greens:[{osmId:5,tags:{leisure:'garden'},points:[[30,0],[34,0],[34,4],[30,4],[30,0]]},
    {osmId:6,tags:{leisure:'park'},points:[[40,0],[90,0],[90,50],[40,50],[40,0]]}],
  points:[{osmId:7,type:'storefront',x:50,z:60,tags:{amenity:'fast_food'}},
    {osmId:8,type:'storefront',x:5,z:30,tags:{amenity:'cafe',level:'-1'}},
    {osmId:9,type:'storefront',x:70,z:70,tags:{amenity:'restaurant'}}]};

test('only sectors marked as the CN Tower district get the detail',()=>{
  const none=buildCnDistrictDetails({...sector,district:undefined},{sectorId:'s'});
  assert.equal(none.obstacles.length,0);assert.equal(none.root.children.length,0);
});

test('steps get cheek walls, escalators do not; walls open where a walk crosses',()=>{
  const {obstacles}=buildCnDistrictDetails(sector,{sectorId:'s'});
  const ids=obstacles.map(o=>o.id);
  assert.ok(ids.some(id=>id.includes(':steps:1:')));
  assert.ok(!ids.some(id=>id.includes(':steps:3:')));
  const wall=obstacles.filter(o=>o.id.includes(':wall:4:'));
  assert.ok(wall.length>0);
  assert.ok(wall.every(o=>Math.abs(o.x-20)>1.5),'no wall piece across the footway at x = 20');
});

test('small gardens are raised beds; parks are not; stands only for ground-level food amenities',()=>{
  const {obstacles}=buildCnDistrictDetails(sector,{sectorId:'s'});
  const ids=obstacles.map(o=>o.id);
  assert.ok(ids.includes('cn:s:bed:5'));assert.ok(!ids.includes('cn:s:bed:6'));
  assert.ok(ids.includes('cn:s:stand:7'));assert.ok(!ids.includes('cn:s:stand:8'));assert.ok(!ids.includes('cn:s:stand:9'));
  const inside=buildCnDistrictDetails(sector,{sectorId:'s',buildings:[{points:[[45,55],[55,55],[55,65],[45,65]]}]});
  assert.ok(!inside.obstacles.some(o=>o.id==='cn:s:stand:7'),'a stand inside a building is that building\'s');
});

test('landmarks stand on the lowest ground under their outline',()=>{
  const l={points:[[0,0],[10,0],[10,10],[0,10],[0,0]]};
  assert.equal(landmarkBaseY(l,(x,z)=>-(x+z)),-20);
});
