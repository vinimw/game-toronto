// Specs 0128 and 0145: the pictures of the owner's memories (six at home, then Second Cup, the park bench, Loblaws, Casa Loma, the Wychwood Library, Mujae, the Coca-Cola Coliseum, Kream, the Riverdale Park viewpoint, EC English, Hay Sushi, The Parker, No Frills and the Toronto Reference Library). The repository and the site only have them
// sealed, in public/assets/memories/locked/. The originals stay in the owner's assets/memory-uploads/ (memories/ and memories/album/).

// The layers that move over each picture, from back to front.
export const MOTION_LAYERS={balcony:['arm','glow','blink'],kitchen:['vine','pin','basil','heart','glow','flour','steam','rim'],
  coffee:['vine','ivy','hers','his','flowers','steam','heart','glow','blink'],
  delivery:['vine','plant','bag','fry','steam','spark','glow','blink','rim'],
  bathtub:['vine','towel','steam','thumb','scent','spark','glow','blink'],
  'second-cup':['tassel','hand','flowers','steam','glow','blink'],
  park:['leavesl','leavesr','tassel','glow','blink'],
  market:['lampl','lampm','lampr','tassel','frost','glow','blink'],
  castle:['leaves','cloud','flowers','hydrangea','tassel','glow','blink'],
  library:['fernl','fernr','tassel','writing','taphand','cupsteam','dust','screen','lamplight','glow','blink'],
  mujae:['snowa','snowb','tower','street','xmasa','xmasb','sign','shoplight','hands','tassel','puffa','puffb','snowc','glow','blink'],
  coliseum:['board','ribbon','lamps','rink','fan','sparka','sparkb','steam','flecksa','flecksb','tassel','glow','blink'],
  kream:['vine','sign','shoplight','steam','crumbsa','crumbsb','flecksa','flecksb','tassel','glow','blink'],
  riverdale:['clouds','lightsa','lightsb','grassl','grassr','tassel','glow','blink'],
  'ec-english':['sun','leafa','leafb','dust','tassel','glow','blink'],
  'hay-sushi':['lamps','bokeha','bokehb','sparka','sparkb','steam','tassel','glow','blink'],
  'the-parker':['lamps','lane','citya','cityb','steam','tassel','glow','blink'],
  'no-frills':['sign','shop','beacon','tail','treea','treeb','snowa','snowb','tassel','glow','blink'],
  'rogers-centre':['lights','tower','pennant','flasha','flashb','stitch','tassel','glow','blink'],
  'cherry-blossoms':['petalsa','petalsb','dapple','water','blossoma','blossomb','tassel','glow','blink'],
  'reference-library':['lamps','windowsa','windowsb','leafa','leafb','dust','tassel','glow','blink'],
  cne:['sun','leafa','leafb','lightsa','lightsb','tassel','glow','blink'],
  woodbine:['sparka','sparkb','sun','leaves','tassel','glow','blink'],
  beavertails:['sparka','sparkb','leaves','tassel','glow','blink'],
  'second-home':['home-photo','kitchen-photo','gym-photo','roomlight','tv','candle'],
  'street-grill':['lamps','candle','window','tassel'],
  kushi:['lamplight','bamboo','glow','koi','waves'],
  square:['lamplight','leaves','fireflies','glow'],
  island:['sparka','sparkb','leaves','tassel','glow','blink']};

// The memories whose card is one whole picture (a `scene`) and whose album cover is not named after the home.
const SCENES=['second-cup','park','market','castle','library','mujae','coliseum','kream','riverdale','ec-english','hay-sushi','the-parker','no-frills','rogers-centre','cherry-blossoms','reference-library','cne','woodbine','beavertails','island','square','kushi','street-grill','second-home'];
export const LOCKED_FILES=['bed','balcony','kitchen','coffee','delivery','bathtub',...SCENES].flatMap(name=>[
  ...['illustration',...(SCENES.includes(name)?['scene']:[]),...(MOTION_LAYERS[name]??[])].map(layer=>`assets/memories/${name}-${layer}.webp`),`assets/memories/album/${SCENES.includes(name)?'':'home-'}${name}.webp`]);

// The words, in every language. In assets/memory-uploads/ it is memory-texts.json.
export const TEXTS_FILE='assets/memories/texts.json';
export const sealedPath=file=>file.replace('assets/memories/','assets/memories/locked/')+'.enc';
export const isLocked=path=>LOCKED_FILES.includes(path.replace(/^\/+/,''));
