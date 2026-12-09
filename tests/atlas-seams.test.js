import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atlasCoverage,nearestCoveredTexel,fillAtlasGutter} from '../src/approved-character/atlas-seams.js';

test('coverage is conservative: every texel a triangle touches counts',()=>{
  // A sliver thinner than a texel, between texel centres, still marks its texels.
  const uv=new Float32Array([.1,.52, .9,.52, .9,.53]);
  const mask=atlasCoverage(uv,null,10,10);
  const row=5;
  for (let x=1;x<=8;x++) assert.equal(mask[row*10+x],1,'x='+x);
  assert.equal(mask.reduce((sum,value)=>sum+value,0),8);
  assert.equal(mask[4*10+5],0);
});

test('gutter texels copy the nearest covered texel and covered texels never change',()=>{
  const width=6,height=4,mask=new Uint8Array(width*height);
  mask[1*width+1]=1; mask[2*width+4]=1;
  const source=nearestCoveredTexel(mask,width,height);
  assert.equal(source[1*width+1],1*width+1);
  assert.equal(source[0*width+0],1*width+1);
  assert.equal(source[3*width+5],2*width+4);
  const pixels=new Uint8ClampedArray(width*height*4).map((_,i)=>i%251);
  const before=pixels.slice();
  assert.equal(fillAtlasGutter(pixels,source),width*height-2);
  for (const i of [1*width+1,2*width+4]) assert.deepEqual([...pixels.subarray(i*4,i*4+4)],[...before.subarray(i*4,i*4+4)]);
  assert.deepEqual([...pixels.subarray(0,4)],[...before.subarray((1*width+1)*4,(1*width+1)*4+4)]);
});

test('approved avatar atlas: islands cover part of the atlas and every gutter texel gets an island colour',()=>{
  const bytes=readFileSync(new URL('../public/assets/characters/character_deformacao.glb',import.meta.url));
  const length=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+length));
  const bin=bytes.subarray(28+length);
  const read=(index,Type)=>{
    const accessor=gltf.accessors[index],view=gltf.bufferViews[accessor.bufferView];
    const offset=bin.byteOffset+(view.byteOffset??0)+(accessor.byteOffset??0);
    const items=accessor.count*{SCALAR:1,VEC2:2}[accessor.type];
    return new Type(bin.buffer.slice(offset,offset+items*Type.BYTES_PER_ELEMENT));
  };
  const primitive=gltf.meshes[0].primitives[0];
  assert.equal(gltf.accessors[primitive.attributes.TEXCOORD_0].componentType,5126);
  const indexType={5125:Uint32Array,5123:Uint16Array}[gltf.accessors[primitive.indices].componentType];
  const mask=atlasCoverage(read(primitive.attributes.TEXCOORD_0,Float32Array),read(primitive.indices,indexType),2048,2048);
  const covered=mask.reduce((sum,value)=>sum+value,0)/mask.length;
  assert.ok(covered>.3&&covered<.7,'coverage '+covered);
  const source=nearestCoveredTexel(mask,2048,2048);
  assert.ok(source.every(value=>value>=0));
  assert.ok(source.every((value,i)=>!mask[i]||value===i));
});
