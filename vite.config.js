import {defineConfig} from 'vite';
import {buildAssetManifest} from './tools/asset-manifest.mjs';
import {buildAccess} from './src/access-code.js';
import {memoryArt,memoryKey,memoryTexts} from './tools/memory-art.mjs';

// Local development stays at /. Pages can supply its actual base_path;
// standalone builds can use PAGES_REPOSITORY_NAME for a project site.
async function access(){
  await memoryTexts(); // a key that does not open the memories stops the build
  return buildAccess({...process.env,MEMORY_KEY:await memoryKey()});
}

export default defineConfig(async({command,isPreview})=>{
  const repository=process.env.PAGES_REPOSITORY_NAME;
  const base=process.env.PAGES_BASE_PATH??(repository?'/'+repository+'/':'/');
  if(!/^\/(?:[^?#\\]*\/)?$/.test(base)||base.includes('..'))
    throw new Error('PAGES_BASE_PATH must be / or an absolute directory path ending in /.');
  return {
    plugins:[memoryArt()],
    base:command==='serve'&&!isPreview?'/':base,
    // Expected sizes and content versions for real loading progress and cache keys.
    define:{__ASSET_MANIFEST__:JSON.stringify(await buildAssetManifest()),
      // Specs 0135 and 0143: neither the code nor the key of the memories reaches the files. The development server has no gate.
      __ACCESS__:JSON.stringify(command==='build'?await access():null)},
  };
});
