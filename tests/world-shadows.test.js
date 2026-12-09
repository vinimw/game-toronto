import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight, Scene, Vector3} from 'three';
import {createCharacterShadow} from '../src/world-shadows.js';

test('one follow shadow keeps the authored sun angle at every position and profile',()=>{
  const scene=new Scene();
  const sun=new DirectionalLight();
  sun.position.set(-70,43,-34);
  const initial=sun.position.clone().normalize();
  const follow=createCharacterShadow(scene,sun);
  const first=new Vector3(150,12,80);
  assert.equal(follow(first,'high'),'local');
  assert.equal(sun.castShadow,true);
  assert.equal(sun.shadow.mapSize.x,2048);
  assert.ok(sun.target.position.distanceTo(first)<.05,'target snaps to a texel at most');
  const second=new Vector3(-18,3,320);
  assert.equal(follow(second,'balanced'),'local');
  assert.equal(sun.shadow.mapSize.x,1536);
  assert.ok(sun.position.clone().sub(sun.target.position).normalize().distanceTo(initial)<1e-9);
  assert.equal(follow(second,'low'),'contact');
  assert.equal(sun.castShadow,false);
});

test('the shadow does not change mode or resize near the gate or while walking away',()=>{
  const sun=new DirectionalLight();
  sun.position.set(-65,40,-54);
  const follow=createCharacterShadow(new Scene(),sun);
  const sizes=new Set(),modes=new Set();
  for(let x=0;x<=120;x+=5){
    modes.add(follow(new Vector3(x,0,9),'high',{evidence:{gate:{position:[5,9]}}}));
    sizes.add(sun.shadow.mapSize.x+':'+sun.shadow.camera.right);
  }
  assert.deepEqual([...modes],['local']);
  assert.equal(sizes.size,1,'no map reallocation while moving');
});

test('shadow target moves in whole texels so edges do not crawl',()=>{
  const sun=new DirectionalLight();
  sun.position.set(-65,40,-54);
  const follow=createCharacterShadow(new Scene(),sun);
  const direction=sun.position.clone().normalize();
  const right=new Vector3().crossVectors(new Vector3(0,1,0),direction).normalize();
  const texel=2*34/2048;
  for(const x of [10.001,10.02,10.04,10.06]){
    follow(new Vector3(x,0,4),'high');
    const along=sun.target.position.dot(right)/texel;
    assert.ok(Math.abs(along-Math.round(along))<1e-6);
  }
});

test('directional shadows fade out toward the map border instead of ending like a mask',async()=>{
  const {ShaderChunk}=await import('three');
  const {patchShadowEdgeFade}=await import('../src/world-shadows.js');
  assert.equal(patchShadowEdgeFade(),true);
  const chunk=ShaderChunk.shadowmap_pars_fragment;
  assert.match(chunk,/shadowEdgeFade/);
  const point=chunk.indexOf('float getPointShadow');
  if(point>0)assert.ok(!chunk.slice(point).includes('shadowEdgeFade'),'point-light shadows untouched');
  assert.equal(patchShadowEdgeFade(),true,'idempotent');
  assert.equal((chunk.match(/float shadowEdgeFade =/g)??[]).length,(ShaderChunk.shadowmap_pars_fragment.match(/float shadowEdgeFade =/g)??[]).length);
});
