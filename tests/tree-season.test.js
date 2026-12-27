import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bareTrees,hasLeafSplit,leafMaterialCount,leafMaterialOf,registerLeafMaterial,setBareTrees,splitLeafGroups,treesAreBare} from '../src/tree-season.js';

test('registered leaf materials hide and show with the season', () => {
  setBareTrees(false);
  const a=new THREE.MeshLambertMaterial(),b=new THREE.MeshLambertMaterial();
  registerLeafMaterial(a);registerLeafMaterial(b);
  setBareTrees(true);
  assert.equal(treesAreBare(),true);assert.equal(a.visible,false);assert.equal(b.visible,false);assert.equal(bareTrees.value,1);
  setBareTrees(false);
  assert.equal(a.visible,true);assert.equal(bareTrees.value,0);
});
test('a material registered mid-season takes the current state, and dispose unregisters it', () => {
  setBareTrees(true);
  const m=new THREE.MeshLambertMaterial(),before=leafMaterialCount();
  registerLeafMaterial(m);
  assert.equal(m.visible,false);assert.equal(leafMaterialCount(),before+1);
  m.dispose();
  assert.equal(leafMaterialCount(),before);
  setBareTrees(false);
});
test('only oak and birch pack models are split', () => {
  assert.equal(hasLeafSplit('oak_green_1'),true);assert.equal(hasLeafSplit('birch_green_2'),true);
  assert.equal(hasLeafSplit('pine_green_1'),false);assert.equal(hasLeafSplit('spruce_1'),false);
});
test('the leaf clone is cached per material', () => {
  const m=new THREE.MeshLambertMaterial();
  assert.equal(leafMaterialOf(m),leafMaterialOf(m));assert.notEqual(leafMaterialOf(m),m);
});
test('splitLeafGroups puts bark first and leaves second', () => {
  const g=new THREE.BufferGeometry();
  const pos=[],uv=[];
  // Triangle 0 sits in leaf UV space, triangle 1 in oak bark UV space (u<.49).
  for(const [u,v] of [[.8,.5],[.82,.5],[.8,.52],[.1,.5],[.12,.5],[.1,.52]]){pos.push(0,0,0);uv.push(u,v);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex([0,1,2,3,4,5]);
  splitLeafGroups(g,'oak_green_1');
  assert.equal(g.groups.length,2);
  assert.deepEqual(g.groups.map(x=>x.materialIndex),[0,1]);
  assert.equal(g.groups[0].count,3);assert.equal(g.groups[1].count,3);
  assert.deepEqual([...g.index.array].slice(0,3),[3,4,5]);
  assert.deepEqual(g.userData.leafSplit,{bark:1,leaves:1});
});
