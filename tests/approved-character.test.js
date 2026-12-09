import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {createCharacter} from '../src/character.js';
import {playbackRate,requiredClips,selectClip} from '../src/approved-character/locomotion.js';
import physics from '../src/approved-character/physics.json' with {type:'json'};

test('shipped GLB retains the seven clips, approved mesh and physics joints',()=>{
  const bytes=readFileSync(new URL('../public/assets/characters/character_deformacao.glb',import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.deepEqual(gltf.animations.map(clip=>clip.name).sort(),requiredClips.toSorted());
  assert.equal(gltf.skins[0].joints.length,36);
  const triangles=gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((count,part)=>count+gltf.accessors[part.indices].count/3,0);
  assert.equal(triangles,176000);
  const names=new Set(gltf.skins[0].joints.map(index=>gltf.nodes[index].name));
  for (const name of [...physics.hair.chains.flat(),...physics.cloth.chains.flat(),...physics.colliders.map(item=>item.bone)])
    assert.ok(names.has(name),name);
});

test('approved states follow executed movement and tolerate a blocked character holding Shift',()=>{
  assert.equal(selectClip('Idle',2,0,true,15,0),'Idle');
  assert.equal(selectClip('Idle',2,.9,false,1,0),'Start');
  assert.equal(selectClip('Start',.08,.9,false,1,0),'Start');
  assert.equal(selectClip('Start',.12,.9,false,1,0),'Walk');
  assert.equal(selectClip('Start',.02,5.1,false,1,0),'Walk');
  assert.equal(selectClip('Idle',2,5.1,false,1,0),'Walk');
  assert.equal(selectClip('Idle',2,9,true,1,0),'Run');
  assert.equal(selectClip('Stop',.01,5.1,false,2,0),'Walk');
  assert.equal(selectClip('Walk',2,9,true,1,0),'Run');
  assert.equal(selectClip('Run',2,9,true,15,0),'Sprint');
  assert.equal(selectClip('Sprint',2,0,true,15,0),'Stop');
  assert.equal(selectClip('Stop',.2,0,true,15,0),'Stop');
  assert.equal(selectClip('Stop',.6,0,true,15,0),'Idle');
  assert.equal(selectClip('Idle',2,0,false,1,.04),'Turn');
});

test('load failure retains the stable root and animated procedural fallback',async context=>{
  context.mock.method(console,'warn',()=>{});
  const scene=new Scene();
  const avatar=createCharacter(scene,{load:async()=>{throw new Error('missing GLB');}});
  assert.equal(await avatar.ready,false);
  assert.equal(avatar.root.parent,scene);
  avatar.update(1/60,5.1);
  assert.equal(avatar.diagnostics().state,'fallback');
  assert.ok(avatar.root.children.some(child=>child.isBone && child.visible));
});

test('clip cadence scales with actual displacement and stays bounded at 15×',()=>{
  assert.ok(playbackRate('Walk',1.2)<playbackRate('Walk',2.5));
  assert.ok(playbackRate('Walk',2.5)<playbackRate('Walk',5.1));
  assert.ok(playbackRate('Walk',5.1)<playbackRate('Walk',10.2));
  assert.equal(playbackRate('Walk',5.1*15),1.75);
  assert.equal(playbackRate('Sprint',9*15),1.75);
  assert.equal(playbackRate('Idle',0),1);
});
