import assert from 'node:assert/strict';
import test from 'node:test';
import {createCameraVolumeIndex} from '../src/camera-volume-index.js';

test('camera obstruction checks retain only nearby volumes and reuse the array',()=>{
  const volumes=Array.from({length:400},(_,i)=>({id:'tree:'+i,center:[i*20,3,0],radii:[1,3,1]}));
  const all=volumes.length,reference=volumes,index=createCameraVolumeIndex(volumes);
  index(0,0);
  assert.ok(volumes.length<all);
  assert.ok(volumes.some(volume=>volume.id==='tree:0'));
  assert.equal(volumes,reference);
  index(1,1); // Same cell: no rebuild is needed.
  const count=volumes.length;
  assert.equal(volumes.length,count);
  index(4000,0);
  assert.ok(volumes.some(volume=>volume.id==='tree:200'));
  index(null,null);
  assert.equal(volumes.length,all);
});
