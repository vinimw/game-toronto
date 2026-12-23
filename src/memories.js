import {latLonToLocal,nearestOnPath} from './geo.js';
import {DEFAULT_LANGUAGE,MEMORY_TEXTS} from './memory-texts.js';

export const MEMORY_ID='memory-001';

// How special a memory is. It sets how its card looks and how it makes its entrance; a memory without `rarity` is normal.
export const RARITIES={normal:'Normal',rare:'Rare',legendary:'Legendary'};
export const rarityOf=memory=>Object.hasOwn(RARITIES,memory?.rarity)?memory.rarity:'normal';

// Spec 0125: how many blocks the album has. Blocks without a memory yet stay locked; above one page of 15 the album gains pages.
export const ALBUM_SLOTS=15;

// `number` is the memory's own block in the album: never reuse or renumber one, or a player's album changes under them.
// `cover` is the picture on that block, only downloaded once the memory is unlocked.
export const memories=[{
  id:MEMORY_ID,
  number:4,
  cover:{src:'/assets/memories/album/memory-001.webp'},
  regionId:'high-park',
  rarity:'normal',
  anchor:{lat:43.65142833,lon:-79.46384251,pathId:225583279},
  title:'A pause in the park',
  shortTitle:'Pause in the park',
  description:'A quiet afternoon near the Nature Centre.',
  narrative:'The wind stirred the leaves near the path. Our traveller stopped for a moment, letting the sound of footsteps give way to the quiet of the park. Moving on, they took with them the wish to come back and walk more slowly.',
  image:null, // Optional {src:'/memories/filename.jpg', alt:'Description'}
  radius:5,
  visual:'glow',
  demo:true,
  useDemoAnchor:true,
},
// Spec 0118 (V20): three spots at home. The bathtub and the balcony still have PROVISIONAL texts: the owner replaces them.
...[
  {spot:'bathtub',number:3,title:'A long, warm bath',shortTitle:'Long, warm bath',description:'The end of a cold day, behind the patterned curtain.',
    narrative:'The mirror fogged over and the city went quiet behind the door. For a while there was nothing to do but stay in the warm water.'},
  // Spec 0123: the first memory written by the owner, drawn as a postcard. Its words live in memory-texts.js.
  {spot:'bed',number:1,texts:MEMORY_TEXTS['home-bed'],style:'postcard',image:{src:'/assets/memories/bed-illustration.webp'},demo:false},
  // Spec 0128: the second memory written by the owner. Its picture moves a little: blinking, a swaying arm and candle light.
  {spot:'balcony',number:2,texts:MEMORY_TEXTS['home-balcony'],style:'postcard',image:{src:'/assets/memories/balcony-illustration.webp'},motion:'balcony',demo:false},
].map(({spot,...entry})=>localizeMemory({id:'home-'+spot,regionId:'parkwood-home',rarity:'normal',place:'6 Parkwood Ave',homeSpot:spot,
  image:null,cover:{src:`/assets/memories/album/home-${spot}.webp`},visual:'glow',demo:true,...entry}))];

// A memory with `texts` ({en:{title,paragraphs,...},'pt-BR':...}) can be read in each of those languages; English is the default and
// what any language still missing falls back to. A memory without `texts` stays as it is.
export function localizeMemory(memory,language=DEFAULT_LANGUAGE){
  if(!memory.texts)return memory;
  const lang=memory.texts[language]?language:DEFAULT_LANGUAGE,text=memory.texts[lang];
  return {...memory,...text,language:lang,shortTitle:text.title,narrative:text.paragraphs.join('\n\n'),
    image:memory.image&&{...memory.image,alt:text.imageAlt}};
}

export function resolveMemoryPoints(regionId,world,canWalk,definitions=memories){
  const points=[];
  for(const memory of definitions){
    if(memory.regionId!==regionId)continue;
    let position;
    if(world.mode==='osm'&&world.origin&&memory.anchor){
      const {lat,lon,pathId}=memory.anchor;
      const projected=latLonToLocal(lat,lon,world.origin);
      if(pathId){
        const match=nearestOnPath(projected,world.features,f=>f.kind==='path'&&f.osmId===pathId);
        if(match.dist>3)continue; // The geographic anchor no longer matches the expected path.
        position=match.point;
      }else position=projected;
    }else if(world.mode==='demo'&&memory.useDemoAnchor)position=world.memory;
    if(position&&canWalk(...position))points.push({memory,position});
  }
  return points;
}

export function nearbyMemory(points,[x,z]){
  let nearest=null,distance=Infinity;
  for(const point of points){
    const gap=Math.hypot(point.position[0]-x,point.position[1]-z);
    if(gap<=point.memory.radius&&gap<distance){nearest=point;distance=gap;}
  }
  return nearest;
}
