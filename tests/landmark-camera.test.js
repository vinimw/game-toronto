import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {landmarkCameraVolumes} from '../src/toronto-landmarks.js';
import {resolveCamera} from '../src/movement.js';

const data=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url)));
const volumes=landmarkCameraVolumes(data,()=>0);

test('the camera boom stops at the Coca-Cola Coliseum wall instead of slipping inside',()=>{
  const coliseum=data.landmarks.find(l=>l.id==='coca-cola-coliseum');
  assert.ok(volumes.some(v=>v.id===coliseum.osmId));
  // West facade of the arena: the player on the road, the camera arm pointing into the building.
  const anchor=[3905,2.5,1860],desired=[3945,2.5,1860];
  const trace={};
  const safe=resolveCamera(anchor,desired,volumes,.22,trace,null);
  assert.ok(trace.obstacle,'the building holds the camera back');
  assert.ok(Math.hypot(safe[0]-anchor[0],safe[2]-anchor[2])<Math.hypot(desired[0]-anchor[0],desired[2]-anchor[2]));
});

test('a camera that starts inside a landmark volume is not pinned to the player',()=>{
  const anchor=[3945,1.6,1860],desired=[3948,3,1863];
  const trace={};
  const safe=resolveCamera(anchor,desired,volumes,.22,trace,null);
  assert.deepEqual(safe,desired);
});

test('walkable grounds, the arch and campus passages get no camera volume',()=>{
  const ids=new Set(volumes.map(v=>v.id));
  for(const l of data.landmarks.filter(l=>l.walkable||l.id==='princes-gates'))assert.ok(!ids.has(l.osmId),l.id);
});
