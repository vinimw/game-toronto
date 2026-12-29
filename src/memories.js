import {latLonToLocal,nearestOnPath} from './geo.js';
import {PARK_BENCH_MEMORY} from './park-bench.js';
import {LOBLAWS_MEMORY} from './loblaws-memory.js';
import {CASA_LOMA_MEMORY} from './casa-loma-memory.js';
import {WYCHWOOD_MEMORY} from './library-memory.js';
import {MUJAE_MEMORY} from './mujae-memory.js';
import {COLISEUM_MEMORY} from './coliseum-memory.js';
import {OFFER_AT,OFFER_RADIUS,SIT_OBJECT} from './riverdale-memory.js';
import {EC_ENGLISH_MEMORY} from './ec-english-memory.js';
import {HAY_SUSHI_MEMORY} from './hay-sushi-memory.js';
import {THE_PARKER_MEMORY} from './the-parker-memory.js';
import {NO_FRILLS_MEMORY} from './no-frills-memory.js';
import {ROGERS_CENTRE_MEMORY} from './rogers-centre-memory.js';
import {CHERRY_BLOSSOMS_MEMORY} from './cherry-blossoms-memory.js';
import {REFERENCE_LIBRARY_MEMORY} from './reference-library-memory.js';
import {CNE_MEMORY} from './cne-memory.js';
import {WOODBINE_MEMORY} from './woodbine-memory.js';
import {ISLAND_MEMORY} from './island-memory.js';
import {BEAVERTAILS_MEMORY} from './beavertails-spot.js';
import {SQUARE_MEMORY} from './square-memory.js';
import {SECOND_HOME_MEMORY} from './second-home-memory.js';
import {DEFAULT_LANGUAGE,LOCKED_TEXTS,UNAVAILABLE_TEXTS} from './memory-texts.js';

export const MEMORY_ID='memory-001';

// How special a memory is. It sets how its card looks and how it makes its entrance; a memory without `rarity` is normal.
export const RARITIES={normal:'Normal',rare:'Rare',legendary:'Legendary'};
export const rarityOf=memory=>Object.hasOwn(RARITIES,memory?.rarity)?memory.rarity:'normal';

// Spec 0166: the kind of a memory. It colours the border of its block in the album (memory-album.css, `data-kind`). A new kind: add it here and
// give `[data-kind=<id>]` a colour in memory-album.css. A memory without `kind` counts as Toronto.
// Spec 0169: `the-beginning` (blue) is the third kind, named by the owner for the Mujae memory; spec 0175: the Coliseum memory (also a winter one) shares it.
export const BEGINNING_KIND_NAME='The Beginning';
export const KINDS={home:'Home',toronto:'Toronto','the-beginning':BEGINNING_KIND_NAME};
export const DEFAULT_KIND='toronto';
export const kindOf=memory=>Object.hasOwn(KINDS,memory?.kind)?memory.kind:DEFAULT_KIND;

// Spec 0125: how many blocks the album has. Blocks without a memory yet stay locked; above one page of 15 the album gains pages.
export const ALBUM_SLOTS=31; // Spec 0237: the demo follows the owner’s numbered cards, including 30.

// `number` is the memory's own block in the album: never reuse or renumber one, or a player's album changes under them.
// `cover` is the picture on that block, only downloaded once the memory is unlocked.
export const memories=[{
  id:MEMORY_ID,
  number:31, // the demo follows the owner's numbered cards through 30 (spec 0237)
  cover:{src:'/assets/memories/album/memory-001.webp'},
  regionId:'high-park',
  kind:'toronto',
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
// Spec 0118 (V20): the memories at home, all six written by the owner.
...[
  // Spec 0123: the first memory written by the owner, drawn as a postcard. The words of all of them arrive with openMemoryTexts().
  {spot:'bed',number:1,texts:LOCKED_TEXTS,style:'postcard',image:{src:'/assets/memories/bed-illustration.webp'},demo:false},
  // Spec 0128: the second memory written by the owner. Its picture moves a little: blinking, a swaying arm and candle light.
  {spot:'balcony',number:2,texts:LOCKED_TEXTS,style:'postcard',image:{src:'/assets/memories/balcony-illustration.webp'},motion:'balcony',demo:false},
  // Spec 0128: the third one has no spot of its own. It opens when a dish cooked at the stove is ready (progression.js handles `trigger`).
  {spot:'kitchen',homeSpot:null,number:3,texts:LOCKED_TEXTS,style:'postcard',image:{src:'/assets/memories/kitchen-illustration.webp'},motion:'kitchen',long:true,demo:false,
    trigger:{type:'interaction',objectId:'home:stove'}},
  // The fourth one opens the same way, when her coffee is ready.
  {spot:'coffee',homeSpot:null,number:4,texts:LOCKED_TEXTS,style:'postcard',image:{src:'/assets/memories/coffee-illustration.webp'},motion:'coffee',long:true,demo:false,
    trigger:{type:'interaction',objectId:'home:coffee-machine'}},
  // The fifth one opens when she takes a delivery at the front door.
  {spot:'delivery',homeSpot:null,number:5,texts:LOCKED_TEXTS,style:'postcard',image:{src:'/assets/memories/delivery-illustration.webp'},motion:'delivery',long:true,demo:false,
    trigger:{type:'interaction',objectId:'home:front-door-order'}},
  // The sixth and last one waits by the bathtub.
  {spot:'bathtub',number:6,texts:LOCKED_TEXTS,style:'postcard',image:{src:'/assets/memories/bathtub-illustration.webp'},motion:'bathtub',long:'extra',demo:false},
].map(({spot,...entry})=>localizeMemory({id:'home-'+spot,regionId:'parkwood-home',kind:'home',rarity:'normal',place:'6 Parkwood Ave',homeSpot:spot,
  image:null,cover:{src:`/assets/memories/album/home-${spot}.webp`},visual:'glow',demo:true,...entry})),
// Spec 0142: the seventh one opens after an iced coffee at Second Cup. `scene`: its card is a whole picture, a table with the words on a sheet of paper.
localizeMemory({id:'second-cup',number:7,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Second Cup, 415 Spadina Rd',texts:LOCKED_TEXTS,style:'postcard',
  scene:'cafe',image:{src:'/assets/memories/second-cup-illustration.webp'},cover:{src:'/assets/memories/album/second-cup.webp'},motion:'second-cup',visual:'glow',demo:false,
  trigger:{type:'purchase',locationId:'second-cup',productId:'iced-coffee'}}),
// Spec 0146: the eighth one waits on the lawn of Sir Winston Churchill Park, in front of a bench that faces Spadina Rd. `at` is a spot in the city's local metres.
localizeMemory({id:'park-bench',number:8,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Sir Winston Churchill Park',texts:LOCKED_TEXTS,style:'postcard',
  scene:'park',image:{src:'/assets/memories/park-illustration.webp'},cover:{src:'/assets/memories/album/park.webp'},motion:'park',at:PARK_BENCH_MEMORY,radius:3.5,visual:'glow',demo:false}),
// Spec 0151: the ninth one waits on the St Clair Ave W sidewalk between Loblaws and the north entrance of St Clair West Station.
localizeMemory({id:'loblaws-market',number:9,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Loblaws, 396 St Clair Ave W',texts:LOCKED_TEXTS,style:'postcard',
  scene:'market',image:{src:'/assets/memories/market-illustration.webp'},cover:{src:'/assets/memories/album/market.webp'},motion:'market',at:LOBLAWS_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0154: the tenth one waits on the forecourt of Casa Loma, in front of the main entrance.
localizeMemory({id:'casa-loma',number:10,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Casa Loma, 1 Austin Terrace',texts:LOCKED_TEXTS,style:'postcard',
  scene:'castle',image:{src:'/assets/memories/castle-illustration.webp'},cover:{src:'/assets/memories/album/castle.webp'},motion:'castle',at:CASA_LOMA_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0155: the eleventh one waits on the Bathurst Street pavement in front of the entrance of the Wychwood Library.
localizeMemory({id:'wychwood-library',number:11,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Wychwood Library, 1431 Bathurst Street',texts:LOCKED_TEXTS,style:'postcard',
  scene:'library',image:{src:'/assets/memories/library-illustration.webp'},cover:{src:'/assets/memories/album/library.webp'},motion:'library',at:WYCHWOOD_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0169: the twelfth one waits on the Spring Garden Avenue pavement in front of the door of Mujae Korean Bistro.
localizeMemory({id:'mujae',number:12,regionId:'toronto',kind:'the-beginning',rarity:'normal',place:'Mujae Korean Bistro, 41 Spring Garden Avenue',texts:LOCKED_TEXTS,style:'postcard',
  scene:'mujae',image:{src:'/assets/memories/mujae-illustration.webp'},cover:{src:'/assets/memories/album/mujae.webp'},motion:'mujae',at:MUJAE_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0236: the approved thirteenth card opens only after Matcha Beer at the existing Street Grill menu.
localizeMemory({id:'street-grill',number:13,regionId:'toronto',kind:'toronto',rarity:'legendary',place:'Street Grill Bar, 20 Baldwin Street',texts:LOCKED_TEXTS,style:'postcard',
  scene:'street-grill',image:{src:'/assets/memories/street-grill-illustration.webp'},cover:{src:'/assets/memories/album/street-grill.webp'},motion:'street-grill',visual:'glow',demo:false,
  trigger:{type:'purchase',locationId:'street-grill-bar',productId:'matcha-beer'}}),
// Spec 0175: the fourteenth one waits by the main doors of the Coca-Cola Coliseum.
localizeMemory({id:'coliseum',number:14,regionId:'toronto',kind:'the-beginning',rarity:'normal',place:'Coca-Cola Coliseum, 45 Manitoba Drive',texts:LOCKED_TEXTS,style:'postcard',
  scene:'coliseum',image:{src:'/assets/memories/coliseum-illustration.webp'},cover:{src:'/assets/memories/album/coliseum.webp'},motion:'coliseum',at:COLISEUM_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0183: the fifteenth one opens after buying the Ddujjonku at the Kream counter (526 Yonge Street), like the coffee at Second Cup. It has no spot on the street. Its album kind is this one field (`toronto`, purple, or `the-beginning`, blue).
localizeMemory({id:'kream',number:15,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Kream, 526 Yonge Street',texts:LOCKED_TEXTS,style:'postcard',
  scene:'kream',image:{src:'/assets/memories/kream-illustration.webp'},cover:{src:'/assets/memories/album/kream.webp'},motion:'kream',visual:'glow',demo:false,
  trigger:{type:'purchase',locationId:'kream',productId:'ddujjonku'}}),
// Spec 0186: the sixteenth one opens when she sits down at the viewpoint of Riverdale Park East (a tip offers it as she arrives), it glows where she interacts (`at`, with the highlight even though an interaction opens it) but pressing E there does nothing (`sitOnly`): the tip's button walks her to the seat.
localizeMemory({id:'riverdale',number:16,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Riverdale Park East',texts:LOCKED_TEXTS,style:'postcard',
  scene:'riverdale',image:{src:'/assets/memories/riverdale-illustration.webp'},cover:{src:'/assets/memories/album/riverdale.webp'},motion:'riverdale',at:OFFER_AT,radius:OFFER_RADIUS,aura:true,sitOnly:true,visual:'glow',demo:false,
  trigger:{type:'interaction',objectId:SIT_OBJECT}}),
// Spec 0189: the seventeenth, eighteenth and nineteenth wait on the pavement in front of EC English (Eglinton Ave W), in front of Hay Sushi (a little further on) and in front of
// the lobby of The Parker (Redpath Ave). The album colour (`kind`, spec 0166) is `toronto` (purple) for all three: change it here if the owner picks another.
localizeMemory({id:'ec-english',number:17,regionId:'toronto',kind:'toronto',rarity:'normal',place:'EC English, 124 Eglinton Avenue West',texts:LOCKED_TEXTS,style:'postcard',
  scene:'ec-english',image:{src:'/assets/memories/ec-english-illustration.webp'},cover:{src:'/assets/memories/album/ec-english.webp'},motion:'ec-english',at:EC_ENGLISH_MEMORY,radius:4,visual:'glow',demo:false}),
localizeMemory({id:'hay-sushi',number:18,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Hay Sushi, 530 Eglinton Avenue West',texts:LOCKED_TEXTS,style:'postcard',
  scene:'hay-sushi',image:{src:'/assets/memories/hay-sushi-illustration.webp'},cover:{src:'/assets/memories/album/hay-sushi.webp'},motion:'hay-sushi',at:HAY_SUSHI_MEMORY,radius:4,visual:'glow',demo:false}),
localizeMemory({id:'the-parker',number:19,regionId:'toronto',kind:'toronto',rarity:'normal',place:'The Parker, 200 Redpath Avenue',texts:LOCKED_TEXTS,style:'postcard',
  scene:'the-parker',image:{src:'/assets/memories/the-parker-illustration.webp'},cover:{src:'/assets/memories/album/the-parker.webp'},motion:'the-parker',at:THE_PARKER_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0192: the twentieth waits on the pavement in front of the door of No Frills (Mount Pleasant Rd), with no interaction of its own. Album colour `toronto` (purple): the owner did not pick one, change `kind` here if he does.
localizeMemory({id:'no-frills',number:20,regionId:'toronto',kind:'toronto',rarity:'normal',place:'No Frills, 755 Mount Pleasant Road',texts:LOCKED_TEXTS,style:'postcard',
  scene:'no-frills',image:{src:'/assets/memories/no-frills-illustration.webp'},cover:{src:'/assets/memories/album/no-frills.webp'},motion:'no-frills',at:NO_FRILLS_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0193: the twenty-first waits on the pavement in front of Gate 14 of the Rogers Centre (spec 0193), with no interaction of its own. Album colour `toronto` (purple): the owner did not pick one, change `kind` here if he does.
localizeMemory({id:'rogers-centre',number:21,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Rogers Centre, 1 Blue Jays Way',texts:LOCKED_TEXTS,style:'postcard',
  scene:'rogers-centre',image:{src:'/assets/memories/rogers-centre-illustration.webp'},cover:{src:'/assets/memories/album/rogers-centre.webp'},motion:'rogers-centre',at:ROGERS_CENTRE_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0210: the twenty-fourth is a legendary one. It waits on the trail through the cherry trees of Cherry Hill in High Park, with no interaction of its own. Album colour `toronto` (purple):
// the owner did not pick one, change `kind` here if he does.
localizeMemory({id:'cherry-blossoms',number:24,regionId:'high-park',kind:'toronto',rarity:'legendary',place:'High Park, Cherry Hill',texts:LOCKED_TEXTS,style:'postcard',
  scene:'cherry-blossoms',image:{src:'/assets/memories/cherry-blossoms-illustration.webp'},cover:{src:'/assets/memories/album/cherry-blossoms.webp'},motion:'cherry-blossoms',at:CHERRY_BLOSSOMS_MEMORY,radius:4,visual:'glow',demo:false}),

// Spec 0208: the twenty-fifth, a rare one, waits on the pavement of Yonge St in front of the entrance of the Toronto Reference Library, with no interaction of its own. Album colour `toronto` (purple): the owner did not pick one.
localizeMemory({id:'reference-library',number:25,regionId:'toronto',kind:'toronto',rarity:'rare',place:'Toronto Reference Library, 789 Yonge Street',texts:LOCKED_TEXTS,style:'postcard',
  scene:'reference-library',image:{src:'/assets/memories/reference-library-illustration.webp'},cover:{src:'/assets/memories/album/reference-library.webp'},motion:'reference-library',at:REFERENCE_LIBRARY_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0212: the twenty-second waits in the middle of the CNE Midway lane, with no interaction of its own. Album colour `toronto` (purple): the owner did not pick one, change `kind` here (and `rarity`) if he does.
localizeMemory({id:'cne',number:22,regionId:'toronto',kind:'toronto',rarity:'normal',place:'CNE Midway, Exhibition Place',texts:LOCKED_TEXTS,style:'postcard',
  scene:'cne',image:{src:'/assets/memories/cne-illustration.webp'},cover:{src:'/assets/memories/album/cne.webp'},motion:'cne',at:CNE_MEMORY,radius:4,visual:'glow',demo:false}),


// Spec 0213: the twenty-third waits on the Woodbine Beach boardwalk (its own region, reached by subway), with no interaction of its own. Normal rarity and album colour `toronto`: the owner did not say.
localizeMemory({id:'woodbine',number:23,regionId:'woodbine-beach',kind:'toronto',rarity:'normal',place:'Woodbine Beach',texts:LOCKED_TEXTS,style:'postcard',
  scene:'woodbine',image:{src:'/assets/memories/woodbine-illustration.webp'},cover:{src:'/assets/memories/album/woodbine.webp'},motion:'woodbine',at:WOODBINE_MEMORY,radius:4,visual:'glow',demo:false}),

// Spec 0226: the twenty-sixth waits on the lawn of Centre Island, in front of the spinning gondola ride, with a set of orange rental bikes beside it and no interaction of its own. Normal rarity and album colour `toronto`: the owner did not say.
localizeMemory({id:'island',number:26,regionId:'toronto',kind:'toronto',rarity:'normal',place:'Centre Island, Toronto Island',texts:LOCKED_TEXTS,style:'postcard',
  scene:'island',image:{src:'/assets/memories/island-illustration.webp'},cover:{src:'/assets/memories/album/island.webp'},motion:'island',at:ISLAND_MEMORY,radius:4,visual:'glow',demo:false}),


// Spec 0223: the twenty-seventh waits at the picnic table beside the BeaverTails stand on Centre Island, with no interaction of its own (buying a BeaverTail does not open it). Normal rarity and album colour `toronto`: the owner did not say.
localizeMemory({id:'beavertails',number:27,regionId:'toronto',kind:'toronto',rarity:'normal',place:'BeaverTails, Centre Island',texts:LOCKED_TEXTS,style:'postcard',
  scene:'beavertails',image:{src:'/assets/memories/beavertails-illustration.webp'},cover:{src:'/assets/memories/album/beavertails.webp'},motion:'beavertails',at:BEAVERTAILS_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0234: the bench-side garden in the owner's screenshot. No new interaction: open at the exact spot.
localizeMemory({id:'square',number:28,regionId:'toronto',kind:'toronto',rarity:'legendary',timeWindow:{start:19.5,end:5},place:'Spadina Road',texts:LOCKED_TEXTS,style:'postcard',
  scene:'square',image:{src:'/assets/memories/square-illustration.webp'},cover:{src:'/assets/memories/album/square.webp'},motion:'square',at:SQUARE_MEMORY,radius:4,visual:'glow',demo:false}),
// Spec 0235: only a committed Sapporo purchase at the existing Kushi counter reveals memory 29.
localizeMemory({id:'kushi',number:29,regionId:'toronto',kind:'toronto',rarity:'rare',place:'Sake Bar Kushi, 257 Eglinton Avenue West',texts:LOCKED_TEXTS,style:'postcard',
  scene:'kushi',image:{src:'/assets/memories/kushi-illustration.webp'},cover:{src:'/assets/memories/album/kushi.webp'},motion:'kushi',visual:'glow',demo:false,
  trigger:{type:'purchase',locationId:'sake-bar-kushi',productId:'sapporo'}}),
// Spec 0237: E/touch at the existing lobby marker, even if the building was discovered before this card existed.
localizeMemory({id:'second-home',number:30,regionId:'toronto',kind:'toronto',rarity:'rare',place:'Line 5 Condos, 117 Broadway Avenue',texts:LOCKED_TEXTS,style:'postcard',
  scene:'second-home',image:{src:'/assets/memories/second-home-illustration.webp'},cover:{src:'/assets/memories/album/second-home.webp'},motion:'second-home',
  at:SECOND_HOME_MEMORY,radius:4,aura:false,visual:'landmark',demo:false})];

// A memory with `texts` ({en:{title,paragraphs,...},'pt-BR':...}) can be read in each of those languages; English is the default and
// what any language still missing falls back to. A memory without `texts` stays as it is.
export function localizeMemory(memory,language=DEFAULT_LANGUAGE){
  if(!memory.texts)return memory;
  const lang=memory.texts[language]?language:DEFAULT_LANGUAGE,text=memory.texts[lang];
  return {...memory,...text,language:lang,shortTitle:text.title,narrative:text.paragraphs.join('\n\n'),
    image:memory.image&&{...memory.image,alt:text.imageAlt}};
}

// Spec 0145: puts the owner's words ({[memory id]: texts}) in place of the locked ones. Called once, before the game starts (memory-vault.js).
export function openMemoryTexts(words,{markMissing=false}={}){
  for(const memory of memories){
    const texts=words[memory.id]??(markMissing&&memory.texts?UNAVAILABLE_TEXTS:null);
    if(texts)Object.assign(memory,localizeMemory({...memory,texts}));
  }
}

export function resolveMemoryPoints(regionId,world,canWalk,definitions=memories){
  const points=[];
  for(const memory of definitions){
    if(memory.regionId!==regionId)continue;
    let position;
    // A spot in local metres (`at`) is chosen by hand on the walkable ground; the city streams in by sector, so its sector may not be built yet and canWalk cannot tell.
    if(world.mode==='osm'&&memory.at){
      // Spec 0210: the park's small north snapshot does not reach Cherry Hill; the spot only exists where the map does.
      if(memory.regionId==='high-park'&&world.bbox&&!(memory.at[0]>=world.bbox[0]&&memory.at[0]<=world.bbox[2]&&memory.at[1]>=world.bbox[1]&&memory.at[1]<=world.bbox[3]))continue;
      points.push({memory,position:memory.at});continue;
    }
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
