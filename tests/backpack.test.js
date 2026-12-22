import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group,Matrix4,Vector3} from 'three';
import {readRigSource} from '../tools/art/export-character-rig.mjs';
import {prepareApprovedAvatar} from '../src/approved-character/avatar.js';
import {characterAssets,getCharacter} from '../src/characters/registry.js';
import {backpackAsset} from '../src/preload-plan.js';

const read=path=>readFile(new URL('../public/'+path,import.meta.url));

test('female loading includes the backpack; male loading stays independent',()=>{
  assert.ok(characterAssets(getCharacter('woman')).includes(backpackAsset));
  assert.deepEqual(characterAssets(getCharacter('man')),['assets/characters/man.glb']);
});

test('backpack export stays within the mobile geometry and download budget',async()=>{
  const bytes=await read(backpackAsset);
  const {document}=await readRigSource(bytes);
  const triangles=document.meshes.flatMap(mesh=>mesh.primitives).reduce((n,p)=>n+document.accessors[p.indices].count/3,0);
  assert.ok(triangles>0&&triangles<=20000,triangles);
  assert.ok(bytes.length<2*1024*1024,bytes.length);
  assert.equal(document.skins,undefined);
  assert.equal(document.animations,undefined);
  assert.ok(document.images.length>=2);
});

test('the backpack follows the actual Spine through walking, running and sitting without changing body scale',async()=>{
  const [{asset:woman},{asset:bag}]=await Promise.all([
    read(getCharacter('woman').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  const baseline=prepareApprovedAvatar(woman,new Group(),{height:2,headScale:.89});
  const root=new Group();
  const avatar=prepareApprovedAvatar({...woman,backpack:bag.scene},root,{height:2,headScale:.89});
  assert.equal(avatar.diagnostics().scale,baseline.diagnostics().scale);
  const backpack=root.getObjectByName('woman-backpack');
  assert.equal(backpack.parent.name,'Spine');
  assert.notEqual(backpack,bag.scene,'each prepared avatar owns its accessory transform');
  const local=backpack.matrix.clone();
  for(const [speed,sprinting] of [[0,false],[2,false],[5,true]]){
    for(let i=0;i<45;i++){
      root.position.x+=speed/60;root.rotation.y+=.005;
      avatar.update(1/60,speed,{sprinting,terrain:{at:()=>0},quality:'high',castShadow:true});
      root.updateMatrixWorld(true);
      const expected=new Matrix4().multiplyMatrices(backpack.parent.matrixWorld,local);
      assert.ok(backpack.matrixWorld.elements.every((v,j)=>Math.abs(v-expected.elements[j])<1e-6));
    }
  }
  avatar.update(1/60,0,{quality:'low',castShadow:true});
  backpack.traverse(o=>{if(o.isMesh)assert.equal(o.castShadow,false);});
  for(let i=0;i<120;i++)avatar.update(1/60,0,{terrain:{at:()=>0}});
  assert.equal(avatar.playSit(),true);
  for(let i=0;i<180;i++)avatar.update(1/60,0,{terrain:{at:()=>0}});
  root.updateMatrixWorld(true);
  assert.ok(backpack.getWorldPosition(new Vector3()).toArray().every(Number.isFinite));
  assert.deepEqual(backpack.matrix.elements,local.elements);
  assert.equal(bag.scene.parent,null,'source stays reusable');
});

test('take-off and put-on fade continuously, reverse their path, and cancel gently on movement',async()=>{
  const {backpackDuration,backpackPose}=await import('../src/approved-character/backpack-action.js');
  let previous=1;
  for(let t=0;t<=backpackDuration;t+=1/120){
    const remove=backpackPose(t),wear=backpackPose(backpackDuration-t,true);
    assert.ok(remove.alpha<=previous+1e-8&&previous-remove.alpha<.03);
    assert.ok(remove.alpha>=0&&remove.alpha<=1);
    assert.ok(Math.abs(remove.alpha-wear.alpha)<1e-8);
    previous=remove.alpha;
  }
  const [{asset:woman},{asset:bag}]=await Promise.all([
    read(getCharacter('woman').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  const original=bag.scene.getObjectByProperty('isMesh',true).material;
  const root=new Group(),avatar=prepareApprovedAvatar({...woman,backpack:bag.scene},root,{greeting:{firstDelay:999}});
  const accessory=root.getObjectByName('woman-backpack'),material=accessory.getObjectByProperty('isMesh',true).material;
  assert.notEqual(material,original,'fading owns its material, not another avatar’s material');
  const step=(seconds,speed=0)=>{for(let t=0;t<seconds;t+=1/60)avatar.update(1/60,speed,{terrain:{at:()=>0}});};
  assert.equal(avatar.wearBackpack(),false);
  assert.equal(avatar.removeBackpack(),true);
  assert.equal(avatar.removeBackpack(),false);
  assert.equal(avatar.playWave(),false);
  step(1.8);
  assert.ok(material.opacity>0&&material.opacity<1);
  const opacity=material.opacity;
  step(1/60,1);
  assert.ok(Math.abs(material.opacity-opacity)<.03,'movement does not pop the bag back');
  step(.5,1);
  assert.equal(avatar.diagnostics().backpack.worn,true);
  assert.equal(material.opacity,1);
  step(.1);
  assert.equal(avatar.removeBackpack(),true);step(3);
  assert.equal(accessory.visible,false);
  assert.equal(avatar.diagnostics().backpack.worn,false);
  assert.equal(avatar.wearBackpack(),true);step(1.1);
  assert.ok(material.opacity>0&&material.opacity<1);
  avatar.reset();
  assert.equal(accessory.visible,false,'teleport/reset preserves last completed state');
  assert.equal(avatar.wearBackpack(),true);step(3);
  assert.equal(accessory.visible,true);assert.equal(material.opacity,1);
  assert.equal(avatar.diagnostics().backpack.worn,true);
  assert.equal(original.opacity,1);
});

test('a scene can start with the bag off or on instantly (spec 0106: worn only during a delivery)',async()=>{
  const [{asset:woman},{asset:bag}]=await Promise.all([
    read(getCharacter('woman').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  const root=new Group(),avatar=prepareApprovedAvatar({...woman,backpack:bag.scene},root,{greeting:{firstDelay:999}});
  const accessory=root.getObjectByName('woman-backpack');
  assert.equal(avatar.hasBackpack,true);
  assert.equal(avatar.setBackpackWorn(false),true);
  assert.equal(accessory.visible,false);assert.equal(avatar.backpackWorn,false);assert.equal(avatar.backpackBusy,false);
  assert.equal(avatar.setBackpackWorn(true),true);
  assert.equal(accessory.visible,true);assert.equal(avatar.backpackWorn,true);
});

test('a delivery pickup keeps its gesture going while she walks (spec 0106)',async()=>{
  const [{asset:woman},{asset:bag}]=await Promise.all([
    read(getCharacter('woman').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  const root=new Group(),avatar=prepareApprovedAvatar({...woman,backpack:bag.scene},root,{greeting:{firstDelay:999}});
  const step=(seconds,speed=0)=>{for(let t=0;t<seconds;t+=1/60)avatar.update(1/60,speed,{terrain:{at:()=>0}});};
  avatar.setBackpackWorn(false);
  step(.2,3);
  assert.equal(avatar.wearBackpack(),false,'the ordinary action still waits for her to stop');
  assert.equal(avatar.wearBackpack({whileMoving:true}),true,'but a delivery pickup starts while walking');
  step(3.2,3);
  assert.equal(avatar.backpackWorn,true,'it finishes on its own, no cancel');
  assert.equal(avatar.removeBackpack({whileMoving:true}),true);step(3.2,3);
  assert.equal(avatar.backpackWorn,false);
});
