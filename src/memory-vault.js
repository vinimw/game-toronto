// Spec 0145: the words and pictures of the owner's memories are only published sealed, and the access code gives the key that opens them.
// The development server reads the owner's own copy instead (tools/memory-art.mjs).
import {assets} from './asset-fetch.js';
import {assetUrl} from './asset-url.js';
import {openMemoryTexts} from './memories.js';
import {LOCKED_FILES,TEXTS_FILE,sealedPath} from './memory-art.js';
import {fromBase64,unseal} from './memory-cipher.js';

let key=null;
const DEV=Boolean(import.meta.env?.DEV);
const open=async file=>unseal(key,file,await assets.load(sealedPath(file)));

// Without a key (a local build) every memory keeps its locked words.
export async function openMemories(memoryKey){
  if(DEV){
    const response=await fetch(assetUrl(TEXTS_FILE)).catch(()=>null);
    const words=response?.ok?await response.json().catch(()=>({})):{};
    openMemoryTexts(words,{markMissing:true});
    if(!response?.ok)console.warn('The memories are locked: run "npm run memories -- unlock" (docs/LEMBRANCAS-CRIPTOGRAFADAS.md).');
    return;
  }
  if(!memoryKey)return;
  key=fromBase64(memoryKey);
  openMemoryTexts(JSON.parse(new TextDecoder().decode(await open(TEXTS_FILE))));
}

// An address for an <img>. Opened pictures are kept for the visit: all of them together are under 2 MB.
const pictures=new Map();
export function memoryPicture(path){
  const file=path.replace(/^\/+/,'');
  if(DEV||!LOCKED_FILES.includes(file))return Promise.resolve(assetUrl(file));
  if(!key)return Promise.reject(new Error('This memory is locked.'));
  if(!pictures.has(file)){
    const picture=open(file).then(data=>URL.createObjectURL(new Blob([data],{type:'image/webp'})));
    picture.catch(()=>pictures.delete(file)); // tried again next time
    pictures.set(file,picture);
  }
  return pictures.get(file);
}
