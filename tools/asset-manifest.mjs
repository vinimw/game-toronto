import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';

// Size and content version of every file under public/. The Vite build embeds
// the result in the JavaScript bundle, so no extra file reaches dist/ and the
// manifest cannot drift from the files it describes.
export async function buildAssetManifest(directory='public'){
  const manifest={};
  async function walk(relative){
    const entries=await readdir(directory+'/'+relative,{withFileTypes:true});
    for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
      const path=relative?relative+'/'+entry.name:entry.name;
      if(entry.isDirectory())await walk(path);
      else if(entry.isFile()){
        const bytes=await readFile(directory+'/'+path);
        manifest[path]={bytes:bytes.length,v:createHash('sha1').update(bytes).digest('hex').slice(0,10)};
      }
    }
  }
  await walk('');
  return manifest;
}
