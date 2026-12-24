// Spec 0128: on the development server, the pictures of home memories 3 to 6 come from the owner's folder, assets/memory-uploads/.
// Git ignores that folder and only the main checkout has it, so a worktree reads the main checkout's. MEMORY_ART_DIR points elsewhere.
import {execFileSync} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {HOSTED_FILES,MEMORY_ART_BASE} from '../src/memory-art.js';

export function memoryArtDir(root=process.cwd()){
  if(process.env.MEMORY_ART_DIR)return process.env.MEMORY_ART_DIR;
  let checkout=root;
  try{checkout=dirname(execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim());}
  catch{/* not a git checkout: the folder of the project itself */}
  return join(checkout,'assets/memory-uploads');
}

// Why the site cannot be published, or null. Without the address, four memories would open with no picture.
export function memoryArtProblem(base=MEMORY_ART_BASE){
  if(!base)return 'MEMORY_ART_BASE is empty in src/memory-art.js. Set it to the https:// folder where the pictures of home memories 3 to 6 are hosted.';
  return /^https:\/\/[^\s?#]+$/.test(base)?null:'MEMORY_ART_BASE in src/memory-art.js must be an https:// folder address.';
}

export const memoryArt=()=>({
  name:'memory-art',
  config(_,{command}){const problem=command==='build'&&memoryArtProblem();if(problem)throw new Error(problem);},
  configureServer(server){
    const directory=memoryArtDir(server.config.root);
    server.middlewares.use(async(request,response,next)=>{
      const file=request.url.split('?')[0].slice(1);
      if(!HOSTED_FILES.includes(file))return next();
      const path=join(directory,file.slice('assets/'.length)),found=await stat(path).catch(()=>null);
      if(!found?.isFile()){response.statusCode=404;return response.end('Missing '+path);}
      response.setHeader('Content-Type','image/webp');response.setHeader('Content-Length',found.size);response.setHeader('Cache-Control','no-cache');
      createReadStream(path).pipe(response);
    });
  },
});
