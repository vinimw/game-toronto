import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {Group, Matrix4, Vector3} from 'three';
import {prepareApprovedAvatar} from '../src/approved-character/avatar.js';
import {thumbsUpDuration, thumbsUpPose} from '../src/approved-character/thumbs-up.js';
import {handLayout} from '../src/approved-character/rig-layout.js';
import {Blink, blinkAmount, blinkDuration, eyelidDisplacement} from '../src/approved-character/blink.js';
import {readRigSource} from '../tools/art/export-character-rig.mjs';

const source=new URL('../public/assets/characters/character_deformacao.glb',import.meta.url);
const model=await readRigSource(await readFile(source));
const root=new Group();
const avatar=prepareApprovedAvatar(model.asset,root);
root.updateMatrixWorld(true);
const mesh=root.getObjectByProperty('isSkinnedMesh',true);
const rig=avatar.rig;

test('the approved rig has skinned controls for each finger and each facial region',()=>{
  const weightsByJoint=new Map();
  const {skinIndex,skinWeight}=mesh.geometry.attributes;
  for(let i=0;i<skinIndex.count;i++){
    let sum=0;
    for(let lane=0;lane<4;lane++){
      const index=skinIndex.getComponent(i,lane),weight=skinWeight.getComponent(i,lane);
      assert.ok(weight>=0&&weight<=1.00001);
      assert.ok(index<mesh.skeleton.bones.length);
      sum+=weight;
      weightsByJoint.set(index,(weightsByJoint.get(index)??0)+weight);
    }
    assert.ok(Math.abs(sum-1)<.0001);
  }
  assert.equal(Object.keys(rig.controls).length,47);
  for(const [name,binding] of Object.entries(rig.controls)){
    const index=mesh.skeleton.bones.findIndex(bone=>bone.name===binding);
    assert.ok(weightsByJoint.get(index)>1,name+' must deform the approved mesh');
  }
  for(const side of ['L','R']){
    for(const name of ['Thigh','Shin','Foot','Toe','Clavicle','UpperArm','Forearm','Hand']){
      assert.ok(rig.joints.includes(name+side),name+side);
    }
    for(const digit of ['Thumb','Index','Middle','Ring','Pinky']){
      const [first,second,third]=[1,2,3].map(n=>root.getObjectByName(rig.controls[digit+n+'.'+side]));
      assert.equal(first.parent.name,'Hand'+side);
      assert.equal(second.parent,first);
      assert.equal(third.parent,second);
    }
  }
});

function pick(control){
  const index=mesh.skeleton.bones.findIndex(bone=>bone.name===rig.controls[control]);
  const {skinIndex,skinWeight}=mesh.geometry.attributes;
  let best=0,vertex=-1;
  for(let v=0;v<skinIndex.count;v++){
    for(let i=0;i<4;i++){
      const weight=skinWeight.getComponent(v,i);
      if(skinIndex.getComponent(v,i)===index&&weight>best){vertex=v;best=weight;}
    }
  }
  assert.ok(best>.3,control);
  return vertex;
}
const position=index=>mesh.getVertexPosition(index,new Vector3());

test('moving and resetting facial and fingertip joints changes the mesh without drift',()=>{
  const channels=['BrowInner.L','UpperLid.R','LowerLip','Thumb3.L','Middle3.R'];
  const samples=channels.map(pick),neutral=samples.map(position);
  rig.setPose(Object.fromEntries(channels.map(name=>[name,{offset:[0,.004,0]}])));
  root.updateMatrixWorld(true);
  for(const [i,sample] of samples.entries())assert.ok(position(sample).distanceTo(neutral[i])>.001,channels[i]);
  rig.setPose();
  root.updateMatrixWorld(true);
  for(const [i,sample] of samples.entries())assert.ok(position(sample).distanceTo(neutral[i])<1e-6,channels[i]);
});

test('switching to the existing floor support preserves the right hand in the neutral pose',()=>{
  const right=pick('Index3.R'),face=pick('BrowInner.L');
  const neutral=position(right);
  rig.setSupport(true);
  rig.setPose({'Index3.R':{rotation:[0,.3,0]},'BrowInner.L':{offset:[0,.004,0]}});
  root.updateMatrixWorld(true);
  assert.ok(position(right).distanceTo(neutral)<1e-6);
  const posedFace=position(face);
  rig.setSupport(false);
  root.updateMatrixWorld(true);
  assert.ok(position(face).distanceTo(posedFace)<1e-6);
  assert.ok(position(right).distanceTo(neutral)>.001);
  rig.reset();
  root.updateMatrixWorld(true);
});

test('thumbs up eases in, holds, and returns the joints without moving the avatar',()=>{
  assert.deepEqual(thumbsUpPose(0),{weight:0,fingers:0});
  assert.deepEqual(thumbsUpPose(1.1),{weight:1,fingers:1});
  assert.deepEqual(thumbsUpPose(thumbsUpDuration),{weight:0,fingers:0});
  const origin=root.position.clone(),thumb=root.getObjectByName(rig.controls['Thumb3.R']);
  const hand=root.getObjectByName('HandR');
  const tick=(frames,speed=0)=>{
    for(let i=0;i<frames;i++)avatar.update(1/60,speed,{terrain:{at:()=>0},still:false});
    root.updateMatrixWorld(true);
  };
  avatar.reset();
  assert.equal(avatar.playThumbsUp(),true);
  assert.equal(avatar.playThumbsUp(),false);
  tick(66);
  assert.ok(avatar.diagnostics().wristVolumeScale>1.01,'wrist skin should retain its volume during the gesture');
  const handHeight=hand.getWorldPosition(new Vector3()).y;
  assert.ok(thumb.getWorldPosition(new Vector3()).y>handHeight+.045);
  const visual=root.getObjectByName('approved-avatar');
  const front=new Vector3(0,0,1).transformDirection(visual.matrixWorld);
  const palmNormal=new Vector3(1,0,0).transformDirection(hand.matrixWorld);
  assert.ok(palmNormal.dot(front)>.7,'palm must face the front of the character');
  const thumbBase=root.getObjectByName(rig.controls['Thumb1.R']).getWorldPosition(new Vector3());
  const thumbDirection=thumb.getWorldPosition(new Vector3()).sub(thumbBase).normalize();
  assert.ok(thumbDirection.y>.92,'thumb must extend upward');
  const {position:bindPositions,skinIndex,skinWeight}=mesh.geometry.attributes;
  const handIndex=mesh.skeleton.bones.indexOf(hand);
  const toHand=new Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[handIndex],mesh.bindMatrix);
  const point=new Vector3();
  for(const digit of ['Index','Middle','Ring','Pinky']){
    const [base,,,tip]=handLayout.R[digit];
    const tipPoint=new Vector3().fromArray(tip);
    const tipJoint=mesh.skeleton.bones.findIndex(bone=>bone.name===rig.controls[digit+'3.R']);
    let closest=Infinity,vertex=-1;
    for(let i=0;i<bindPositions.count;i++){
      if(![0,1,2,3].some(lane=>skinIndex.getComponent(i,lane)===tipJoint&&skinWeight.getComponent(i,lane)>.55))continue;
      const distance=point.fromBufferAttribute(bindPositions,i).applyMatrix4(toHand).distanceToSquared(tipPoint);
      if(distance<closest){closest=distance;vertex=i;}
    }
    assert.ok(vertex>=0,digit+' has a skinned fingertip');
    const posed=hand.worldToLocal(mesh.localToWorld(position(vertex)));
    assert.ok(posed.y<base[1]-.004,digit+' fingertip must curl back past its knuckle');
    assert.ok(posed.x>base[0]+.003&&posed.x<.028,digit+' fingertip must finish near the palm');
  }
  tick(90);
  assert.equal(avatar.thumbsUpTime,null);
  assert.equal(avatar.diagnostics().wristVolumeScale,1);
  assert.deepEqual(root.position,origin);
  assert.deepEqual(root.getObjectByName(rig.controls['Index2.R']).quaternion.toArray(),[0,0,0,1]);
  assert.equal(avatar.playThumbsUp(),true);
  tick(55);
  tick(18,3);
  assert.equal(avatar.thumbsUpTime,null);
  assert.equal(avatar.diagnostics().state,'Walk');
  assert.equal(avatar.playThumbsUp(),false);
});

test('the blink closes both apertures through the upper lids and leaves the rest of the face alone',()=>{
  for(const x of [-.052,.037]){
    const upper={x,y:.085,z:.096},lower={x,y:.064,z:.091};
    const down=eyelidDisplacement(upper),up=eyelidDisplacement(lower);
    assert.ok(down<-.012&&up>0&&-down>3*up);
    assert.ok(Math.abs(upper.y+down-lower.y-up)<.002);
  }
  assert.equal(eyelidDisplacement({x:.04,y:.112,z:.098}),0);
  assert.equal(eyelidDisplacement({x:.04,y:.074,z:-.08}),0);
  assert.equal(eyelidDisplacement({x:0,y:.041,z:.11}),0);
  const blinkIndex=mesh.morphTargetDictionary.Blink;
  const target=mesh.geometry.morphAttributes.position[blinkIndex];
  assert.ok(target.array.some(delta=>delta<-.014));
  avatar.reviewBlink(1);
  avatar.update(1/60,0);
  assert.equal(rig.blink,1);
  rig.setSupport(true);
  assert.equal(mesh.geometry.morphAttributes.position[blinkIndex],target);
  assert.equal(rig.blink,1);
  avatar.reset();
  assert.equal(rig.blink,0);
});

test('automatic blinks use varied intervals around 4.2 seconds and retain their closure timing',()=>{
  const samples=[.5,.5,.125,.5,.875,.5];
  const blink=new Blink(()=>samples.shift()??.5);
  assert.equal(blinkAmount(0),0);
  assert.equal(blinkAmount(.08),1);
  assert.ok(blinkAmount(.15)>0&&blinkAmount(.15)<1);
  assert.equal(blinkAmount(blinkDuration),0);
  const starts=[];
  let previous=0,full=false,reopened=false;
  for(let frame=1;frame<=840;frame++){
    const weight=blink.step(1/60);
    if(weight>0&&previous===0)starts.push(frame/60);
    if(weight===1)full=true;
    if(full&&weight===0)reopened=true;
    previous=weight;
  }
  const [first,second,third]=starts;
  assert.ok(Math.abs(first-4.2)<.04);
  assert.ok(Math.abs(second-first-3.6)<.04);
  assert.ok(Math.abs(third-second-4.8)<.04);
  assert.equal(new Blink(()=>0).wait,3.4);
  assert.ok(new Blink(()=>.999999).wait>4.99);
  assert.ok(full&&reopened);
});

test('calibrated finger hinges fold all fingertips toward the palm on the approved rig',()=>{
  avatar.reset();
  const hand=root.getObjectByName('HandR');
  const pose={};
  for(const digit of Object.keys(handLayout.R)){
    const angles=digit==='Thumb'?[1.02,.62,.34]:[1.34,1.40,.69];
    angles.forEach((curl,index)=>{pose[`${digit}${index+1}.R`]={curl};});
  }
  rig.setPose(pose);
  root.updateMatrixWorld(true);
  for(const [digit,anchors] of Object.entries(handLayout.R)){
    const last=root.getObjectByName(rig.controls[digit+'3.R']);
    const tip=hand.worldToLocal(last.localToWorld(new Vector3().fromArray(anchors[3]).sub(new Vector3().fromArray(anchors[2]))));
    assert.ok(tip.y<anchors[3][1]-.014,digit);
    if(digit==='Thumb')assert.ok(tip.z>.022&&tip.z<.046,'thumb folds across the fingers');
    else assert.ok(tip.x>-.004&&tip.x<.019,'finger curls toward the palm');

  }
  rig.reset();
});

test('the sleepy gesture animates the face while both arms follow the ordinary idle clip',()=>{
  const head=root.getObjectByName('Head');
  const lowerLip=root.getObjectByName(rig.controls.LowerLip);
  const arms=['L','R'].flatMap(side=>['UpperArm','Forearm','Hand'].map(name=>root.getObjectByName(name+side)));
  const fingers=['L','R'].flatMap(side=>['Thumb','Index','Middle','Ring','Pinky'].flatMap(name=>
    [1,2,3].map(joint=>root.getObjectByName(rig.controls[name+joint+'.'+side]))));
  const tick=(speed=0)=>avatar.update(1/60,speed,{terrain:{at:()=>0},still:false});
  const frames=432;
  avatar.reset();
  const idle=Array.from({length:frames},()=>{
    tick();
    return arms.map(bone=>bone.quaternion.clone());
  });
  avatar.reset();
  const neutralHead=head.quaternion.clone();
  const neutralLip=lowerLip.position.clone();
  const rootPosition=root.position.clone();
  assert.equal(avatar.playSleepy(),true);
  assert.equal(avatar.playThumbsUp(),false);
  avatar.reviewBlink(0);
  let closedFrames=0;
  for(let frame=0;frame<frames;frame++){
    tick();
    arms.forEach((bone,index)=>assert.deepEqual(bone.quaternion.toArray(),idle[frame][index].toArray(),bone.name));
    fingers.forEach(bone=>assert.equal(bone.quaternion.w,1,bone.name));
    assert.equal(avatar.diagnostics().wristVolumeScale,1);
    if(rig.blink===1)closedFrames++;
    if(frame===100){
      assert.ok(rig.blink>.9);
      assert.ok(head.quaternion.angleTo(neutralHead)>.1);
      assert.ok(lowerLip.position.y<neutralLip.y-.003);
    }
  }
  assert.ok(Math.abs(closedFrames/60-5)<=1/60);
  assert.equal(rig.blink,0);
  assert.equal(avatar.sleepyTime,null);
  assert.equal(avatar.canPlayThumbsUp,true);
  assert.deepEqual(lowerLip.position,neutralLip);
  assert.deepEqual(root.position,rootPosition);
  assert.equal(avatar.playSleepy(),true);
  for(let i=0;i<75;i++)tick();
  for(let i=0;i<16;i++)tick(3);
  assert.equal(avatar.sleepyTime,null);
  assert.equal(avatar.diagnostics().state,'Walk');
  avatar.reset();
});

test('Joia and Sono turn toward the camera before performing and restore the original heading',()=>{
  const faceYaw=Math.PI-.05;
  const originalHeading=root.rotation.y;
  const originalPosition=root.position.clone();
  const tick=(frames,speed=0)=>{
    for(let frame=0;frame<frames;frame++)avatar.update(1/60,speed,{terrain:{at:()=>0},faceYaw});
  };
  for(const [play,time,finishFrames] of [
    ['playThumbsUp','thumbsUpTime',220],
    ['playSleepy','sleepyTime',520],
  ]){
    avatar.reset();
    assert.equal(avatar[play](),true);
    tick(35);
    assert.equal(avatar[time],0);
    assert.ok(avatar.diagnostics().bodyYaw>.2&&avatar.diagnostics().bodyYaw<faceYaw-.2);
    tick(52);
    assert.ok(avatar[time]>0);
    assert.ok(Math.abs(avatar.diagnostics().bodyYaw-faceYaw)<.001);
    assert.ok(avatar.diagnostics().turnSteps>0);
    tick(finishFrames);
    assert.equal(avatar[time],null);
    assert.equal(avatar.diagnostics().bodyYaw,originalHeading);
    assert.equal(root.rotation.y,originalHeading);
    assert.deepEqual(root.position,originalPosition);
    assert.equal(avatar[play](),true);
    tick(20);
    tick(23,3);
    assert.equal(avatar[time],null);
    assert.equal(avatar.diagnostics().bodyYaw,originalHeading);
  }
  avatar.reset();
});
