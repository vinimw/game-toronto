import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSnowTheme,parseSnowFlag,wantsSnow} from '../src/snow-theme.js';
import {addSnowCover,createSnowfall,snowCover} from '../src/snow.js';
import {FLAGS,createSettings} from '../src/settings.js';

test('test-link values', () => {
  assert.equal(parseSnowFlag('1'),true);assert.equal(parseSnowFlag('on'),true);
  assert.equal(parseSnowFlag('0'),false);assert.equal(parseSnowFlag('off'),false);
  assert.equal(parseSnowFlag(''),null);assert.equal(parseSnowFlag(null),null);assert.equal(parseSnowFlag('maybe'),null);
});
test('the link wins over the rule, and the rule over the setting', () => {
  assert.equal(wantsSnow({setting:true,link:false,rule:()=>true}),false);
  assert.equal(wantsSnow({setting:true,link:null,rule:()=>false}),false);
  assert.equal(wantsSnow({setting:false,link:null,rule:()=>true}),true);
  assert.equal(wantsSnow({setting:false,link:null,rule:()=>null}),false);
  assert.equal(wantsSnow({setting:true,link:null,rule:null}),true);
});
test('the snow fades in and out and never overshoots', () => {
  const theme=createSnowTheme({fadeSeconds:2});
  theme.set(false,{instant:true});assert.equal(theme.amount,0);
  theme.set(true);theme.advance(1);assert.equal(theme.amount,.5);theme.advance(5);assert.equal(theme.amount,1);
  theme.set(false);theme.advance(1);assert.equal(theme.amount,.5);theme.advance(5);assert.equal(theme.amount,0);
  theme.set(true,{instant:true});assert.equal(theme.amount,1);
});
test('Snow is off by default and only active admin can change it', () => {
  assert.equal(FLAGS.snow.default,false);
  const settings=createSettings(null);assert.equal(settings.get('snow'),false);assert.equal(settings.set('snow',true),false);settings.set('adminUnlocked',true);settings.set('admin',true);assert.ok(settings.set('snow',true));assert.equal(settings.get('snow'),true);
});
test('lit materials get the snow cover, the unlit and the exempt ones do not', () => {
  const compile=material=>{const shader={uniforms:{},vertexShader:'',fragmentShader:'void main(){\n#include <normal_fragment_maps>\n}'};material.onBeforeCompile(shader,null);return shader;};
  const lit=compile(new THREE.MeshLambertMaterial());
  assert.ok(lit.fragmentShader.includes('uSnowCover')&&lit.uniforms.uSnowCover===snowCover);
  assert.ok(compile(new THREE.MeshStandardMaterial()).fragmentShader.includes('uSnowCover'));
  assert.ok(!compile(new THREE.MeshBasicMaterial()).fragmentShader.includes('uSnowCover'));
  const exempt=new THREE.MeshLambertMaterial();exempt.userData.noSnow=true;
  assert.ok(!compile(exempt).fragmentShader.includes('uSnowCover'));
  assert.ok(!compile(new THREE.MeshLambertMaterial({transparent:true})).fragmentShader.includes('uSnowCover'));
  assert.ok(!addSnowCover({uniforms:{},fragmentShader:'void main(){}'}),'a shader without the anchor is left alone');
});
test('a material keeps its own compile hook and cache key under the cover', () => {
  const material=new THREE.MeshLambertMaterial();let called=0;
  material.onBeforeCompile=shader=>{called++;shader.fragmentShader+='//own';};
  material.customProgramCacheKey=()=>'own-key';
  const shader={uniforms:{},fragmentShader:'#include <normal_fragment_maps>'};material.onBeforeCompile(shader,null);
  assert.equal(called,1);assert.ok(shader.fragmentShader.includes('//own')&&shader.fragmentShader.includes('uSnowCover'));
  assert.equal(material.customProgramCacheKey(),'own-key|snow-cover');
  assert.notEqual(new THREE.MeshLambertMaterial().customProgramCacheKey(),new THREE.MeshBasicMaterial().customProgramCacheKey());
});
test('the flakes join the outdoor scene and leave it, with the cover, indoors', () => {
  const fall=createSnowfall({count:50}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  fall.update({scene,camera,time:1,amount:1,outdoors:true});
  assert.equal(fall.points.parent,scene);assert.equal(snowCover.value,1);
  fall.update({scene,camera,time:1,amount:1,outdoors:false});
  assert.equal(fall.points.parent,null);assert.equal(snowCover.value,0);
  fall.update({scene,camera,time:1,amount:0,outdoors:true});assert.equal(fall.points.parent,null);
});
test('a material whose compile hook is re-wrapped (cutOpening) still declares the cover once', () => {
  const material=new THREE.MeshStandardMaterial({vertexColors:true});
  // What src/streetcar-tunnel.js cutOpening does: read the hook and the key, set new ones that call them.
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){compile.call(this,shader,renderer);shader.fragmentShader+='//cut';};
  material.customProgramCacheKey=function(){return key.call(this)+'|cut-opening';};
  const shader={uniforms:{},fragmentShader:'#include <normal_fragment_maps>'};material.onBeforeCompile(shader,null);
  assert.equal(shader.fragmentShader.split('uniform float uSnowCover;').length-1,1);
  assert.ok(shader.fragmentShader.includes('//cut'));
  assert.equal(material.customProgramCacheKey().split('|snow-cover').length-1,1);
});
test('leaf cards and far-tree pictures get their own cover', () => {
  const leaves=new THREE.MeshStandardMaterial({alphaTest:.5});
  const shader={uniforms:{},fragmentShader:'#include <normal_fragment_maps>'};leaves.onBeforeCompile(shader,null);
  assert.ok(shader.fragmentShader.includes('*.5+.5'));assert.ok(leaves.customProgramCacheKey().endsWith('|snow-leaves'));
  const flat=new THREE.MeshBasicMaterial({alphaTest:.5});flat.userData.snowImpostor=true;
  const picture={uniforms:{},fragmentShader:'#include <map_fragment>'};flat.onBeforeCompile(picture,null);
  assert.ok(picture.fragmentShader.includes('vMapUv.y'));
  const plain=new THREE.MeshBasicMaterial();const other={uniforms:{},fragmentShader:'#include <map_fragment>'};plain.onBeforeCompile(other,null);
  assert.ok(!other.fragmentShader.includes('uSnowCover'));
});
