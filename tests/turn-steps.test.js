import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {FootIK} from '../src/approved-character/foot-ik.js';
import {STEP_GAP, STEP_LAG, STEP_SECONDS, STEP_SETTLE, TurnSteps, chooseStep, stepEase} from '../src/approved-character/turn-steps.js';

test('chooseStep: nothing under the twist limit, the more twisted foot first, never two at once',() => {
  assert.equal(chooseStep([0,0],[false,false],true),-1);
  assert.equal(chooseStep([STEP_LAG*.99,0],[false,false],true),-1);
  assert.equal(chooseStep([STEP_LAG*1.1,0],[false,false],true),0);
  assert.equal(chooseStep([.1,-STEP_LAG*1.5],[false,false],true),1);
  assert.equal(chooseStep([STEP_LAG*2,STEP_LAG*2],[false,true],true),-1,'a foot is already in the air');
  // once the body has stopped, a small leftover twist still gets a final step
  assert.equal(chooseStep([STEP_SETTLE*1.5,0],[false,false],false),0);
  assert.equal(chooseStep([STEP_SETTLE*.5,0],[false,false],false),-1);
  assert.equal(chooseStep([STEP_SETTLE*1.5,0],[false,false],true),-1,'while turning, only a real twist steps');
});

test('stepEase is smooth from 0 to 1',() => {
  assert.equal(stepEase(0),0);assert.equal(stepEase(1),1);assert.equal(stepEase(-1),0);assert.equal(stepEase(2),1);
  let last=0;for(let s=.01;s<=1;s+=.01){const e=stepEase(s);assert.ok(e>=last);last=e;}
});

// A two-leg skeleton in metres, standing at the origin, hips turned by `body`.
function legRig() {
  const root=new THREE.Object3D(),body=new THREE.Object3D();root.add(body);
  const bones=new Map(),home=[];
  for (const [side,x] of [['L',-.1],['R',.1]]) {
    const thigh=new THREE.Bone(),shin=new THREE.Bone(),ankle=new THREE.Bone(),toe=new THREE.Bone();
    thigh.position.set(x,.95,0);shin.position.set(0,-.45,.02);ankle.position.set(0,-.42,-.02);toe.position.set(0,-.05,.12);
    body.add(thigh);thigh.add(shin);shin.add(ankle);ankle.add(toe);
    bones.set('Thigh.'+side,thigh);bones.set('Shin.'+side,shin);bones.set('Foot.'+side,ankle);bones.set('Toe.'+side,toe);
    home.push([thigh,shin,ankle,toe].map(bone=>bone.quaternion.clone()));
  }
  const parts=[...bones.values()];
  const restore=()=>{ // what the animation mixer does every frame
    let i=0;for(const side of [0,1])for(const bone of [bones.get('Thigh.'+'LR'[side]),bones.get('Shin.'+'LR'[side]),bones.get('Foot.'+'LR'[side]),bones.get('Toe.'+'LR'[side])])bone.quaternion.copy(home[side][i++%4]);
    root.updateWorldMatrix(true,true);
  };
  return {root,body,bones,restore,parts};
}

test('a half turn is made of a few real steps: one foot always planted, planted feet do not slide, ends aligned',() => {
  const {root,body,bones,restore}=legRig();
  const ik=new FootIK(bones,1),steps=new TurnSteps(ik);
  const dt=1/60,turnSeconds=1.3;
  const ankles=['L','R'].map(side=>bones.get('Foot.'+side));
  const world=new THREE.Vector3(),previous=[new THREE.Vector3(),new THREE.Vector3()];
  let maxStepping=0,slide=0,airborne=0,closest=Infinity,highest=0;
  const frames=Math.ceil((turnSeconds+1)/dt);
  for(let i=0;i<=frames;i++){
    const t=i*dt,x=Math.min(1,t/turnSeconds),yaw=Math.PI*x*x*(3-2*x);
    body.rotation.y=yaw;restore();
    steps.update(dt,root,null,true,yaw);
    root.updateWorldMatrix(true,true);
    const a=new THREE.Vector3(),b=new THREE.Vector3();
    ankles[0].getWorldPosition(a);ankles[1].getWorldPosition(b);
    closest=Math.min(closest,Math.hypot(a.x-b.x,a.z-b.z));highest=Math.max(highest,a.y,b.y);
    maxStepping=Math.max(maxStepping,steps.stepping.filter(Boolean).length);
    ankles.forEach((ankle,k)=>{
      ankle.getWorldPosition(world);
      assert.ok(Number.isFinite(world.x+world.y+world.z),'finite ankle');
      if(i>10&&!steps.legs[k].stepping&&steps.weight>.95){slide=Math.max(slide,world.distanceTo(previous[k]));}
      if(steps.legs[k].stepping)airborne++;
      previous[k].copy(world);
    });
  }
  assert.equal(maxStepping,1,'never both feet in the air');
  assert.ok(steps.steps>=3&&steps.steps<=8,'steps: '+steps.steps);
  assert.ok(slide<.03,'a planted foot barely moves between frames: '+slide);
  assert.ok(airborne>0);
  assert.ok(closest>STEP_GAP*.7,'feet never pass close enough to hide one behind the other: '+closest);
  assert.ok(highest>.15,'the stepping foot really lifts: '+highest);
  assert.ok(Math.abs(steps.lags[0])<.2&&Math.abs(steps.lags[1])<.2,'feet end under the body: '+steps.lags);
  assert.ok(steps.weight>.99);
});

test('the IK hands back to the clip when the turn is over or interrupted, and reset clears it',() => {
  const {root,body,bones,restore}=legRig();
  const ik=new FootIK(bones,1),steps=new TurnSteps(ik);
  body.rotation.y=.5;restore();steps.update(1/60,root,null,true,.5);
  assert.equal(steps.engaged,true);
  for(let i=0;i<60;i++){restore();steps.update(1/60,root,null,false,.5);}
  assert.equal(steps.engaged,false);assert.equal(steps.weight,0);
  restore();steps.update(1/60,root,null,true,.5);
  steps.reset();
  assert.equal(steps.engaged,false);assert.equal(steps.steps,0);
});

test('a still body never steps',() => {
  const {root,body,bones,restore}=legRig();
  const ik=new FootIK(bones,1),steps=new TurnSteps(ik);
  for(let i=0;i<300;i++){body.rotation.y=.3;restore();steps.update(1/60,root,null,true,.3);}
  assert.equal(steps.steps,0);
  assert.ok(STEP_SECONDS>0);
});
