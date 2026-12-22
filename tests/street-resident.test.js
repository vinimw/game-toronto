import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3,Vector3} from 'three';
import {readRigSource} from '../tools/art/export-character-rig.mjs';
import {STREET_RESIDENT,RESIDENT_ASSET,buildStreetResident,residentProps,residentBytes,residentTestSpawn} from '../src/street-resident.js';
import {buildYongeStreetLife} from '../src/yonge-street-life.js';
import {collectResources} from '../src/scene-resources.js';
import {assets} from '../src/asset-fetch.js';
import {sectorId} from '../src/toronto-sectors.js';

const bytes=()=>readFile(new URL('../public/'+RESIDENT_ASSET,import.meta.url));

test('seated NPC retains its silhouette within the mobile mesh, texture and file budget',async()=>{
  const buffer=await bytes(),{asset,document,binary}=await readRigSource(buffer);
  assert.ok(buffer.length<4*1024*1024,buffer.length);
  assert.equal(document.meshes.length,1);assert.equal(document.skins,undefined);assert.equal(document.animations,undefined);
  const triangles=document.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+document.accessors[p.indices].count/3,0);
  assert.ok(triangles>15000&&triangles<=50000,triangles);
  const box=new Box3().setFromObject(asset.scene),size=box.getSize(new Vector3());
  assert.ok(Math.abs(box.min.y)<1e-5);assert.ok(Math.abs(size.y-1.1)<.001);
  assert.ok(size.x>.65&&size.x<1&&size.z>.6&&size.z<1);
  assert.equal(document.images.length,3);
  // All embedded JPEGs are 1024²; no accidental 4096 texture reaches mobile.
  for(const image of document.images){
    const v=document.bufferViews[image.bufferView],data=binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
    let dimensions=null;
    for(let i=2;i<data.length-9;){
      if(data[i]!==255){i++;continue;}const marker=data[i+1];
      if([0xc0,0xc1,0xc2].includes(marker)){dimensions=[data.readUInt16BE(i+5),data.readUInt16BE(i+7)];break;}
      i+=2+data.readUInt16BE(i+2);
    }
    assert.deepEqual(dimensions,[1024,1024]);
  }
});

test('only the Broadway sector downloads the resident; unrelated sectors request nothing',async context=>{
  const calls=[],expected=new ArrayBuffer(8);
  context.mock.method(assets,'load',async path=>{calls.push(path);return expected;});
  assert.equal(await residentBytes('toronto:26:-31'),null);assert.deepEqual(calls,[]);
  assert.equal(await residentBytes(STREET_RESIDENT.sector),expected);assert.deepEqual(calls,[RESIDENT_ASSET]);
  assert.equal(sectorId(STREET_RESIDENT.x,STREET_RESIDENT.z),STREET_RESIDENT.sector);
});

test('belongings are finite, grounded and batched within a small geometry budget on Low and High',()=>{
  for(const quality of ['low','high']){
    const props=residentProps(quality);props.geometry.computeBoundingBox();
    const box=props.geometry.boundingBox;
    assert.ok(box.min.y>=-.01&&box.max.y<.5);
    assert.ok(box.min.x>-.8&&box.max.x<.85&&box.min.z>-.6&&box.max.z<.7);
    assert.ok(props.geometry.attributes.position.count/3<6000);
    assert.ok([...props.geometry.attributes.position.array].every(Number.isFinite));
    assert.equal(props.castShadow,quality!=='low');props.geometry.dispose();props.material.map.dispose();props.material.dispose();
  }
});

test('Broadway replaces the old primitive person and owns every resource until the sector unloads',async()=>{
  const {asset}=await readRigSource(await bytes());
  const built=buildYongeStreetLife(STREET_RESIDENT.sector,'high',{residentModel:asset.scene});
  assert.equal(built.mesh.name,'yonge:broadway-resident');
  assert.equal(built.mesh.children.length,2,'one character and one merged prop mesh');
  assert.equal(asset.scene.parent,built.mesh);
  assert.deepEqual([built.mesh.position.x,built.mesh.position.z],[STREET_RESIDENT.x,STREET_RESIDENT.z]);
  assert.equal(built.obstacles.length,1);assert.ok(built.obstacles[0].radius>=.7);
  const counts=new Map();for(const r of collectResources(built.mesh)){counts.set(r,0);r.addEventListener('dispose',()=>counts.set(r,counts.get(r)+1));}
  built.dispose();assert.ok([...counts.values()].every(n=>n===1),'GPU resources released once');
  const empty=buildStreetResident(null,'low');assert.equal(empty.mesh.children.length,1,'standalone builders never draw a fabricated substitute');empty.dispose();
  const spawn=residentTestSpawn();assert.ok(Math.hypot(spawn.position[0]-STREET_RESIDENT.x,spawn.position[1]-STREET_RESIDENT.z)>2);assert.ok(Number.isFinite(spawn.yaw));
});
