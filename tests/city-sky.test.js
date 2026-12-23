// Spec 0122: the city's daytime sky.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import * as THREE from 'three';
import {CITY_SKY,CLOUD_ASSET,cityDomeGeometry,createCitySky,elevationAt} from '../src/city-sky.js';
import {collectResources} from '../src/scene-resources.js';

const file=p=>new URL('../'+p,import.meta.url);
const make=now=>{
  const scene=new THREE.Scene(),texture=new THREE.Texture();let arrived=null;
  const sky=createCitySky(scene,new THREE.Vector3(-65,40,-54),{load:(url,done)=>{arrived=done;return texture;},now});
  return {scene,texture,sky,arrive:()=>arrived()};
};

test('the dome closes around the camera and packs its rows near the horizon',()=>{
  const g=cityDomeGeometry(16,28),p=g.attributes.position,uv=g.attributes.uv;
  let top=-1,bottom=1;
  for(let i=0;i<p.count;i++){
    assert.ok(Math.abs(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))-1)<1e-5);top=Math.max(top,p.getY(i));bottom=Math.min(bottom,p.getY(i));
    if(p.getY(i)<0)assert.equal(uv.getY(i),0,'under the horizon the sky keeps the horizon');
  }
  assert.ok(top>.9999&&bottom<-.5);
  assert.equal(elevationAt(0),0);assert.equal(elevationAt(1),90);assert.ok(elevationAt(.5)<35,'half the picture is the lowest third of the sky');
  assert.match(readFileSync(file('tools/build_city_sky.py'),'utf8'),/90 \* \(\.35 \* t \+ \.65 \* t \* t\)/,'the picture is painted on the same curve');
});

test('it is drawn first, behind everything, and under the sunset',()=>{
  const {sky}=make(()=>0),m=sky.dome.material;
  assert.equal(m.depthTest,false);assert.equal(m.depthWrite,false);assert.equal(m.fog,false);assert.equal(m.toneMapped,false);
  assert.equal(m.transparent,false,'a transparent dome would be drawn over the streets');
  assert.ok(sky.dome.renderOrder<-1000);assert.equal(sky.dome.frustumCulled,false);
});

test('plain blue until the clouds arrive; then they drift, slowly, round and round',()=>{
  let now=0;const {sky,arrive}=make(()=>now),u=sky.dome.material.uniforms,camera=new THREE.PerspectiveCamera();
  camera.position.set(900,30,-400);camera.updateMatrixWorld();
  assert.equal(u.ready.value,0);arrive();assert.equal(u.ready.value,1);
  const draw=()=>{sky.dome.onBeforeRender(null,null,camera);return u.turn.value;};
  assert.equal(draw(),0);assert.deepEqual(sky.dome.position.toArray(),[900,30,-400],'the sky follows her');
  now=60000;const minute=draw()*360;assert.ok(minute>1&&minute<10,`${minute} degrees in a minute`);
  now=1e9;assert.ok(draw()>=0&&u.turn.value<1);
});

test('the picture is light, allowed on Pages and freed with the scene',()=>{
  assert.ok(statSync(file('public/'+CLOUD_ASSET)).size<350*1024);
  assert.ok(readFileSync(file('tools/check-pages-dist.mjs'),'utf8').includes(CLOUD_ASSET));
  const {scene,texture,sky}=make(()=>0);assert.ok(collectResources(scene).has(texture));
  sky.dispose();assert.equal(scene.children.length,0);
});

test('far streets fade into the colour of the horizon',()=>{
  assert.match(readFileSync(file('src/world.js'),'utf8'),/scene\.fog\.color\.setHex\(CITY_SKY\.horizon\)/);
  const {sky}=make(()=>0),h=sky.dome.material.uniforms.horizon.value;
  assert.equal(Math.round(h.r*255)*65536+Math.round(h.g*255)*256+Math.round(h.b*255),CITY_SKY.horizon,'shown as authored, like the fog');
});
