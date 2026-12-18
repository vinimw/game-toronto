import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {createCharacter} from '../src/character.js';
import {WALK_SPEED} from '../src/player-speed-settings.js';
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
  assert.equal(selectClip('Idle',2,.5,false,1,0),'Start');
  assert.equal(selectClip('Start',.08,.5,false,1,0),'Start');
  assert.equal(selectClip('Start',.12,.5,false,1,0),'Walk');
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
  assert.ok(playbackRate('Walk',2.5)<playbackRate('Walk',WALK_SPEED));
  assert.equal(playbackRate('Walk',5.1*15),1.75);
  assert.equal(playbackRate('Sprint',9*15),1.75);
  assert.equal(playbackRate('Idle',0),1);
});

test('walking seam keeps its pose and reduces the change in angular velocity',async()=>{
  const {QuaternionKeyframeTrack,Quaternion}=await import('three');
  const {smoothLoopSeam}=await import('../src/approved-character/locomotion-loop.js');
  const times=[0,.05,.10,.90,.95,1];
  const angles=[0,-.035,-.06,-.14,-.08,0];
  const values=angles.flatMap(angle=>[Math.sin(angle/2),0,0,Math.cos(angle/2)]);
  const track=new QuaternionKeyframeTrack('FootL.quaternion',times,values);
  function mismatch(interpolant){
    const at=t=>new Quaternion().fromArray(interpolant.evaluate(t));
    const dt=.0002;
    const before=at(1-dt), end=at(1), start=at(0), after=at(dt);
    const angle=q=>2*Math.atan2(q.x,q.w);
    return Math.abs((angle(end)-angle(before))-(angle(after)-angle(start)))/dt;
  }
  const original=mismatch(track.createInterpolant());
  smoothLoopSeam(track,1);
  const interpolant=track.createInterpolant();
  assert.ok(mismatch(interpolant)<original*.35);
  assert.deepEqual(Array.from(interpolant.evaluate(0)),Array.from(interpolant.evaluate(1)));
  assert.ok(Math.abs(interpolant.evaluate(.10)[0]-values[8])<1e-6);
});

test('all repeating gaits start at zero without the exported one-frame hold',async()=>{
  const {AnimationClip,VectorKeyframeTrack}=await import('three');
  const {prepareLocomotionLoop}=await import('../src/approved-character/locomotion-loop.js');
  const frame=1/24;
  for (const [name,endFrame] of [['Walk',30],['Run',21],['Sprint',18]]) {
    const track=new VectorKeyframeTrack('Pelvis.position',[frame,2*frame,(endFrame-1)*frame,endFrame*frame],
      [0,0,0, .1,0,0, -.1,0,0, 0,0,0]);
    const clip=new AnimationClip(name,endFrame*frame,[track]);
    prepareLocomotionLoop(clip);
    assert.equal(track.times[0],0);
    assert.ok(Math.abs(clip.duration-(endFrame-1)*frame)<1e-7);
    assert.ok(Math.abs(track.times.at(-1)-clip.duration)<1e-7);
  }
});

test('hair responds to head motion without lag from horizontal world travel',async()=>{
  const {Bone,Group}=await import('three');
  const {Springs}=await import('../src/approved-character/springs.js');
  function rig(){
    const root=new Group(),head=new Bone(),bones=new Map();
    root.add(head);
    for(const chain of physics.hair.chains){
      let parent=head;
      for(const name of chain){
        const bone=new Bone();
        bone.position.y=.11;
        if(parent===head)bone.rotation.x=Math.PI-.22;
        parent.add(bone);bones.set(name,bone);parent=bone;
      }
    }
    const springs=new Springs(bones,{...physics,cloth:{chains:[]},colliders:[]},1);
    return {root,head,springs};
  }
  const fixed=rig(),moving=rig();
  let peak=0;
  for(let i=0;i<120;i++){
    moving.root.position.z=i*.18;
    for(const {root,head,springs} of [fixed,moving]){
      head.rotation.y=.26*Math.sin(i*.13);
      springs.update(1/60,i/60,'balanced',root.position);
    }
    for(const [index,node] of moving.springs.groups[0].entries()){
      const angle=node.bone.quaternion.angleTo(node.rest);
      peak=Math.max(peak,angle);
      assert.ok(angle<=node.limit+1e-6);
      assert.ok(node.bone.quaternion.angleTo(fixed.springs.groups[0][index].bone.quaternion)<1e-6);
    }
  }
  assert.ok(peak>.015,'head movement still bends the hair');
  moving.springs.reset();
  for(const {bone,rest} of moving.springs.groups[0])assert.ok(bone.quaternion.angleTo(rest)<1e-6);
});
