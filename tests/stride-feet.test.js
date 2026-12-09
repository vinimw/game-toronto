import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {FootIK} from '../src/approved-character/foot-ik.js';
import {StrideFeet} from '../src/approved-character/stride-feet.js';
import {cycleSeconds, playbackRate, stanceFraction, strideReach} from '../src/approved-character/locomotion.js';

// Two legs under a pelvis held 20 cm low, so the legs can reach ~58 cm ahead/behind.
function rig() {
  const root=new THREE.Object3D(),body=new THREE.Object3D();body.position.y=-.2;root.add(body);
  const bones=new Map();
  for (const [side,x] of [['L',-.1],['R',.1]]) {
    const thigh=new THREE.Bone(),shin=new THREE.Bone(),ankle=new THREE.Bone(),toe=new THREE.Bone();
    thigh.position.set(x,.95,0);shin.position.set(0,-.45,.02);ankle.position.set(0,-.42,-.02);toe.position.set(0,-.05,.12);
    body.add(thigh);thigh.add(shin);shin.add(ankle);ankle.add(toe);
    bones.set('Thigh.'+side,thigh);bones.set('Shin.'+side,shin);bones.set('Foot.'+side,ankle);bones.set('Toe.'+side,toe);
  }
  const rest=[...bones.values()].map(bone=>bone.quaternion.clone());
  const restore=()=>{[...bones.values()].forEach((bone,i)=>bone.quaternion.copy(rest[i]));root.updateWorldMatrix(true,true);};
  return {root,bones,restore};
}

for (const [clip,speed] of [['Walk',1],['Walk',2],['Run',2.5]]) {
  test(`${clip} at ${speed} m/s: stance feet stay put on the ground instead of sliding`,() => {
    const {root,bones,restore}=rig();
    const ik=new FootIK(bones,1),feet=new StrideFeet(ik);
    const dir=new THREE.Vector3(0,0,-1),dt=1/60,rate=playbackRate(clip,speed),cycle=cycleSeconds[clip]/rate;
    const ankles=['L','R'].map(side=>bones.get('Foot.'+side));
    const here=[new THREE.Vector3(),new THREE.Vector3()],before=[new THREE.Vector3(),new THREE.Vector3()];
    let sliding=0,count=0,worst=0;
    for (let i=0;i<60*6;i++) {
      root.position.z-=speed*dt;restore();
      feet.update(dt,root,null,true,clip,(i*dt/cycle)%1,cycle,speed,dir);
      root.updateWorldMatrix(true,true);
      ankles.forEach((ankle,k)=>ankle.getWorldPosition(here[k]));
      assert.ok(here.every(v=>Number.isFinite(v.x+v.y+v.z)),'finite');
      if (i>60) {
        for (const k of [0,1]) { // feet in the stance part of the cycle, after the first few frames of it
          const position=((i*dt/cycle)+ik.feet[k].phase)%1;
          if (position>.06&&position<stanceFraction[clip]) {const slide=Math.abs(here[k].z-before[k].z)/dt;sliding+=slide;count++;worst=Math.max(worst,slide);}
        }
      }
      here.forEach((v,k)=>before[k].copy(v));
    }
    assert.ok(count>60);
    assert.ok(feet.weight>.99);
    // Without matching, the stance foot moved with the body (~100% of the speed).
    assert.ok(sliding/count<speed*.2,`${clip} ${speed}: slides at ${(sliding/count).toFixed(2)} m/s`);
    assert.ok(strideReach[clip]>0);
  });
}

test('hands back to the clip when locomotion ends, and reset clears it',() => {
  const {root,bones,restore}=rig();
  const feet=new StrideFeet(new FootIK(bones,1)),dir=new THREE.Vector3(0,0,-1);
  for (let i=0;i<30;i++){restore();feet.update(1/60,root,null,true,'Walk',(i/60)%1,.7,2,dir);}
  assert.equal(feet.engaged,true);
  for (let i=0;i<60;i++){restore();feet.update(1/60,root,null,false,'Idle',0,0,0,dir);}
  assert.equal(feet.engaged,false);assert.equal(feet.weight,0);
  restore();feet.update(1/60,root,null,true,'Walk',0,.7,2,dir);feet.reset();
  assert.equal(feet.engaged,false);
});
