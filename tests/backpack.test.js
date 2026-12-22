import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group,Matrix4,Vector3} from 'three';
import {readRigSource} from '../tools/art/export-character-rig.mjs';
import {prepareApprovedAvatar} from '../src/approved-character/avatar.js';
import {characterAssets,getCharacter} from '../src/characters/registry.js';
import {backpackAsset} from '../src/preload-plan.js';

const read=path=>readFile(new URL('../public/'+path,import.meta.url));

test('both character downloads include the same backpack',()=>{
  assert.ok(characterAssets(getCharacter('woman')).includes(backpackAsset));
  assert.deepEqual(characterAssets(getCharacter('man')),['assets/characters/man.glb',backpackAsset]);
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

test('take-off and put-on fade continuously, reverse their path, and finish during movement',async()=>{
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
  assert.ok(material.opacity<opacity&&opacity-material.opacity<.06,'movement continues the gradual fade instead of popping the bag back');
  step(.5,1);
  assert.equal(avatar.backpackBusy,true,'walking continues the current animation');
  assert.equal(material.opacity,0);
  step(.7,1);
  assert.equal(accessory.visible,false);
  assert.equal(avatar.diagnostics().backpack.worn,false);
  step(.1);
  assert.equal(avatar.wearBackpack(),true);step(1.1);
  assert.ok(material.opacity>0&&material.opacity<1);
  avatar.reset();
  assert.equal(accessory.visible,false,'teleport/reset preserves last completed state');
  assert.equal(avatar.wearBackpack(),true);step(3);
  assert.equal(accessory.visible,true);assert.equal(material.opacity,1);
  assert.equal(avatar.diagnostics().backpack.worn,true);
  assert.equal(original.opacity,1);
});

test('male backpack follows Mixamo, supports both actions and remains independent from the woman',async()=>{
  const {prepareManAvatar}=await import('../src/man-character/man-avatar.js');
  const {collectResources,disposeScene}=await import('../src/scene-resources.js');
  const [{asset:man},{asset:woman},{asset:bag}]=await Promise.all([
    read(getCharacter('man').asset).then(readRigSource),read(getCharacter('woman').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  const root=new Group(),femaleRoot=new Group();
  const baseline=prepareManAvatar(man,new Group(),{height:1.91,headScale:1.14});
  const avatar=prepareManAvatar({...man,backpack:bag.scene},root,{height:1.91,headScale:1.14});
  prepareApprovedAvatar({...woman,backpack:bag.scene},femaleRoot,{greeting:{firstDelay:999}});
  assert.equal(avatar.diagnostics().scale,baseline.diagnostics().scale);
  const maleBag=root.getObjectByName('man-backpack'),femaleBag=femaleRoot.getObjectByName('woman-backpack');
  assert.equal(maleBag.parent.name,'mixamorigSpine2');
  const maleMesh=maleBag.getObjectByProperty('isMesh',true),femaleMesh=femaleBag.getObjectByProperty('isMesh',true);
  assert.notEqual(maleMesh.geometry,femaleMesh.geometry,'male strap fit owns its geometry');
  assert.deepEqual(femaleMesh.geometry.attributes.position.array,bag.scene.getObjectByProperty('isMesh',true).geometry.attributes.position.array,'female/source strap geometry remains unchanged');
  const fitted=maleMesh.geometry.attributes.position,original=bag.scene.getObjectByProperty('isMesh',true).geometry.attributes.position;
  let changed=0;
  for(let i=0;i<fitted.count;i++){
    if(original.getZ(i)>=-.18)assert.deepEqual([fitted.getX(i),fitted.getY(i),fitted.getZ(i)],[original.getX(i),original.getY(i),original.getZ(i)],'bag shell remains unchanged');
    else if(fitted.getZ(i)!==original.getZ(i))changed++;
  }
  assert.ok(changed>100,'straps are fitted around the torso');
  assert.notEqual(maleMesh.material,femaleMesh.material);
  const local=maleBag.matrix.clone();
  const step=(seconds,speed=0,options={})=>{for(let t=0;t<seconds;t+=1/60){root.position.x+=speed/60;root.rotation.y+=speed*.001;avatar.update(1/60,speed,options);}};
  step(1,2);step(1,5,{sprinting:true});root.updateMatrixWorld(true);
  assert.ok(maleBag.matrixWorld.elements.every((v,i)=>Math.abs(v-new Matrix4().multiplyMatrices(maleBag.parent.matrixWorld,local).elements[i])<1e-6));
  assert.equal(avatar.removeBackpack(),false,'cannot start while moving');
  step(.1);assert.equal(avatar.removeBackpack(),true);assert.equal(avatar.playAction('dance'),false);
  step(1.8);const alpha=maleMesh.material.opacity;
  assert.ok(alpha>0&&alpha<1);assert.equal(femaleMesh.material.opacity,1);
  step(.4,1);assert.equal(avatar.backpackBusy,true);assert.equal(maleMesh.material.opacity,0);
  step(1,1);assert.equal(avatar.backpackWorn,false);assert.equal(maleBag.visible,false);
  step(.1);assert.equal(femaleBag.visible,true);assert.equal(avatar.wearBackpack(),true);step(3,2);assert.equal(maleBag.visible,true);
  avatar.update(.01,0,{quality:'low',castShadow:true});assert.equal(maleMesh.castShadow,false);
  let disposed=false;maleMesh.geometry.addEventListener('dispose',()=>{disposed=true;});
  disposeScene(femaleRoot,collectResources(root));assert.equal(disposed,false,'unchosen female must not dispose shared chosen backpack geometry');
});

test('both characters finish removing and wearing when walking or running starts at any phase',async()=>{
  const {prepareManAvatar}=await import('../src/man-character/man-avatar.js');
  const [{asset:man},{asset:woman},{asset:bag}]=await Promise.all([
    read(getCharacter('man').asset).then(readRigSource),read(getCharacter('woman').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  for(const [name,asset,prepare] of [['man',man,prepareManAvatar],['woman',woman,prepareApprovedAvatar]]){
    for(const movingAt of [.35,1.2,2.3]){
      const root=new Group(),avatar=prepare({...asset,backpack:bag.scene},root,{greeting:{firstDelay:999}});
      const step=(seconds,moving=false)=>{
        for(let t=0;t<seconds;t+=1/60){
          const sprinting=moving&&t>seconds/2,speed=moving?(sprinting?5:2):0;
          root.position.x+=speed/60;root.rotation.y+=moving?.01:0;
          avatar.update(1/60,speed,{sprinting,terrain:{at:()=>0}});
        }
      };
      for(const [action,worn] of [['removeBackpack',false],['wearBackpack',true]]){
        step(.05);assert.equal(avatar[action](),true,name+' '+action);
        step(movingAt);const time=avatar.diagnostics().backpack.time;
        step(.1,true);
        assert.ok(avatar.diagnostics().backpack.time>time,'movement advances, never cancels/restarts');
        assert.equal(avatar.backpackBusy,true);
        step(3-movingAt,true);
        assert.equal(avatar.backpackBusy,false);
        assert.equal(avatar.backpackWorn,worn,name+' '+action+' at '+movingAt);
        assert.ok(['Walk','Run','Sprint'].includes(avatar.diagnostics().state));
        assert.ok(root.position.x>0);
        root.traverse(o=>{if(o.isBone)assert.ok(o.quaternion.toArray().every(Number.isFinite));});
      }
    }
  }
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

test('male delivery state and while-moving starts match the female API',async()=>{
  const {prepareManAvatar}=await import('../src/man-character/man-avatar.js');
  const [{asset:man},{asset:bag}]=await Promise.all([
    read(getCharacter('man').asset).then(readRigSource),read(backpackAsset).then(readRigSource),
  ]);
  const root=new Group(),avatar=prepareManAvatar({...man,backpack:bag.scene},root);
  const step=seconds=>{for(let t=0;t<seconds;t+=1/60){root.position.x+=3/60;avatar.update(1/60,3);}};
  assert.equal(avatar.hasBackpack,true);
  assert.equal(avatar.setBackpackWorn(false),true);
  assert.equal(avatar.backpackWorn,false);assert.equal(avatar.backpackBusy,false);
  step(.2);
  assert.equal(avatar.wearBackpack(),false,'menu still starts standing');
  assert.equal(avatar.wearBackpack({whileMoving:true}),true,'delivery starts while walking');
  step(3.2);assert.equal(avatar.backpackWorn,true);assert.equal(avatar.backpackBusy,false);
  assert.equal(avatar.removeBackpack({whileMoving:true}),true);
  step(3.2);assert.equal(avatar.backpackWorn,false);assert.equal(avatar.backpackBusy,false);
  avatar.setBackpackWorn(true);assert.equal(avatar.backpackWorn,true);
});
