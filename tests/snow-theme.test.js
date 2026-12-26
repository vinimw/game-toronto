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
test('Snow is a setting that is on by default and can be turned off', () => {
  assert.equal(FLAGS.snow.default,true);
  const settings=createSettings(null);assert.equal(settings.get('snow'),true);settings.set('snow',false);assert.equal(settings.get('snow'),false);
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
