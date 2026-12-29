// Specs 0128 and 0145: the owner's own copy of the memories, assets/memory-uploads/: memories/ (pictures), memory-texts.json (words) and
// memory.key. Git ignores that folder and only the main checkout has it, so a worktree reads the main checkout's. MEMORY_ART_DIR points
// elsewhere. The development server shows the memories from it; tools/memories.mjs seals it into public/ and opens it again.
import {execFileSync} from 'node:child_process';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {dirname,join} from 'node:path';
import {LOCKED_FILES,TEXTS_FILE,sealedPath} from '../src/memory-art.js';
import {fromBase64,unseal} from '../src/memory-cipher.js';
import {memories} from '../src/memories.js';

export function memoryArtDir(root=process.cwd()){
  if(process.env.MEMORY_ART_DIR)return process.env.MEMORY_ART_DIR;
  let checkout=root;
  try{checkout=dirname(execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim());}
  catch{/* not a git checkout: the folder of the project itself */}
  return join(checkout,'assets/memory-uploads');
}

export const MEMORY_FILES=[TEXTS_FILE,...LOCKED_FILES];
// Where the owner's copy of one of those files is.
export const originalPath=(file,directory=memoryArtDir())=>join(directory,file===TEXTS_FILE?'memory-texts.json':file.slice('assets/'.length));

// The key in base64, from the environment (GitHub Actions) or the owner's folder; '' where there is none.
export async function memoryKey(directory=memoryArtDir()){
  return (process.env.MEMORY_KEY||await readFile(join(directory,'memory.key'),'utf8').catch(()=>'')).trim();
}
export const openSealed=async(file,key,root=process.cwd())=>unseal(fromBase64(key),file,await readFile(join(root,'public',sealedPath(file))));

// The words from the sealed file, or null where there is no key. Throws when the key is not the one that sealed it.
export async function memoryTexts(root=process.cwd()){
  const key=await memoryKey(memoryArtDir(root));
  if(!key)return null;
  let words;
  try{words=await openSealed(TEXTS_FILE,key,root);}
  catch(error){throw new Error('MEMORY_KEY does not open the memories in public/assets/memories/locked/.',{cause:error});}
  return JSON.parse(new TextDecoder().decode(words));
}

// Spec 0243: retain local customizations while filling entries added in newer approved releases.
export const mergeMemoryCatalogs=(local={},approved={})=>({...approved,...local});
export async function developmentMemoryTexts(root,{directory=memoryArtDir(root),fallback=()=>memoryTexts(root)}={}){
  const local=await readFile(originalPath(TEXTS_FILE,directory),'utf8').then(JSON.parse).catch(()=>null);
  if(local&&memories.filter(m=>m.texts).every(m=>Object.hasOwn(local,m.id)))return local;
  const approved=await fallback().catch(()=>null);
  return local||approved?mergeMemoryCatalogs(local??{},approved??{}):null;
}
export const memoryArt=()=>({
  name:'memory-art',
  configureServer(server){
    const directory=memoryArtDir(server.config.root);
    server.middlewares.use(async(request,response,next)=>{
      const file=request.url.split('?')[0].slice(1);
      if(!MEMORY_FILES.includes(file))return next();
      if(file===TEXTS_FILE){
        const words=await developmentMemoryTexts(server.config.root,{directory});
        if(!words){response.statusCode=503;return response.end('Memory content is unavailable.');}
        const data=Buffer.from(JSON.stringify(words));response.setHeader('Content-Type','application/json');
        response.setHeader('Cache-Control','no-cache');response.setHeader('Content-Length',data.length);return response.end(data);
      }
      const path=originalPath(file,directory),found=await stat(path).catch(()=>null);
      response.setHeader('Content-Type','image/webp');response.setHeader('Cache-Control','no-cache');
      if(found?.isFile()){response.setHeader('Content-Length',found.size);return createReadStream(path).pipe(response);}
      // Normal authenticated opening with the owner's existing local key; published files remain sealed.
      const key=await memoryKey(directory),data=key?await openSealed(file,key,server.config.root).catch(()=>null):null;
      if(data){response.setHeader('Content-Length',data.length);return response.end(Buffer.from(data));}
      response.statusCode=404;response.end('Memory image is unavailable.');
    });
  },
});
