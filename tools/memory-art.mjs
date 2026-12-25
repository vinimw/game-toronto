// Specs 0128 and 0145: the owner's own copy of the memories, assets/memory-uploads/: memories/ (pictures), memory-texts.json (words) and
// memory.key. Git ignores that folder and only the main checkout has it, so a worktree reads the main checkout's. MEMORY_ART_DIR points
// elsewhere. The development server shows the memories from it; tools/memories.mjs seals it into public/ and opens it again.
import {execFileSync} from 'node:child_process';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {dirname,join} from 'node:path';
import {LOCKED_FILES,TEXTS_FILE,sealedPath} from '../src/memory-art.js';
import {fromBase64,unseal} from '../src/memory-cipher.js';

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

export const memoryArt=()=>({
  name:'memory-art',
  configureServer(server){
    const directory=memoryArtDir(server.config.root);
    server.middlewares.use(async(request,response,next)=>{
      const file=request.url.split('?')[0].slice(1);
      if(!MEMORY_FILES.includes(file))return next();
      const path=originalPath(file,directory),found=await stat(path).catch(()=>null);
      if(!found?.isFile()){response.statusCode=404;return response.end('Missing '+path);}
      response.setHeader('Content-Type',file===TEXTS_FILE?'application/json':'image/webp');
      response.setHeader('Content-Length',found.size);response.setHeader('Cache-Control','no-cache');
      createReadStream(path).pipe(response);
    });
  },
});
