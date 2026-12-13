import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {walkClip,gaitAngle,HIP,KNEE,ANKLE} from '../src/man-character/man-walk.js';

// Spec 0066: a standing skeleton with the bones the walk moves.
function skeleton() {
  const root=new THREE.Group();
  const add=(name,parent,x,y,z=0)=>{
    const bone=new THREE.Bone();
    bone.name='mixamorig'+name;
    bone.position.set(x,y,z);
    parent.add(bone);
    return bone;
  };
  const hips=add('Hips',root,0,.5);
  const spine=add('Spine1',hips,0,.1),neck=add('Neck',spine,0,.14);
  add('Head',neck,0,.09);
  for (const [side,s] of [['Left',1],['Right',-1]]) {
    const thigh=add(side+'UpLeg',hips,.06*s,-.03),shin=add(side+'Leg',thigh,0,-.22);
    const foot=add(side+'Foot',shin,0,-.22);
    add(side+'ToeBase',foot,0,-.03,.09);
    const arm=add(side+'Arm',spine,.1*s,.1),fore=add(side+'ForeArm',arm,0,-.15);
    add(side+'Hand',fore,0,-.12);
  }
  return root;
}

test('the gait tables close on themselves',()=>{
  for (const table of [HIP,KNEE,ANKLE]) {
    assert.equal(table.length,11);
    assert.equal(table[0],table.at(-1));
    assert.ok(Math.abs(gaitAngle(table,.999)-gaitAngle(table,0))<1);
  }
});

test('the walk loops, keeps a foot on the ground and bends the knees',()=>{
  const model=skeleton(),clip=walkClip(skeleton());
  const mixer=new THREE.AnimationMixer(model);
  mixer.clipAction(clip).play();
  const at=name=>model.getObjectByName('mixamorig'+name).getWorldPosition(new THREE.Vector3());
  model.updateMatrixWorld(true);
  const ground=Math.min(at('LeftFoot').y,at('LeftToeBase').y);
  let highest=0,bent=0;
  const step=clip.duration/40;
  for (let i=1;i<40;i++) {
    mixer.update(step);
    model.updateMatrixWorld(true);
    const soles=['Left','Right'].map(side=>Math.min(at(side+'Foot').y,at(side+'ToeBase').y));
    assert.ok(Math.abs(Math.min(...soles)-ground)<.04,`no foot on the ground at key ${i}`);
    highest=Math.max(highest,soles[0]-ground);
    const thigh=at('LeftLeg').sub(at('LeftUpLeg')),shin=at('LeftFoot').sub(at('LeftLeg'));
    bent=Math.max(bent,thigh.angleTo(shin)*180/Math.PI);
  }
  assert.ok(highest>.02,'the swinging foot lifts');
  assert.ok(bent>45 && bent<75,'knee bend '+bent);
  for (const track of clip.tracks) {
    const size=track.getValueSize(),first=track.values.slice(0,size),last=track.values.slice(-size);
    first.forEach((value,i)=>assert.ok(Math.abs(Math.abs(value)-Math.abs(last[i]))<1e-4,track.name));
  }
});
