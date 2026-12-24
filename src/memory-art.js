// Spec 0128: the pictures of the owner's memories (six at home, one at Second Cup) are not in the repository. The owner hosts them, in the same folders as his
// copy (assets/memory-uploads/: memories/ and memories/album/).
import {assetUrl} from './asset-url.js';

// Used by the published site: the https:// address of the folder that holds `memories/`. A build without it fails (tools/memory-art.mjs).
// The development server ignores it and reads the owner's copy.
export const MEMORY_ART_BASE='https://viniciusweber.com.br/toronto/';
// The host lets browsers keep a picture for ten years. Change this whenever a picture is replaced under the same name.
export const MEMORY_ART_VERSION='20261224';

// The layers that move over each picture, from back to front.
export const MOTION_LAYERS={balcony:['arm','glow','blink'],kitchen:['vine','pin','basil','heart','glow','flour','steam','rim'],
  coffee:['vine','ivy','hers','his','flowers','steam','heart','glow','blink'],
  delivery:['vine','plant','bag','fry','steam','spark','glow','blink','rim'],
  bathtub:['vine','towel','steam','thumb','scent','spark','glow','blink'],
  'second-cup':['tassel','hand','flowers','steam','glow','blink']};

export const HOSTED_FILES=['bed','balcony','kitchen','coffee','delivery','bathtub','second-cup'].flatMap(name=>[
  ...['illustration',...(name==='second-cup'?['scene']:[]),...(MOTION_LAYERS[name]??[])].map(layer=>`assets/memories/${name}-${layer}.webp`),`assets/memories/album/${name==='second-cup'?'':'home-'}${name}.webp`]);

// Like assetUrl, for any picture of a memory. They are only shown in <img> elements, so the host needs no CORS header.
export function memoryArtUrl(path,base=import.meta.env?.DEV?'':MEMORY_ART_BASE){
  const file=path.replace(/^\/+/,'');
  return base&&HOSTED_FILES.includes(file)?base.replace(/\/*$/,'/')+file.slice('assets/'.length)+'?v='+MEMORY_ART_VERSION:assetUrl(path);
}
