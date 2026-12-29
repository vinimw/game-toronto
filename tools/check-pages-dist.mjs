import {readdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {sealedPath} from '../src/memory-art.js';
import {MEMORY_FILES,memoryTexts} from './memory-art.mjs';

// Every public file must be explicitly approved before deployment. Vite copies
// public/ verbatim, so reject unexpected files instead of silently publishing.
const approved=new Set([
  'data/toronto-map-detail.json','data/toronto-land-spans.json','data/toronto-spadina.json', // specs 0134 and 0138
  'data/toronto-signals.json', // Spec 0196
  'data/woodbine-beach.osm.json', // Spec 0131
  'data/high-park.osm.json','data/high-park-expanded.osm.json','data/high-park-terrain.json',
  'data/toronto-city.osm.json','data/toronto-park-edge.json','data/toronto-terrain.json','data/toronto-overview.json','data/toronto-skyline.json','data/toronto-landmarks.json','data/toronto-streetcar.json','data/toronto-waterfront.json','data/toronto-riverdale.json','assets/sunset/riverdale-sky.webp','assets/sky/city-clouds.webp','assets/north-entrance/high-park-station.glb',
  ...['asphalt_track','concrete_pavement','stone_wall','grass_medium_01']
    .flatMap(name=>['Diffuse','nor_gl','arm'].map(kind=>'assets/north-entrance/'+name+'-'+kind+'.jpg')),
  'assets/north-entrance/north-gate.glb','assets/north-entrance/devongreen.glb','assets/north-entrance/toronto-tree-pack.glb',
  'assets/north-entrance/sakura-19-low.glb','assets/north-entrance/sakura-61-low.glb',
  ...['maple-43','maple-79','oak-31','oak-67','sakura-19','sakura-61']
    .flatMap(name=>['high','balanced'].map(lod=>'assets/north-entrance/'+name+'-'+lod+'.glb')),
  // Spec 0076: the flower bed of the islands (assets/mini-garden of the user, cropped and decimated: 6.6k triangles) and its top-down texture.
  'assets/mini-garden/flower-bed.glb','assets/mini-garden/flower-bed-top.jpg',
  'assets/characters/character_deformacao.glb',
  'assets/characters/backpack1.glb', // Spec 0103: mobile derivative of the user-supplied backpack.
  // Spec 0065: background of the selection screen (images sent by the user).
  'assets/selection/background-landscape.webp','assets/selection/background-portrait.webp',
  // Spec 0167: the intro's drawings, cut from the pictures sent by the owner.
  ...['duo','man-bust','woman-portrait','photo-1','photo-2'].map(name=>'assets/intro/'+name+'.webp'),
  ...[['duo',4],['man',2],['portrait',2]].flatMap(([name,count])=>Array.from({length:count},(_,i)=>'assets/intro/lids/lid-'+name+'-'+i+'.webp')),
  // Spec 0182: the tutorial's tip cards (her and him, six poses each, full body), from the drawings made by the owner.
  ...['her','him'].flatMap(who=>['wave','explain','point','thumb','postcard','playful'].map(pose=>'assets/tutorial/tip-'+who+'-'+pose+'.webp')),
  'assets/tutorial/tip-delivery-guy.webp','assets/tutorial/tip-delivery-receiver.webp', // spec 0231: the courier and the receiver in the delivery cards
  'assets/tutorial/example-postcard.webp', // the example postcard of tip 3

  // Spec 0108: street and streetcar of the loading screen, cut from an image sent by the user.
  'assets/loading/street.webp','assets/loading/streetcar.webp',
  // Spec 0112: the subway trip, its platform (cut from an image sent by the user) and one picture per station.
  'assets/subway/platform.webp',
  ...['high-park','keele','dundas-west','lansdowne','dufferin','ossington','christie','bathurst','spadina','st-george','museum',
    'queens-park','st-patrick','osgoode','st-andrew','union','eglinton','st-clair-west','sheppard-yonge','north-york-centre','broadview'].map(id=>'assets/subway/stations/'+id+'-station.webp'),
  // Spec 0065: the second character of the selection screen (spec 0064).
  'assets/characters/man.glb',
  'assets/characters/street-resident.glb', // Spec 0117: seated NPC supplied by the owner, optimized.
  // Spec 0123: the memory postcard, cut from the picture approved by the owner, and its handwritten fonts (OFL).
  ...['bedroom','branch','divider','heart','label-frame','leaves-left','leaves-right','paper','paper-border','sparkles-bottom','sparkles-top','stamp']
    .map(name=>'assets/memories/'+name+'.webp'),
  ...['caveat-700.woff2','shantell-sans-400.woff2','gamja-flower-ko.woff2','source-serif-4-700.woff2','OFL.txt'].map(name=>'assets/memories/fonts/'+name),
  ...MEMORY_FILES.map(sealedPath), // Spec 0145: the owner's memories, sealed.
  // Spec 0125: the memory album, its header and one cover per memory.
  ...['header','memory-001'].map(name=>'assets/memories/album/'+name+'.webp'),
  'assets/audio/street-steps.wav','assets/audio/birds.mp3','assets/audio/street-music.mp3','assets/audio/street-music-pads.mp3','assets/audio/street-music-bells.mp3', // Spec 0121 and 0197: CC0 recordings and the game's own music.
  ...['normal','rare','legendary'].map(rarity=>'assets/audio/postcard-'+rarity+'.mp3'), // Spec 0123: CC0 paper and the game's own melodies.
  'assets/home/balcony-steps.wav', // Spec 0120: steps on the balcony, cut from a CC0 recording.
  // Spec 0092: optional rigged coyote demo; source assets stay outside public/.
  'assets/animals/coyote-rig.glb','assets/audio/coyote-calls.mp3', // Spec 0234: generated coyote yips/howls.
  // Spec 0043: the CN Tower district's landmarks (tools/landmarks/build-landmarks.mjs).
  ...['cn-tower','rogers-centre','the-parker','redpath-roehampton','line-5-condos','northern-district-library','parkwood-6','casa-loma','spadina-house','loblaws-st-clair'].map(id=>'assets/landmarks/'+id+'-far.glb'),
  ...['cn-tower','rogers-centre','ripleys-aquarium','roundhouse','skywalk','rod-robbie-bridge','the-parker','redpath-parkette','redpath-roehampton','line-5-condos','ec-toronto','northern-district-library','sake-bar-kushi','north-toronto-community-centre','parkwood-6','street-grill-bar','casa-loma','japanese-yakitori-izakaya','churchill-park','spadina-house','montclair-parkette','second-cup','loblaws-st-clair'].map(id=>'assets/landmarks/'+id+'-near.glb'), // spec 0078: The Parker and its park
]);
// Spec 0018: the Toronto surroundings, one file per sector, approved through the scene's own manifest.
const toronto=JSON.parse(await readFile('public/data/toronto-city.osm.json','utf8'));
for(const sector of toronto.sectors??[])if(sector.context){
  assert.match(sector.context,/^data\/toronto-context\/toronto_-?\d+_-?\d+\.json$/);approved.add(sector.context);
}
// Spec 0093: every landmark of the manifest may ship its far/near models (procedural shopfronts such as
// Forest Hill Village's fhv-<osm id> are generated in bulk, so they can't be listed one by one above).
const landmarks=JSON.parse(await readFile('public/data/toronto-landmarks.json','utf8'));
for(const {id} of landmarks.landmarks??[]){
  assert.match(id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/,'Unexpected landmark id: '+id);
  for(const lod of ['far','near'])approved.add('assets/landmarks/'+id+'-'+lod+'.glb');
}
async function files(directory){
  const entries=await readdir(directory,{withFileTypes:true});
  return (await Promise.all(entries.map(async entry=>{
    assert.ok(entry.isFile()||entry.isDirectory(),'Unexpected link or special file: '+entry.name);
    return entry.isDirectory()?(await files(directory+'/'+entry.name)).map(file=>entry.name+'/'+file):[entry.name];
  }))).flat();
}
for(const file of await files('public'))assert.ok(approved.has(file),'Unapproved public file: '+file);
for(const file of await files('dist')){
  const bundle=/^assets\/[\w.-]+\.(?:js|css)$/.test(file);
  assert.ok(file==='index.html'||approved.has(file)||bundle,'Unapproved deployment file: '+file);
}
// Spec 0145: a memory only leaves here sealed. A picture in the clear would start with RIFF; the words are looked for in every bundle.
for(const file of MEMORY_FILES)assert.notEqual((await readFile('dist/'+sealedPath(file))).toString('latin1',0,4),'RIFF',file);
const words=await memoryTexts(),bundles=(await Promise.all((await files('dist')).filter(file=>/\.(?:js|css|html)$/.test(file)).map(file=>readFile('dist/'+file,'utf8')))).join('\n');
// A title that is only the name of a real place (specs 0146 and 0151: "Churchill Park", "Loblaws, St. Clair") is public: the map and the landmark labels already carry it.
const PLACE_TITLES=new Set(['Churchill Park','Loblaws, St. Clair','Casa Loma','Wychwood Library','MUJAE','Coca-Cola Coliseum','Kream','Riverdale Park','EC English','Hay Sushi','The Parker','No Frills','Rogers Centre','Woodbine Beach','BeaverTails','High Park','CNE','Toronto Island','Street Grill Bar']);
for(const [id,languages] of Object.entries(words??{}))for(const {title,paragraphs} of Object.values(languages))
  for(const part of [...PLACE_TITLES.has(title)?[]:[title],...paragraphs])assert.ok(!bundles.includes(part),'The words of '+id+' are in the clear');
assert.ok((await readFile('dist/index.html','utf8')).includes('type="module"'));
console.log('Pages artifact verified. Only app bundles and approved public assets are present.');
