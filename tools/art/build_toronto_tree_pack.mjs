// Builds public/assets/north-entrance/toronto-tree-pack.glb from "Handpainted Tree Pack"
// by rudolfs (https://sketchfab.com/3d-models/handpainted-tree-pack-d246b8b4439d44c6adc854ebc5ffc5ba),
// CC-BY-4.0 (docs/specs/0017, iteration 5; credit in docs/art/asset-licenses.md and in the game footer).
//   node tools/art/build_toronto_tree_pack.mjs /path/to/handpainted_tree_pack.glb
// Keeps only the green trees, turns them Z-up → Y-up, one root node per tree at the origin, and
// shrinks the four textures used (1024 → 512 PNG, macOS `sips`). The source (8.5 MB) is not
// committed; its SHA-256 goes to tools/data/toronto-tree-pack.source.json.
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const PACK_TREES=['oak_green_1','oak_green_2','birch_green_1','birch_green_2','birch_green_3','pine_1','pine_2','pine_3','spruce_2','spruce_3'];
const TEXTURE_SIZE=512;
const root=fileURLToPath(new URL('../../',import.meta.url));
const OUTPUT=join(root,'public/assets/north-entrance/toronto-tree-pack.glb');

function readGlb(buffer){
  const jsonLength=buffer.readUInt32LE(12);
  const json=JSON.parse(buffer.subarray(20,20+jsonLength).toString('utf8'));
  const binStart=20+jsonLength+8;
  return {json,bin:buffer.subarray(binStart,binStart+buffer.readUInt32LE(20+jsonLength))};
}
const pad4=n=>(n+3)&~3;

export function buildPack(source,shrink=png=>png){
  const {json:src,bin}=readGlb(source);
  const out={asset:{version:'2.0',generator:'game-love tools/art/build_toronto_tree_pack.mjs',
    extras:{...src.asset.extras,modified:'Green trees only, Y-up, textures 512 px (docs/specs/0017, iteration 5).'}},
    scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[],textures:[],images:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],buffers:[{byteLength:0}]};
  const chunks=[];let offset=0;
  const addView=(bytes,target)=>{
    const start=pad4(offset);if(start>offset)chunks.push(Buffer.alloc(start-offset));
    chunks.push(bytes);offset=start+bytes.length;
    out.bufferViews.push({buffer:0,byteOffset:start,byteLength:bytes.length,...(target?{target}:{})});
    return out.bufferViews.length-1;
  };
  const viewBytes=index=>{const v=src.bufferViews[index];return bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
  const accessorMap=new Map(),materialMap=new Map(),imageMap=new Map();
  const copyAccessor=index=>{
    if(accessorMap.has(index))return accessorMap.get(index);
    const a=src.accessors[index],v=src.bufferViews[a.bufferView];
    const size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]*({5126:4,5125:4,5123:2,5121:1}[a.componentType]);
    if(v.byteStride&&v.byteStride!==size)throw new Error('Interleaved accessor not supported.');
    const start=(v.byteOffset??0)+(a.byteOffset??0);
    const view=addView(Buffer.from(bin.subarray(start,start+a.count*size)),a.type==='SCALAR'?34963:34962);
    out.accessors.push({...a,bufferView:view,byteOffset:undefined});
    accessorMap.set(index,out.accessors.length-1);return out.accessors.length-1;
  };
  const copyMaterial=index=>{
    if(materialMap.has(index))return materialMap.get(index);
    const m=src.materials[index],texture=src.textures[m.pbrMetallicRoughness.baseColorTexture.index];
    if(!imageMap.has(texture.source)){
      const png=shrink(Buffer.from(viewBytes(src.images[texture.source].bufferView)));
      out.images.push({mimeType:'image/png',bufferView:addView(png)});
      out.textures.push({sampler:0,source:out.images.length-1});
      imageMap.set(texture.source,out.textures.length-1);
    }
    out.materials.push({name:m.name,alphaMode:'MASK',alphaCutoff:Math.max(.3,m.alphaCutoff??.5),doubleSided:true,
      pbrMetallicRoughness:{baseColorTexture:{index:imageMap.get(texture.source)},metallicFactor:0,roughnessFactor:.9}});
    materialMap.set(index,out.materials.length-1);return out.materials.length-1;
  };
  for(const name of PACK_TREES){
    const holder=src.nodes.find(n=>n.name===name);
    if(!holder)throw new Error('Tree missing in the pack: '+name);
    const meshNode=src.nodes[holder.children[0]],mesh=src.meshes[meshNode.mesh];
    out.meshes.push({name,primitives:mesh.primitives.map(p=>({
      attributes:Object.fromEntries(Object.entries(p.attributes).filter(([k])=>['POSITION','NORMAL','TEXCOORD_0'].includes(k)).map(([k,v])=>[k,copyAccessor(v)])),
      indices:copyAccessor(p.indices),material:copyMaterial(p.material)}))});
    // The pack is Z-up: −90° about X puts the trunk along +Y.
    out.nodes.push({name,mesh:out.meshes.length-1,rotation:[-Math.SQRT1_2,0,0,Math.SQRT1_2]});
    out.scenes[0].nodes.push(out.nodes.length-1);
  }
  const pad=pad4(offset)-offset;if(pad)chunks.push(Buffer.alloc(pad));
  const binary=Buffer.concat(chunks);out.buffers[0].byteLength=binary.length;
  const text=Buffer.from(JSON.stringify(out));const jsonChunk=Buffer.concat([text,Buffer.alloc(pad4(text.length)-text.length,0x20)]);
  const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);
  header.writeUInt32LE(12+8+jsonChunk.length+8+binary.length,8);
  const chunkHeader=(length,type)=>{const h=Buffer.alloc(8);h.writeUInt32LE(length,0);h.writeUInt32LE(type,4);return h;};
  return Buffer.concat([header,chunkHeader(jsonChunk.length,0x4e4f534a),jsonChunk,chunkHeader(binary.length,0x004e4942),binary]);
}

function sipsShrink(png){
  const dir=mkdtempSync(join(tmpdir(),'tree-pack-'));
  try{
    const file=join(dir,'t.png');writeFileSync(file,png);
    const r=spawnSync('sips',['-Z',String(TEXTURE_SIZE),file],{encoding:'utf8'});
    if(r.status!==0)throw new Error('sips failed: '+r.stderr);
    return readFileSync(file);
  }finally{rmSync(dir,{recursive:true,force:true});}
}

if(import.meta.url===`file://${process.argv[1]}`){
  const path=process.argv[2];
  if(!path)throw new Error('Usage: node tools/art/build_toronto_tree_pack.mjs /path/to/handpainted_tree_pack.glb');
  const source=readFileSync(path);
  const glb=buildPack(source,sipsShrink);
  writeFileSync(OUTPUT,glb);
  writeFileSync(join(root,'tools/data/toronto-tree-pack.source.json'),JSON.stringify({
    title:'Handpainted Tree Pack',author:'rudolfs (https://sketchfab.com/rudolfs)',license:'CC-BY-4.0',
    source:'https://sketchfab.com/3d-models/handpainted-tree-pack-d246b8b4439d44c6adc854ebc5ffc5ba',
    sourceSha256:createHash('sha256').update(source).digest('hex'),outputSha256:createHash('sha256').update(glb).digest('hex'),
    trees:PACK_TREES,textureSize:TEXTURE_SIZE,builtBy:'tools/art/build_toronto_tree_pack.mjs'},null,2)+'\n');
  console.log('wrote',OUTPUT,(glb.length/1024).toFixed(0)+' KB');
}
