// Rebuilds the Fab "Devongreen stylized plant" GLB for the browser: metres baked into the
// geometry, only the attributes the game uses, small JPEG textures. The original lives in
// the git-ignored /assets folder; nothing from it is committed except this optimised result.
// Usage: node tools/optimize-devongreen.mjs <original.glb> [out.glb]
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const [source,target='public/assets/north-entrance/devongreen.glb']=process.argv.slice(2);
if(!source)throw new Error('usage: node tools/optimize-devongreen.mjs <original.glb> [out.glb]');
const file=readFileSync(source),jsonLength=file.readUInt32LE(12);
const gltf=JSON.parse(file.subarray(20,20+jsonLength)),bin=file.subarray(28+jsonLength);
const view=index=>{const v=gltf.bufferViews[index];return bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
const attribute=(index,components,Type)=>{
  const accessor=gltf.accessors[index],bytes=view(accessor.bufferView);
  const copy=bytes.buffer.slice(bytes.byteOffset+(accessor.byteOffset??0),bytes.byteOffset+(accessor.byteOffset??0)+accessor.count*components*Type.BYTES_PER_ELEMENT);
  return new Type(copy);
};
const primitive=gltf.meshes[0].primitives[0],{attributes}=primitive;
// The two parent nodes only rescale the Unreal centimetres to metres (and keep Y up).
const positions=attribute(attributes.POSITION,3,Float32Array).map(value=>value*.01);
const normals=attribute(attributes.NORMAL,3,Float32Array);
const uvs=attribute(attributes.TEXCOORD_0,2,Float32Array);
const indices=Uint16Array.from(attribute(primitive.indices,1,gltf.accessors[primitive.indices].componentType===5125?Uint32Array:Uint16Array));

const scratch=mkdtempSync(join(tmpdir(),'devongreen-'));
const jpeg=(image,size,quality)=>{
  const input=join(scratch,'in'+image+'.png'),output=join(scratch,'out'+image+'.jpg');
  writeFileSync(input,view(gltf.images[image].bufferView));
  execFileSync('sips',['-Z',String(size),'-s','format','jpeg','-s','formatOptions',String(quality),input,'--out',output],{stdio:'ignore'});
  return readFileSync(output);
};
const colour=jpeg(0,1024,82),normal=jpeg(2,512,82);
rmSync(scratch,{recursive:true});

const chunks=[],views=[];
const push=(data,target)=>{
  const padding=(4-chunks.reduce((n,c)=>n+c.length,0)%4)%4;
  if(padding)chunks.push(Buffer.alloc(padding));
  const offset=chunks.reduce((n,c)=>n+c.length,0),buffer=Buffer.from(data.buffer??data,data.byteOffset??0,data.byteLength);
  chunks.push(buffer);views.push({buffer:0,byteOffset:offset,byteLength:buffer.length,...(target?{target}:{})});
  return views.length-1;
};
const bounds=array=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<array.length;i+=3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],array[i+k]);max[k]=Math.max(max[k],array[i+k]);}
  return {min,max};
};
const accessors=[
  {bufferView:push(positions,34962),componentType:5126,count:positions.length/3,type:'VEC3',...bounds(positions)},
  {bufferView:push(normals,34962),componentType:5126,count:normals.length/3,type:'VEC3'},
  {bufferView:push(uvs,34962),componentType:5126,count:uvs.length/2,type:'VEC2'},
  {bufferView:push(indices,34963),componentType:5123,count:indices.length,type:'SCALAR'},
];
const images=[colour,normal].map(data=>({bufferView:push(data),mimeType:'image/jpeg'}));
const out={
  asset:{version:'2.0',generator:'tools/optimize-devongreen.mjs',copyright:'Devongreen stylized plant by Enkarra3D (Fab)'},
  scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'devongreen'}],
  meshes:[{name:'devongreen',primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],
  materials:[{name:'Devongreen',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.82},normalTexture:{index:1,scale:.7}}],
  textures:[{sampler:0,source:0},{sampler:0,source:1}],samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],images,
  accessors,bufferViews:views,buffers:[{byteLength:0}],
};
const body=Buffer.concat(chunks),padded=Buffer.concat([body,Buffer.alloc((4-body.length%4)%4)]);
out.buffers[0].byteLength=padded.length;
let json=Buffer.from(JSON.stringify(out));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);
const header=Buffer.alloc(12);header.write('glTF',0);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+padded.length,8);
const jsonHead=Buffer.alloc(8);jsonHead.writeUInt32LE(json.length,0);jsonHead.write('JSON',4);
const binHead=Buffer.alloc(8);binHead.writeUInt32LE(padded.length,0);binHead.write('BIN\0',4);
writeFileSync(target,Buffer.concat([header,jsonHead,json,binHead,padded]));
console.log(target,(12+8+json.length+8+padded.length)/1024|0,'KB',indices.length/3,'triangles',JSON.stringify(accessors[0].min),JSON.stringify(accessors[0].max));
