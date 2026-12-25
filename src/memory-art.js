// Specs 0128 and 0145: the pictures of the owner's memories (six at home, one at Second Cup). The repository and the site only have them
// sealed, in public/assets/memories/locked/. The originals stay in the owner's assets/memory-uploads/ (memories/ and memories/album/).

// The layers that move over each picture, from back to front.
export const MOTION_LAYERS={balcony:['arm','glow','blink'],kitchen:['vine','pin','basil','heart','glow','flour','steam','rim'],
  coffee:['vine','ivy','hers','his','flowers','steam','heart','glow','blink'],
  delivery:['vine','plant','bag','fry','steam','spark','glow','blink','rim'],
  bathtub:['vine','towel','steam','thumb','scent','spark','glow','blink'],
  'second-cup':['tassel','hand','flowers','steam','glow','blink'],
  park:['leavesl','leavesr','tassel','glow','blink']};

export const LOCKED_FILES=['bed','balcony','kitchen','coffee','delivery','bathtub','second-cup','park'].flatMap(name=>[
  ...['illustration',...(['second-cup','park'].includes(name)?['scene']:[]),...(MOTION_LAYERS[name]??[])].map(layer=>`assets/memories/${name}-${layer}.webp`),`assets/memories/album/${['second-cup','park'].includes(name)?'':'home-'}${name}.webp`]);

// The words, in every language. In assets/memory-uploads/ it is memory-texts.json.
export const TEXTS_FILE='assets/memories/texts.json';
export const sealedPath=file=>file.replace('assets/memories/','assets/memories/locked/')+'.enc';
export const isLocked=path=>LOCKED_FILES.includes(path.replace(/^\/+/,''));
