import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight, Scene, Vector3} from 'three';
import {createCharacterShadow} from '../src/world-shadows.js';

test('local character shadow follows position without changing the scene light direction',()=>{
  const scene=new Scene();
  const sun=new DirectionalLight();
  sun.position.set(-70,43,-34);
  const initial=sun.position.clone().normalize();
  const follow=createCharacterShadow(scene,sun);
  const first=new Vector3(150,12,80);
  assert.equal(follow(first,'high'),'local');
  assert.equal(sun.castShadow,true);
  assert.equal(sun.shadow.mapSize.x,512);
  assert.deepEqual(sun.target.position.toArray(),first.toArray());
  const second=new Vector3(-18,3,320);
  assert.equal(follow(second,'balanced'),'local');
  assert.equal(sun.shadow.mapSize.x,256);
  assert.ok(sun.position.clone().sub(second).normalize().distanceTo(initial)<1e-10);
  assert.equal(follow(second,'low'),'contact');
  assert.equal(sun.castShadow,false);
});

test('gate uses the existing entrance shadow near its landmark',()=>{
  const sun=new DirectionalLight();
  let profile;
  const entrance={evidence:{gate:{position:[5,9]}},anchorShadow:next=>{profile=next;}};
  const follow=createCharacterShadow(new Scene(),sun);
  assert.equal(follow(new Vector3(5,0,9),'balanced',entrance),'entrance');
  assert.equal(profile,'balanced');
  assert.equal(follow(new Vector3(55,0,9),'high',entrance),'local');
});
