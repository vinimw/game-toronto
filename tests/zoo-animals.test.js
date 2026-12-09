import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMesher} from '../src/dressing-mesher.js';
import {animalReach,buildAnimal} from '../src/zoo-animals.js';
import {drapeSurfaceUniform} from '../src/terrain-surface-drape.js';
import {zooSpecies} from '../src/high-park-zoo.js';

const build=(kind,options={})=>{
  const mesher=createMesher();
  buildAnimal(mesher,kind,new THREE.Matrix4(),{variant:0,graze:false,...options});
  const geometry=mesher.build(),box=new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
  return {geometry,box,triangles:geometry.attributes.position.count/3};
};

test('every zoo species has a finite, grounded, budgeted model in both poses',()=>{
  for(const kind of Object.keys(zooSpecies)){
    for(const graze of [false,true])for(const variant of [0,1,3]){
      const {geometry,box,triangles}=build(kind,{graze,variant});
      for(const name of ['position','normal','color'])assert.ok(geometry.attributes[name].array.every(Number.isFinite),kind+' '+name);
      assert.ok(box.min.y>-.06&&box.min.y<.08,kind+' stands on the ground '+box.min.y);
      assert.ok(box.max.y>.4&&box.max.y<3.3,kind+' has a believable height '+box.max.y);
      assert.ok(triangles<3200,kind+' stays within its triangle budget '+triangles);
      assert.ok(triangles>300,kind+' is more than a few boxes '+triangles);
    }
    assert.ok(animalReach[kind]>0,kind+' has a contact-shade radius');
  }
});

test('animal bodies use smooth normals instead of flat facets',()=>{
  const {geometry}=build('llama');
  const normals=geometry.attributes.normal,positions=geometry.attributes.position,seen=new Map();
  let shared=0;
  for(let i=0;i<positions.count;i++){
    const key=[positions.getX(i),positions.getY(i),positions.getZ(i)].map(v=>v.toFixed(4)).join();
    const normal=new THREE.Vector3().fromBufferAttribute(normals,i);
    if(seen.has(key)&&seen.get(key).distanceTo(normal)<1e-3)shared++;
    seen.set(key,normal);
  }
  assert.ok(shared>positions.count*.2,'vertices shared between triangles keep one normal: '+shared);
});

test('uniform drape splits every triangle to one depth, so neighbours leave no T-junction',()=>{
  const bump={at:(x,z)=>.6*Math.exp(-((x-4)**2+(z-4)**2)/6)};
  const square=[[0,0],[8,0],[8,8],[0,8]];
  const vertices=[];
  for(const [a,b,c] of [[0,1,2],[0,2,3]])for(const k of [a,b,c])vertices.push(square[k][0],.1,square[k][1]);
  const {positions,depth}=drapeSurfaceUniform(vertices,bump,.05,4);
  assert.ok(depth>=1);
  const triangles=[];
  for(let i=0;i<positions.length;i+=9)triangles.push([0,3,6].map(k=>[positions[i+k],positions[i+k+2]]));
  const distance=(p,a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);
  };
  for(const [i,triangle] of triangles.entries())for(const p of triangle)for(const [j,other] of triangles.entries()){
    if(i===j)continue;
    for(let e=0;e<3;e++){
      const a=other[e],b=other[(e+1)%3],d=distance(p,a,b);
      const endpoint=Math.hypot(p[0]-a[0],p[1]-a[1])<1e-6||Math.hypot(p[0]-b[0],p[1]-b[1])<1e-6;
      assert.ok(endpoint||d>1e-6,'vertex lies inside a neighbouring edge');
    }
  }
});
