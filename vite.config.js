import {defineConfig} from 'vite';
import {buildAssetManifest} from './tools/asset-manifest.mjs';
import {buildAccessVerifier} from './src/access-code.js';
import {memoryArt} from './tools/memory-art.mjs';

// Local development stays at /. Pages can supply its actual base_path;
// standalone builds can use PAGES_REPOSITORY_NAME for a project site.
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
      // Spec 0135: the code itself never reaches the files. The development server has no gate.
      __ACCESS_VERIFIER__:JSON.stringify(command==='build'?await buildAccessVerifier(process.env):'')},
  };
});
