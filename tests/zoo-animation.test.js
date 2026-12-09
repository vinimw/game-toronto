import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createMesher} from '../src/dressing-mesher.js';
import {BONE,buildAnimal} from '../src/zoo-animals.js';
import {ZooAnimal,animalTraits,createAnimalModel,createZooLife} from '../src/zoo-animation.js';
import {zooPens,zooPlacements,zooSpecies,zooWalkable} from '../src/high-park-zoo.js';

const world=JSON.parse(readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url)));
const flat={at:()=>0};
const model=(kind,variant=0)=>{
  const mesher=createMesher(),rig=buildAnimal(mesher,kind,new THREE.Matrix4(),{variant});
  return {rig,...createAnimalModel(mesher.build(),rig,new THREE.MeshStandardMaterial())};
};
const make=(kind,{variant=0,stand=()=>true,graze=false,seed=3}={})=>{
  const {rig,...rest}=model(kind,variant);
  return new ZooAnimal({kind,variant,position:[0,0],yaw:0,model:rest,rig,stand,terrain:flat,graze,seed});
};

test('every species has traits and a rig whose bones all own geometry',()=>{
  for(const kind of Object.keys(zooSpecies)){
    assert.ok(animalTraits[kind],kind+' has traits');
    const {rig,mesh}=model(kind);
    const used=new Set(Array.from(mesh.geometry.attributes.skinIndex.array).filter((_,i)=>i%4===0));
    for(const bone of [BONE.body,BONE.neck,BONE.head,BONE.legFL,BONE.legFR])assert.ok(used.has(bone),kind+' bone '+bone);
    if(kind!=='emu'&&kind!=='peafowl')for(const bone of [BONE.legBL,BONE.legBR,BONE.tail])assert.ok(used.has(bone),kind+' bone '+bone);
    assert.ok(rig.legLength>0);
    for(const pivot of rig.pivots)assert.ok(pivot.every(Number.isFinite));
  }
});

test('a fully grazing pose keeps head and hooves out of the ground',()=>{
  for(const kind of Object.keys(zooSpecies)){
    const animal=make(kind,{graze:true});
    animal.grazeAmount=1;animal.apply(0);
    const {root,mesh}=animal.model;
    root.updateMatrixWorld(true);mesh.skeleton.update();
    const point=new THREE.Vector3();let lowest=Infinity;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,point);point.applyMatrix4(mesh.matrixWorld);lowest=Math.min(lowest,point.y);
    }
    assert.ok(lowest>-.2,kind+' lowest point '+lowest.toFixed(2));
  }
});

test('walking swings the legs in diagonal pairs and stops when idle',()=>{
  const animal=make('reindeer');
  animal.state='walk';animal.target=[50,0];animal.yaw=0;
  for(let i=0;i<90;i++)animal.update(1/30);
  const {bones}=animal.model;
  assert.ok(animal.speed>.3,'it gets up to speed '+animal.speed);
  assert.ok(Math.abs(bones[BONE.legFL].rotation.z)>.01);
  assert.ok(Math.abs(bones[BONE.legFL].rotation.z-bones[BONE.legBR].rotation.z)<1e-9,'diagonal legs move together');
  assert.ok(Math.abs(bones[BONE.legFL].rotation.z+bones[BONE.legFR].rotation.z)<1e-9,'opposite legs alternate');
  animal.state='idle';animal.timer=99;
  for(let i=0;i<120;i++)animal.update(1/30);
  assert.ok(animal.speed<.02&&Math.abs(bones[BONE.legFL].rotation.z)<.01);
});

test('animals wander inside their paddock, away from props, trees and each other',()=>{
  const life=createZooLife();let moved=0,total=0,closest=Infinity;
  for(const pen of zooPens){
    const placement=zooPlacements(world,pen),stand=zooWalkable(world,pen,placement),mates=[];
    for(const item of placement.animals){
      const animal=life.add(new ZooAnimal({kind:item.species,variant:item.variant,position:item.position,yaw:item.yaw,
        scale:item.scale,graze:item.graze,model:model(item.species,item.variant),rig:model(item.species,item.variant).rig,stand,terrain:flat,seed:pen.osmId+item.variant*131}));
      animal.start=item.position;animal.stand=stand;animal.others=mates;mates.push(animal);
    }
  }
  for(let step=0;step<30*240;step++){
    life.update(step/30+.5,null);
    for(const animal of life.animals){
      assert.ok(animal.stand(animal.x,animal.z),animal.kind+' left its walkable area at step '+step);
      for(const other of animal.others)if(other!==animal)closest=Math.min(closest,Math.hypot(other.x-animal.x,other.z-animal.z));
    }
  }
  for(const animal of life.animals){total++;if(Math.hypot(animal.x-animal.start[0],animal.z-animal.start[1])>1)moved++;}
  assert.ok(total>=25);
  assert.ok(moved>total*.4,'a good share of the animals actually walked: '+moved+'/'+total);
  assert.ok(closest>.35,'animals keep their distance '+closest.toFixed(2));
});

test('the zoo clock skips animals far from the camera',()=>{
  const life=createZooLife({range:50}),near=life.add(make('llama')),far=life.add(make('llama'));
  far.x=500;
  life.update(0,{position:{x:0,z:0}});
  const before=[near.clock,far.clock];
  life.update(.05,{position:{x:0,z:0}});
  assert.ok(near.clock>before[0]&&far.clock===before[1]);
});

test('only the male peafowl opens a fan',()=>{
  const male=make('peafowl',{variant:0}),female=make('peafowl',{variant:1});
  male.fanTimer=0;male.update(.5);male.fanTarget=1;
  for(let i=0;i<90;i++)male.update(1/30);
  assert.ok(male.male&&!female.male);
});
