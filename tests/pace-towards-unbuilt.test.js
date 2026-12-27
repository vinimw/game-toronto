// Spec 0208: she eases off before a street block that is still being built.
import test from 'node:test';
import assert from 'node:assert/strict';
import {paceTowardsUnbuilt,PACE_REACH,PACE_MIN,sectorId} from '../src/toronto-sectors.js';
import {PlayerController} from '../src/player-controller.js';

test('with every block ahead built she keeps her whole pace',()=>{
  assert.equal(paceTowardsUnbuilt([4695,-2394],[0,-1],()=>false),1);
});

test('the nearer the unbuilt block ahead, the slower, never below the floor',()=>{
  const wall=-2400,unbuilt=id=>id===sectorId(4695,wall-1);
  const far=paceTowardsUnbuilt([4695,wall+60],[0,-1],unbuilt),near=paceTowardsUnbuilt([4695,wall+20],[0,-1],unbuilt),edge=paceTowardsUnbuilt([4695,wall+1],[0,-1],unbuilt);
  assert.ok(far<1&&far>near&&near>edge,`${far} > ${near} > ${edge}`);
  assert.equal(edge,PACE_MIN);
  assert.equal(paceTowardsUnbuilt([4695,wall+PACE_REACH+30],[0,-1],unbuilt),1,'beyond the reach nothing changes');
});

test('walking away from the unbuilt block costs nothing, and no heading means no change',()=>{
  const unbuilt=id=>id===sectorId(4695,-2401);
  assert.equal(paceTowardsUnbuilt([4695,-2380],[0,1],unbuilt),1);
  assert.equal(paceTowardsUnbuilt([4695,-2380],[0,0],unbuilt),1);
});

test('the player controller scales the step by the pace',()=>{
  const player=new PlayerController();player.setMultiplier(8);
  const walk=pace=>player.move([0,0],{right:0,forward:1,yaw:0,running:false,dt:.016,canWalk:()=>true,radius:.35,pace}).speed;
  assert.ok(walk(.25)<walk(1)*.3);
  assert.equal(walk(undefined),walk(1));
});
