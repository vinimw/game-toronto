import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone, Object3D, Vector3} from 'three';
import {
  GREETING_CANCEL_SECONDS, GREETING_DURATION, IDLE_FIRST_DELAY, IDLE_REPEAT_DELAY,
  IdleGreeting, greetingPose,
} from '../src/approved-character/idle-greeting.js';
import {GreetingBones} from '../src/approved-character/greeting-bones.js';
import {bindGameControls} from '../src/controls.js';

const STEP = 1 / 60;
// Advances the timer with a fixed step; returns the seconds until `phase` showed up.
function run(greeting, seconds, still = true, sitPhase = 'standing') {
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i++) greeting.update(STEP, still, sitPhase);
}
function until(greeting, phase, limit = 60) {
  let elapsed = 0;
  while (greeting.phase !== phase && elapsed < limit) { greeting.update(STEP, true); elapsed += STEP; }
  return elapsed;
}

test('the first wait and each repeat both use five seconds',() => {
  assert.equal(IDLE_FIRST_DELAY, 5);
  assert.equal(IDLE_REPEAT_DELAY, 5);
});

test('the first greeting starts after 5 s of stillness, not before',() => {
  const greeting = new IdleGreeting({random:()=>0});
  run(greeting, IDLE_FIRST_DELAY - .1);
  assert.equal(greeting.phase, 'waiting');
  assert.equal(greeting.active, false);
  run(greeting, .2);
  assert.equal(greeting.phase, 'greeting');
  assert.equal(greeting.active, true);
});

test('sitting holds for 5 s and rising finishes before the next choice',() => {
  const greeting = new IdleGreeting({random:()=>0});
  until(greeting, 'greeting');
  const playing = until(greeting, 'waiting');
  assert.ok(Math.abs(playing - GREETING_DURATION) < .05);
  assert.equal(greeting.count, 1);
  run(greeting, IDLE_REPEAT_DELAY - .1);
  assert.equal(greeting.phase, 'waiting');
  run(greeting, .2);
  assert.equal(greeting.phase, 'sitting');
  assert.equal(greeting.wantsSeated, true);
  run(greeting, IDLE_REPEAT_DELAY + .1, true, 'sitting');
  assert.equal(greeting.phase, 'sitting');
  greeting.update(STEP, true, 'seated');
  assert.equal(greeting.phase, 'waiting');
  assert.equal(greeting.wantsSeated, true);
  run(greeting, IDLE_REPEAT_DELAY - .1, true, 'seated');
  assert.equal(greeting.phase, 'waiting');
  run(greeting, .2, true, 'seated');
  assert.equal(greeting.phase, 'rising');
  assert.equal(greeting.wantsSeated, false);
  run(greeting, IDLE_REPEAT_DELAY + .1, true, 'rising');
  assert.equal(greeting.phase, 'rising');
  greeting.update(STEP, true, 'standing');
  run(greeting, IDLE_REPEAT_DELAY + .1);
  assert.equal(greeting.phase, 'greeting');
  until(greeting, 'waiting');
  assert.equal(greeting.count, 2);
  assert.equal(greeting.lastAction, 'greet');
});

test('activity while sitting or seated requests standing and restarts the first delay',()=>{
  for(const sitPhase of ['sitting','seated']){
    const greeting=new IdleGreeting({firstDelay:1,repeatDelay:2,random:()=>0});
    until(greeting,'greeting');
    until(greeting,'waiting');
    run(greeting,2.1);
    assert.equal(greeting.wantsSeated,true);
    greeting.update(STEP,true,sitPhase);
    greeting.update(STEP,false,sitPhase);
    assert.equal(greeting.wantsSeated,false);
    run(greeting,3,true,'rising');
    assert.equal(greeting.phase,'waiting');
    assert.equal(greeting.wait,1);
    run(greeting,1.1);
    assert.equal(greeting.phase,'greeting');
  }
});

test('any activity starts a fresh five-second countdown to the greeting',() => {
  const greeting = new IdleGreeting({random:()=>0});
  run(greeting, 4.5);
  greeting.update(STEP, false);
  run(greeting, 4.5);
  assert.equal(greeting.phase, 'waiting');
  run(greeting, .6);
  assert.equal(greeting.phase, 'greeting');
  until(greeting, 'waiting');
  run(greeting, 3);
  greeting.update(STEP, false);
  assert.equal(greeting.count, 0);
  run(greeting, IDLE_FIRST_DELAY - .1);
  assert.equal(greeting.phase, 'waiting');
  run(greeting, .2);
  assert.equal(greeting.phase, 'sitting');
});

test('moving mid-greeting eases the pose out instead of snapping, then waits 5 s again',() => {
  const greeting = new IdleGreeting({random:()=>0});
  until(greeting, 'greeting');
  run(greeting, 2);
  const before = greeting.pose.turn;
  assert.equal(before, 1);
  greeting.update(STEP, false);
  assert.equal(greeting.phase, 'cancelling');
  const after = greeting.pose.turn;
  assert.ok(after < 1 && after > .9, 'first cancelled frame has barely moved: ' + after);
  let previous = after, frames = 0;
  while (greeting.phase === 'cancelling') {
    greeting.update(STEP, false);
    assert.ok(greeting.pose.turn <= previous + 1e-9, 'monotonic ease-out');
    assert.ok(previous - greeting.pose.turn < .15, 'no large per-frame jump');
    previous = greeting.pose.turn; frames++;
  }
  assert.ok(Math.abs(frames * STEP - GREETING_CANCEL_SECONDS) < .05);
  assert.equal(greeting.phase, 'waiting');
  assert.equal(greeting.pose.turn, 0);
  assert.equal(greeting.pose.raise, 0);
  assert.equal(greeting.pose.smile, 0);
  run(greeting, IDLE_FIRST_DELAY - .1);
  assert.equal(greeting.phase, 'waiting');
  run(greeting, .2);
  assert.equal(greeting.phase, 'sitting');
});

test('stopping again before the ease-out ends does not restart the greeting early',() => {
  const greeting = new IdleGreeting({random:()=>0});
  until(greeting, 'greeting');
  run(greeting, 1);
  greeting.update(STEP, false);
  greeting.update(STEP, true);
  assert.equal(greeting.phase, 'cancelling');
  run(greeting, GREETING_CANCEL_SECONDS + .1);
  assert.equal(greeting.phase, 'waiting');
  assert.ok(greeting.wait > IDLE_FIRST_DELAY - .5);
});

test('custom delays and reset (dev review shortcut)',() => {
  const greeting = new IdleGreeting({firstDelay: 1, repeatDelay: 2, random:()=>0});
  run(greeting, 1.1);
  assert.equal(greeting.phase, 'greeting');
  greeting.reset();
  assert.equal(greeting.phase, 'waiting');
  assert.equal(greeting.wait, 1);
  assert.equal(greeting.count, 0);
});

test('the idle draw excludes the last manual or automatic choice and waits for external gestures',()=>{
  const greeting=new IdleGreeting({random:()=>.999});
  const choices=[];
  const play=action=>choices.push(action);
  const advance=(seconds,busy=false)=>{
    for(let frame=0;frame<Math.round(seconds/STEP);frame++)greeting.update(STEP,true,'standing',busy,play);
  };
  greeting.start('greet');
  advance(GREETING_DURATION+.1);
  advance(4.8);
  assert.deepEqual(choices,[]);
  advance(.2);
  assert.deepEqual(choices,['sleepy']);
  advance(12,true);
  assert.deepEqual(choices,['sleepy']);
  advance(4.9);
  assert.deepEqual(choices,['sleepy']);
  advance(.2);
  assert.deepEqual(choices,['sleepy','thumbs-up']);
  greeting.update(STEP,false);
  advance(5.1);
  assert.deepEqual(choices,['sleepy','thumbs-up','sleepy']);
});

test('zero or invalid frame time never advances the timer',() => {
  const greeting = new IdleGreeting({random:()=>0});
  for (const dt of [0, -1, NaN, undefined]) greeting.update(dt, true);
  assert.equal(greeting.wait, IDLE_FIRST_DELAY);
});

test('the pose starts and ends at rest and peaks mid-gesture',() => {
  const pose = {};
  for (const time of [0, GREETING_DURATION]) {
    greetingPose(time, pose);
    for (const channel of ['turn', 'raise', 'wave', 'smile']) assert.ok(Math.abs(pose[channel]) < 1e-9, channel + ' at ' + time);
  }
  greetingPose(2, pose);
  assert.equal(pose.turn, 1);
  assert.equal(pose.raise, 1);
  assert.equal(pose.smile, 1);
  assert.ok(Math.abs(pose.wave) <= 1);
  let peak = 0;
  for (let t = 1.3; t < 3; t += .01) peak = Math.max(peak, Math.abs(greetingPose(t, pose).wave));
  assert.ok(peak > .95, 'the hand really waves');
  let jump = 0, last = greetingPose(0, {});
  for (let t = STEP; t <= GREETING_DURATION; t += STEP) {
    const next = greetingPose(t, {});
    for (const channel of ['turn', 'raise', 'smile']) jump = Math.max(jump, Math.abs(next[channel] - last[channel]));
    last = next;
  }
  assert.ok(jump < .06, 'channels move smoothly frame to frame: ' + jump);
});

test('the smile follows the turn and is gone before the body turns back',() => {
  assert.ok(greetingPose(.4, {}).turn > greetingPose(.4, {}).smile, 'body turns before the smile shows');
  assert.equal(greetingPose(.8, {}).smile, 0, 'not while still turning in');
  assert.equal(greetingPose(3.6, {}).smile, 0, 'gone before turning back');
  for (let t = 0; t <= GREETING_DURATION; t += .01) {
    const pose = greetingPose(t, {});
    assert.ok(pose.smile <= .001 || pose.turn > .97, 'smile only while facing the camera, t=' + t);
  }
  assert.ok(greetingPose(2, {}).smile > .99);
});

function armRig() {
  const root = new Object3D();
  const make = (name, parent, position) => {
    const bone = new Bone(); bone.name = name; bone.position.copy(position); parent.add(bone); return bone;
  };
  const head = make('Head', root, new Vector3(0, 1.5, 0));
  const upper = make('UpperArm.R', root, new Vector3(.2, 1.3, 0));
  const fore = make('Forearm.R', upper, new Vector3(0, -.3, 0));
  const hand = make('Hand.R', fore, new Vector3(0, -.3, 0));
  root.updateMatrixWorld(true);
  const bones = new Map([['Head', head], ['UpperArm.R', upper], ['Forearm.R', fore], ['Hand.R', hand]]);
  return {root, bones, upper, fore, hand, head};
}
const worldTip = (rig, bone) => bone.getWorldPosition(new Vector3());

test('raising the arm lifts the hand sideways whichever way the avatar faces',() => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -2.1]) {
    const rig = armRig();
    rig.root.rotation.y = yaw;
    rig.root.updateMatrixWorld(true);
    const rest = worldTip(rig, rig.hand).y;
    const gesture = new GreetingBones(rig.bones);
    gesture.apply({raise: 1, wave: 0}, yaw);
    rig.root.updateMatrixWorld(true);
    assert.ok(worldTip(rig, rig.hand).y > rest + .2, 'hand rises at yaw ' + yaw);
    // The avatar's right side (cos, 0, -sin) is where the hand ends up.
    const shoulder = worldTip(rig, rig.upper), hand = worldTip(rig, rig.hand).sub(shoulder);
    assert.ok(hand.dot(new Vector3(Math.cos(yaw), 0, -Math.sin(yaw))) > .2, 'toward her right at yaw ' + yaw);
  }
});

test('a zero pose leaves every bone untouched',() => {
  const rig = armRig();
  const before = [rig.upper, rig.fore, rig.hand].map(bone => bone.quaternion.toArray());
  new GreetingBones(rig.bones).apply({raise: 0, wave: 0}, 1.2);
  [rig.upper, rig.fore, rig.hand].forEach((bone, i) => assert.deepEqual(bone.quaternion.toArray(), before[i]));
});

test('controls report when a finger or button is held, for the idle check',() => {
  class Surface extends EventTarget {
    style = {}; captured = new Set();
    setPointerCapture(id) { this.captured.add(id); }
    hasPointerCapture(id) { return this.captured.has(id); }
    releasePointerCapture(id) { this.captured.delete(id); }
    getBoundingClientRect() { return {left: 0, top: 0, width: 100, height: 100}; }
    send(type, props = {}) { const e = new Event(type, {cancelable: true}); Object.assign(e, {pointerId: 1, button: 0, clientX: 50, clientY: 50, ...props}); this.dispatchEvent(e); }
  }
  const canvas = new Surface(), joystick = new Surface(), runButton = new Surface();
  const controls = bindGameControls({canvas, joystick, stick: new Surface(), runButton,
    inputs: {keys: new Set(), joystickX: 0, joystickY: 0, runTouch: false}, camera: {yaw: 0, pitch: .25, distance: 9},
    settings: {yawSensitivity: .006, pitchSensitivity: .003, minPitch: .05, maxPitch: .75, minDistance: 5, maxDistance: 20}, enabled: () => true});
  assert.equal(controls.isPressing(), false);
  joystick.send('pointerdown', {pointerId: 5});
  assert.equal(controls.isPressing(), true);
  joystick.send('pointerup', {pointerId: 5});
  assert.equal(controls.isPressing(), false);
  runButton.send('pointerdown', {pointerId: 6});
  assert.equal(controls.isPressing(), true);
});

test('restore puts the arm back exactly, so a frame the mixer skips cannot stack the gesture',() => {
  const rig = armRig();
  const gesture = new GreetingBones(rig.bones);
  const before = [rig.upper, rig.fore].map(bone => bone.quaternion.toArray());
  // Three.js's mixer skips bones whose animated value did not change (zero dt):
  // simulate that by never re-writing them between frames.
  for (let frame = 0; frame < 5; frame++) {
    gesture.restore();
    rig.root.updateMatrixWorld(true);
    gesture.apply({raise: 1, wave: .5}, .7);
  }
  const posed = [rig.upper, rig.fore].map(bone => bone.quaternion.toArray());
  gesture.restore();
  [rig.upper, rig.fore].forEach((bone, i) => assert.deepEqual(bone.quaternion.toArray(), before[i]));
  rig.root.updateMatrixWorld(true);
  gesture.apply({raise: 1, wave: .5}, .7);
  [rig.upper, rig.fore].forEach((bone, i) => assert.deepEqual(bone.quaternion.toArray(), posed[i]), 'same pose every frame, not stacked');
});
