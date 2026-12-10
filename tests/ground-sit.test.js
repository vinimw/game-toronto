import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Group,Vector3} from 'three';
import {FootIK} from '../src/approved-character/foot-ik.js';
import {GroundSit,groundSupportRelease} from '../src/approved-character/ground-sit.js';
import {GroundSitPlayback} from '../src/approved-character/ground-sit-playback.js';
import {wristVolumeScale} from '../src/approved-character/wrist-support-skin.js';
import {supportFingerWeights} from '../src/approved-character/support-fingers.js';

function rig(lap){
  const root=new Group();
  root.position.set(10,2,-4);
  const bones=new Map();
  const add=(name,parent,x,y,z)=>{
    const bone=new Bone();
    bone.position.set(x,y,z);
    parent.add(bone);
    bones.set(name,bone);
    return bone;
  };
  const pelvis=add('Pelvis',root,0,.88,0);
  const spine=add('Spine',pelvis,0,.11,0);
  add('Head',spine,0,.45,0);
  for(const [side,x] of [['L',-.12],['R',.12]]){
    const thigh=add('Thigh.'+side,pelvis,x,-.02,0);
    const shin=add('Shin.'+side,thigh,0,-.38,0);
    const ankle=add('Foot.'+side,shin,0,-.38,0);
    add('Toe.'+side,ankle,0,-.05,-.13);
    const clavicle=add('Clavicle.'+side,spine,x*.63,.32,0);
    const upper=add('UpperArm.'+side,clavicle,x*.97,0,0);
    const forearm=add('Forearm.'+side,upper,0,.26,0);
    const hand=add('Hand.'+side,forearm,0,.21,0);
    const mirror=side==='R'?1:-1;
    // Match the approved rig's +Y arm axes and inward-facing palms.
    upper.quaternion.set(.242*mirror,.050,.938,-.242*mirror).normalize();
    forearm.quaternion.set(-.149,.126*mirror,-.058*mirror,.979).normalize();
    hand.quaternion.set(.034,-.047*mirror,.028*mirror,.998).normalize();
  }
  root.updateMatrixWorld(true);
  return {root,pelvis,sit:new GroundSit(bones,new FootIK(bones,1),lap),bones};
}

test('sitting keeps the world position and restores the pose on reset',()=>{
  const {root,pelvis,sit,bones}=rig();
  const origin=root.position.clone(),initial=pelvis.position.clone();
  const terrain={at:(_x,z)=>2-.08*(z+4)};
  sit.toggle();
  assert.equal(sit.phase,'sitting');
  sit.advance(1.65,false);
  assert.equal(sit.phase,'seated');
  sit.apply(root,terrain);
  assert.deepEqual(root.position,origin);
  assert.ok(pelvis.getWorldPosition(new Vector3()).y<2.3);
  for(const side of ['L','R']){
    const ankle=bones.get('Foot.'+side).getWorldPosition(new Vector3());
    const knee=bones.get('Shin.'+side).getWorldPosition(new Vector3());
    assert.ok(Math.abs(ankle.y-terrain.at(ankle.x,ankle.z)-.078)<.005);
    assert.ok(knee.y>ankle.y);
    const wrist=bones.get('Hand.'+side).getWorldPosition(new Vector3());
    assert.ok((wrist.x-knee.x)*(side==='R'?1:-1)>.04);
    assert.ok(wrist.y>knee.y+.06);
  }
  sit.reset();
  assert.equal(sit.phase,'standing');
  assert.deepEqual(pelvis.position,initial);
});

test('both a rise request and a movement command allow standing before translation',()=>{
  const {sit}=rig();
  sit.toggle();
  sit.advance(1.65,false);
  sit.toggle();
  assert.equal(sit.phase,'rising');
  assert.equal(sit.advance(.675,false),true);
  assert.equal(sit.advance(.675,false),false);
  sit.toggle();
  sit.advance(1.65,false);
  assert.equal(sit.advance(.1,true),true);
  assert.equal(sit.phase,'rising');
  assert.equal(sit.advance(1.35,true),false);
});

test('the support hand plants on a slope and pushes off without moving the root',()=>{
  const {root,sit,bones}=rig();
  root.rotation.y=.65;
  const origin=root.position.clone();
  const terrain={at:(x,z)=>2+.1*(x-10)-.08*(z+4)};
  const hand=bones.get('Hand.R');
  const standing=hand.quaternion.clone();
  sit.toggle();
  const crouchDuration=1.65*.79;
  sit.advance(crouchDuration,false);
  sit.apply(root,terrain);
  const seated=sit.supportDiagnostics();
  assert.equal(seated.weight,1);
  assert.ok(seated.horizontalErrorMeters<.025);
  assert.ok(seated.groundClearanceMeters>=.004);
  assert.ok(seated.palmTiltDegrees<15, String(seated.palmTiltDegrees));
  assert.ok(seated.palmClearanceMeters<.025, String(seated.palmClearanceMeters));
  const upright=new Vector3(0,1,0).applyQuaternion(bones.get('Spine').getWorldQuaternion(standing.clone()));
  const lateralLean=Math.asin(Math.abs(upright.dot(new Vector3(Math.cos(.65),0,-Math.sin(.65)))));
  assert.ok(lateralLean<.50, String(lateralLean));
  const shoulder=bones.get('UpperArm.R').getWorldPosition(new Vector3());
  const elbow=bones.get('Forearm.R').getWorldPosition(new Vector3());
  const wrist=hand.getWorldPosition(new Vector3());
  assert.ok(elbow.y<shoulder.y);
  assert.ok(elbow.clone().sub(shoulder).angleTo(wrist.sub(elbow))<Math.PI/2);
  const supportedWrist=hand.getWorldPosition(new Vector3());
  sit.easeLateralLean(root,.79,.40);
  assert.ok(hand.getWorldPosition(new Vector3()).distanceTo(supportedWrist)<1e-6);
  const softerUp=new Vector3(0,1,0).applyQuaternion(bones.get('Spine').getWorldQuaternion(standing.clone()));
  assert.ok(Math.abs(softerUp.dot(new Vector3(Math.cos(.65),0,-Math.sin(.65))))<.30);

  sit.restore();
  sit.advance(1.65-crouchDuration+.001,false);
  sit.apply(root,terrain);
  assert.equal(sit.phase,'seated');
  assert.equal(sit.supportDiagnostics(),null);
  const spineUp=new Vector3(0,1,0).applyQuaternion(bones.get('Spine').quaternion);
  assert.ok(Math.abs(spineUp.dot(new Vector3(Math.cos(.65),0,-Math.sin(.65))))<.06);

  sit.restore();
  sit.toggle();
  let pushing;
  for(let frame=0;frame<50&&!pushing;frame++){
    sit.restore();
    sit.advance(1/60,false);
    sit.apply(root,terrain);
    const support=sit.supportDiagnostics();
    if(support?.weight===1)pushing=support;
  }
  assert.ok(pushing,'the palm reaches the support during the rise');
  assert.equal(pushing.weight,1);
  assert.ok(Math.hypot(
    pushing.anchorXZ[0]-seated.anchorXZ[0],pushing.anchorXZ[1]-seated.anchorXZ[1],
  )<.06);
  assert.ok(pushing.horizontalErrorMeters<.03);
  assert.ok(pushing.groundClearanceMeters>=.004);
  assert.deepEqual(root.position,origin);
  sit.reset();
  assert.ok(hand.quaternion.equals(standing));
  assert.equal(sit.supportDiagnostics(),null);
});

test('the support wrist follows the reach with bounded flexion across frames',()=>{
  const {root,sit,bones}=rig({update(){},heightAt:(x,z)=>Math.abs(x-10)<.29&&z<-4.06?2.54:-Infinity});
  const hand=bones.get('Hand.R');
  const previousWorld=hand.getWorldQuaternion(hand.quaternion.clone());
  const terrain={at:(x,z)=>2+.1*(x-10)-.08*(z+4)};
  let supportedFrames=0;
  sit.toggle();
  for(let frame=0;frame<250;frame++){
    if(frame===130)sit.toggle();
    sit.restore();
    sit.advance(1/60,false);
    sit.apply(root,terrain);
    const support=sit.supportDiagnostics();
    if(support){
      supportedFrames++;
      assert.ok(support.flexDegrees<=85.001);
      assert.ok(support.groundClearanceMeters>=.004);
      assert.ok(support.forearmRollDegrees<=0&&support.forearmRollDegrees>=-75.001);
    }
    const world=hand.getWorldQuaternion(previousWorld.clone());
    if(sit.handReturn.progress)assert.ok(previousWorld.angleTo(world)<.20,JSON.stringify({frame,phase:sit.phase}));
    previousWorld.copy(world);
  }
  assert.ok(supportedFrames>30);
  assert.equal(sit.phase,'standing');
});

test('rising gives the hand a head start without changing the leg playback rate',()=>{
  const {root,sit}=rig();
  sit.toggle();
  for(let i=0;i<145;i++){
    sit.restore();
    sit.advance(1/60,false);
    sit.apply(root,null);
  }
  sit.toggle();
  let waitingFrames=0;
  while(sit.progress===1&&waitingFrames<30){
    sit.restore();
    sit.advance(1/60,false);
    sit.apply(root,null);
    waitingFrames++;
  }
  assert.ok(waitingFrames>=22&&waitingFrames<=26);
  while(sit.progress>.79){
    sit.restore();
    sit.advance(1/60,false);
    sit.apply(root,null);
  }
  const before=sit.progress;
  sit.advance(1/60,false);
  assert.ok(Math.abs(before-sit.progress-1/(60*1.35))<1e-8);
});

test('the hand release preserves the previous hip heights for the seated legs',()=>{
  const {root,sit,pelvis}=rig();
  sit.toggle();
  let previous=0;
  for(const [progress,hipHeight] of [[.85,.201],[.95,.208],[1,.215]]){
    sit.restore();
    sit.advance(1.65*(progress-previous),false);
    sit.apply(root,{at:()=>2});
    assert.ok(Math.abs(pelvis.getWorldPosition(new Vector3()).y-2-hipHeight)<1e-8);
    previous=progress;
  }
});

test('both hands settle at the clothing surface without hovering',()=>{
  const {root,sit}=rig({update(){},heightAt:()=>2.54});
  sit.toggle();
  sit.advance(1.65,false);
  sit.apply(root,null);
  for(const clearance of Object.values(sit.lapClearance)){
    assert.ok(clearance>=.002&&clearance<=.01, String(clearance));
  }
});

test('the wrist correction restores the blended radius without moving fully weighted vertices',()=>{
  const hingeAngle=Math.PI*.42;
  const compression=Math.cos(hingeAngle/2);
  const sineSquared=Math.sin(hingeAngle/2)**2;
  assert.ok(Math.abs(compression*wristVolumeScale(.5,sineSquared)-1)<1e-10);
  assert.equal(wristVolumeScale(0,sineSquared),1);
  assert.equal(wristVolumeScale(1,sineSquared),1);
  assert.equal(wristVolumeScale(.5,sineSquared,0),1);
});

test('the support rig weights the thumb and two finger joints without taking the palm',()=>{
  const weights=[0,0,0];
  assert.deepEqual(supportFingerWeights({y:.024,z:.039},weights),[0,0,0]);
  assert.deepEqual(supportFingerWeights({y:.061,z:.036},weights),[1,0,0]);
  assert.deepEqual(supportFingerWeights({y:.089,z:.034},weights),[0,1,0]);
  assert.deepEqual(supportFingerWeights({y:.058,z:-.018},weights),[0,0,1]);
  for(const y of [.032,.046,.061,.070,.080]){
    for(const z of [-.018,.010,.016,.036]){
      assert.ok(supportFingerWeights({y,z},weights).reduce((sum,weight)=>sum+weight,0)<=1+1e-8);
    }
  }
});

test('the hand releases over the last fifth of the gesture with a smooth stop',()=>{
  assert.equal(groundSupportRelease(.8),1);
  assert.ok(Math.abs(groundSupportRelease(.9)-.5)<1e-8);
  assert.equal(groundSupportRelease(1),0);
  let previous=1;
  for(let i=1;i<=20;i++){
    const weight=groundSupportRelease(.8+i/100);
    assert.ok(weight<previous&&previous-weight<.08);
    previous=weight;
  }
});

test('descent and ascent use the same pose and speed at matching points on a slope',()=>{
  const {root,sit,bones}=rig({update(){},heightAt:(x,z)=>Math.abs(x-10)<.29&&z<-4.06?2.54:-Infinity});
  const playback=new GroundSitPlayback(sit,[...bones.values()],{budgetMs:0,now:()=>0});
  const terrain={at:(x,z)=>2+(x-10)*.078-(z+4)*.10};
  const pose=()=>[...bones.values()].flatMap(bone=>[...bone.position.toArray(),...bone.quaternion.toArray()]);
  const update=dt=>{
    playback.advance(dt,false);
    playback.restore();
    playback.apply(root,terrain);
  };
  playback.setSeated(true);
  update(1/60);
  assert.equal(playback.cursor,0);
  assert.equal(playback.frames,null);
  for(let i=0;i<130&&!playback.frames;i++)update(1/60);
  assert.ok(playback.frames);
  const descent=[pose()];
  while(playback.phase!=='seated'){
    update(1/60);
    descent.push(pose());
  }
  assert.ok(descent.length>=100&&descent.length<=110);
  playback.setSeated(false);
  for(let i=descent.length-2;i>=0;i--){
    update(1/60);
    assert.ok(pose().every((value,index)=>Math.abs(value-descent[i][index])<1e-6));
  }
  assert.equal(playback.phase,'standing');
});
