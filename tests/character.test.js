import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCharacter} from '../src/character.js';

test('character knees flex independently and return to a stable standing pose',()=>{
  const character=createCharacter(new THREE.Scene());
  const legs=character.root.children.filter(object=>object.isBone&&Math.abs(object.position.x)>.1);
  assert.equal(legs.length,2);
  const knees=legs.map(leg=>leg.children.find(object=>object.isBone));
  const ankles=knees.map(knee=>knee.children.find(object=>object.isBone));
  const terrain={at:(x,z)=>z*.2};
  let articulated=false;
  for(let frame=0;frame<70;frame++){
    character.update(1/60,5.1,{terrain});
    articulated ||= Math.abs(knees[0].rotation.x-knees[1].rotation.x)>.15;
  }
  assert.ok(articulated);
  for(let frame=0;frame<120;frame++)character.update(1/60,0,{terrain});
  assert.ok(Math.abs(knees[0].rotation.x-knees[1].rotation.x)<.01);
  for(const [i,ankle] of ankles.entries())
    assert.ok(Math.abs(legs[i].rotation.x+knees[i].rotation.x+ankle.rotation.x)<1e-8);
});

test('sprint adds forward lean and arm swing to the normal trot',()=>{
  function sample(sprinting){
    const character=createCharacter(new THREE.Scene());
    const torso=character.root.children.find(bone=>bone.isBone&&bone.position.x===0);
    const shoulder=torso.children.find(bone=>bone.isBone&&bone.position.x>0);
    let peakSwing=0;
    for(let frame=0;frame<120;frame++){
      // Same actual speed isolates the animation change made by the sprint input.
      character.update(1/60,5.1,{sprinting});
      if(frame>45)peakSwing=Math.max(peakSwing,Math.abs(shoulder.rotation.x));
    }
    return {lean:-torso.rotation.x,swing:peakSwing};
  }
  const trot=sample(false),sprint=sample(true);
  assert.ok(trot.lean>.08 && trot.swing>.35);
  assert.ok(sprint.lean>trot.lean+.10 && sprint.swing>trot.swing+.18);
});
