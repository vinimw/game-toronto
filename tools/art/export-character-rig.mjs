import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createFullCharacterRig} from '../../src/approved-character/full-rig.js';

const input=new URL('../../public/assets/characters/character_deformacao.glb',import.meta.url);
const defaultOutput=new URL('../../artifacts/character-v3/full-rig/toronto-character-rig.glb',import.meta.url);
const pad=(bytes,value=0)=>Buffer.concat([bytes,Buffer.alloc((4-bytes.length%4)%4,value)]);

function pack(document,binary){
  const json=pad(Buffer.from(JSON.stringify(document)),0x20),data=pad(binary);
  const header=Buffer.alloc(20),binaryHeader=Buffer.alloc(8);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+data.length,8);
  header.writeUInt32LE(json.length,12);header.write('JSON',16);
  binaryHeader.writeUInt32LE(data.length);binaryHeader.write('BIN\0',4);
  return Buffer.concat([header,json,binaryHeader,data]);
}

export async function readRigSource(bytes){
  const end=20+bytes.readUInt32LE(12);
  const document=JSON.parse(bytes.toString('utf8',20,end)),binary=bytes.subarray(end+8);
  const stripped=structuredClone(document);
  delete stripped.images;
  delete stripped.textures;
  delete stripped.materials;
  for(const mesh of stripped.meshes)for(const primitive of mesh.primitives)delete primitive.material;
  const model=pack(stripped,binary);
  const asset=await new GLTFLoader().parseAsync(model.buffer.slice(model.byteOffset,model.byteOffset+model.length),'');
  return {document,binary,asset};
}

async function exportRig(target){
  const sourcePath=fileURLToPath(input);
  if(target===sourcePath)throw new Error('Use a different path to preserve the approved GLB');
  const {document,binary,asset}=await readRigSource(await readFile(input));
  const scene=asset.scene,mesh=scene.getObjectByProperty('isSkinnedMesh',true);
  const skin=document.skins[0],originalCount=skin.joints.length;
  if(document.skins.length!==1||document.meshes.length!==1||document.meshes[0].primitives.length!==1)
    throw new Error('Expected the approved character model with one skinned primitive');
  const boneNames=new Map(mesh.skeleton.bones.map(bone=>[bone.name,bone]));
  for(const key of ['Head','Hand.L','Hand.R'])boneNames.set(key,boneNames.get(key.replace('.','')));
  createFullCharacterRig(mesh,mesh.geometry,boneNames);
  const {bones,boneInverses}=mesh.skeleton;
  const ids=new Map(bones.slice(0,originalCount).map((bone,i)=>[bone,skin.joints[i]]));
  for(const bone of bones.slice(originalCount)){
    const index=document.nodes.length,parent=document.nodes[ids.get(bone.parent)];
    document.nodes.push({name:bone.name,translation:bone.position.toArray()});
    (parent.children??=[]).push(index);
    ids.set(bone,index);
    skin.joints.push(index);
  }
  const chunks=[binary];
  let length=binary.length;
  function append(values,type,componentType,count,target){
    const bytes=pad(Buffer.from(values.buffer,values.byteOffset,values.byteLength));
    const bufferView=document.bufferViews.length;
    document.bufferViews.push({buffer:0,byteOffset:length,byteLength:values.byteLength,...(target?{target}:{})});
    length+=bytes.length;chunks.push(bytes);
    const accessor=document.accessors.length;
    document.accessors.push({bufferView,componentType,count,type});
    return accessor;
  }
  const {skinIndex,skinWeight}=mesh.geometry.attributes,primitive=document.meshes[0].primitives[0];
  primitive.attributes.JOINTS_0=append(Uint16Array.from(skinIndex.array),'VEC4',5123,skinIndex.count,34962);
  primitive.attributes.WEIGHTS_0=append(Float32Array.from(skinWeight.array),'VEC4',5126,skinWeight.count,34962);
  skin.inverseBindMatrices=append(Float32Array.from(boneInverses.flatMap(matrix=>matrix.elements)),'MAT4',5126,bones.length);
  document.buffers[0].byteLength=length;
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,pack(document,Buffer.concat(chunks)));
  console.log(`Exported ${bones.length} bones and ${document.animations.length} original clips to ${target}`);
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  await exportRig(process.argv[2]?resolve(process.argv[2]):fileURLToPath(defaultOutput));
}
