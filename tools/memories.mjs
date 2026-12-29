// Spec 0145: `npm run memories -- lock` seals the owner's memories (assets/memory-uploads/) into public/assets/memories/locked/, the only
// form that goes to git and to the site. `npm run memories -- unlock` does the opposite, for a computer that only has the key.
// See docs/LEMBRANCAS-CRIPTOGRAFADAS.md.
import {mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {sealedPath,TEXTS_FILE} from '../src/memory-art.js';
import {fromBase64,seal} from '../src/memory-cipher.js';
import {MEMORY_FILES,memoryArtDir,memoryKey,openSealed,originalPath,mergeMemoryCatalogs} from './memory-art.mjs';

const directory=memoryArtDir(),key=await memoryKey(directory),command=process.argv[2];
const fail=message=>{console.error(message);process.exit(1);};
if(!['lock','unlock'].includes(command))fail('Usage: npm run memories -- lock | unlock');
if(!key)fail('There is no key: put it in '+join(directory,'memory.key')+' or in MEMORY_KEY.');
if(fromBase64(key).length!==32)fail('The key must be 32 bytes in base64.');

const write=async(path,data)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,data);};
let changed=0;
if(command==='lock'){
  // Everything is read before anything is written, so a missing file leaves the sealed copies alone.
  const originals=await Promise.all(MEMORY_FILES.map(async file=>[file,await readFile(originalPath(file,directory)).catch(()=>fail('Missing '+originalPath(file,directory)))]));
  for(const [file,data] of originals){
    if(file.endsWith('.json'))JSON.parse(data);
    // Sealing gives new bytes every time, so a file that did not change is left as it is.
    const before=await openSealed(file,key).catch(()=>null);
    if(before&&data.equals(before))continue;
    await write(join('public',sealedPath(file)),await seal(fromBase64(key),file,data));changed++;
  }
  const kept=new Set(MEMORY_FILES.map(file=>join('public',sealedPath(file)))),folder=dirname(join('public',sealedPath(MEMORY_FILES[0])));
  for(const entry of await readdir(folder,{recursive:true,withFileTypes:true}))
    if(entry.isFile()&&!kept.has(join(entry.parentPath,entry.name)))await rm(join(entry.parentPath,entry.name));
}else for(const file of MEMORY_FILES){
  const path=originalPath(file,directory),data=await openSealed(file,key).catch(()=>fail('This key does not open '+file+'.'));
  const mine=await readFile(path).catch(()=>null);
  if(mine?.equals(data))continue;
  if(mine&&file===TEXTS_FILE){
    const local=JSON.parse(mine),approved=JSON.parse(data),added=Object.keys(approved).filter(id=>!Object.hasOwn(local,id));
    if(added.length){await write(path,JSON.stringify(mergeMemoryCatalogs(local,approved),null,2)+'\n');changed++;}
  }else if(mine)console.warn('Kept your own '+path+': it is different from the sealed one.');
  else{await write(path,data);changed++;}
}
console.log(`${changed} of ${MEMORY_FILES.length} files ${command}ed.`);
