import test from 'node:test';
import assert from 'node:assert/strict';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {createWalkTest,movePlayer} from '../src/movement.js';

test('solid tree blocks 15× traversal and permits tangential motion',()=>{
  const environment=createObstacleGrid(2);
  environment.add({id:'tree:1',kind:'tree',sector:'north',x:0,z:0,radius:.4});
  const walk=createWalkTest([],[-20,-20,20,20],{environment});
  assert.equal(walk.inspect(0,0).obstacleId,'tree:1');
  const direct=movePlayer([-2,0],[4,0],walk,.05);
  assert.ok(direct.position[0]<=-.75);
  const tangent=movePlayer([-.8,0],[.2,1.5],walk,.05);
  assert.ok(tangent.position[1]>1);
  environment.add({id:'tree:2',kind:'tree',x:0,z:2,radius:.4});
  assert.ok(movePlayer([-2,1],[4,0],walk,.05).position[0]>0);
  environment.remove('tree:1');
  assert.ok(walk(0,0));
});

test('rotated rock bounds behave consistently at grid boundaries',()=>{
  const environment=createObstacleGrid(2);
  environment.add({id:'rock',kind:'stone',x:2,z:-2,halfX:1,halfZ:.3,yaw:Math.PI/4});
  const walk=createWalkTest([],[-20,-20,20,20],{environment});
  assert.equal(walk.inspect(2,-2).reason,'stone');
  assert.ok(walk(3.1,-.9));
  const diagonal=movePlayer([.5,-3.5],[2,2],walk,.05);
  assert.notDeepEqual(diagonal.position,[2.5,-1.5]);
});
