// Landmark generator of the CN Tower district (docs/specs/0043).
//   node tools/landmarks/build-landmarks.mjs  →  public/assets/landmarks/<id>-<near|far>.glb
// Reads the landmarks' OSM geometry from public/data/toronto-landmarks.json (written by
// tools/import_toronto_city.py). Deterministic: same input, same bytes.
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {exportGlb,triangles} from './lib.mjs';
import {buildCnTower} from './cn-tower.mjs';
import {buildRogersCentre} from './rogers-centre.mjs';
import {buildRipleysAquarium} from './ripleys-aquarium.mjs';
import {buildRoundhouse} from './roundhouse.mjs';
import {buildSkywalk,buildRodRobbieBridge} from './crossings.mjs';
import {buildTheParker,buildRedpathParkette} from './the-parker.mjs';
import {buildRedpathRoehampton} from './redpath-roehampton.mjs';
import {buildBroadway117} from './broadway-117.mjs';
import {torontoGround} from '../../src/toronto-ground.js';
import {landmarkOrigin,landmarkBaseY} from '../../src/landmark-frame.js';

const data=JSON.parse(await readFile('public/data/toronto-landmarks.json','utf8'));
// The runtime ground (same HRDEM crop and box), for structures that span uneven ground.
const city=JSON.parse(await readFile('public/data/toronto-city.osm.json','utf8'));
// Spec 0043 (revisão 11): the very ground the game uses (underpasses carved, retaining walls cut,
// caps), so each model meets the ground it is placed on.
const world=torontoGround(JSON.parse(await readFile('public/data/toronto-terrain.json','utf8')),city.terrainBox,{underpasses:city.underpasses??[],cutWalls:city.cutWalls??[]});
const byId=Object.fromEntries(data.landmarks.map(l=>[l.id,l]));
// Spec 0079: the runtime regrades the ground under the streets (src/map-loader.js: overview roads, waterfront);
// paving laid on the raw ground sank up to 0.3 m under the sector ground there. Landmarks in STREET_GROUND are
// built on that same regraded ground (the others keep theirs: their GLBs are not rebuilt by this change).
const STREET_GROUND=new Set(['117-broadway']);
let streetWorld=null;
const streetGround=async()=>{if(streetWorld)return streetWorld;
  const overview=JSON.parse(await readFile('public/'+city.overview.file,'utf8')),waterfront=city.waterfront?.file?JSON.parse(await readFile('public/'+city.waterfront.file,'utf8')):null;
  const water=waterfront?.origin?.lat===city.origin?.lat&&waterfront?.water?.length>3?waterfront:null;
  return streetWorld=torontoGround(JSON.parse(await readFile('public/data/toronto-terrain.json','utf8')),city.terrainBox,{underpasses:city.underpasses??[],cutWalls:city.cutWalls??[],water,roads:(overview.roads??[]).filter(r=>!r.walk)});};
// Far models only where the landmark reads from far away (the tower, the stadium roof).
const builders={'cn-tower':[buildCnTower,['near','far']],'rogers-centre':[buildRogersCentre,['near','far']],
  'ripleys-aquarium':[buildRipleysAquarium,['near']],'roundhouse':[buildRoundhouse,['near']],
  'skywalk':[buildSkywalk,['near']],'rod-robbie-bridge':[buildRodRobbieBridge,['near']],
  // Spec 0078 (V12): The Parker reads from Yonge–Eglinton (far), the park only near.
  'the-parker':[buildTheParker,['near','far']],'redpath-parkette':[buildRedpathParkette,['near']],
  // Revisão 4: the crane and the frame read from afar; hoarding, plazas and furniture only near.
  'redpath-roehampton':[buildRedpathRoehampton,['near','far']],
  // Spec 0079 (V13): Line 5 Condos' two towers read from Yonge–Eglinton (far); street level only near.
  '117-broadway':[buildBroadway117,['near','far']]};
const only=process.argv[2];
for(const [id,[build,details]] of Object.entries(builders)){
  if(only&&only!==id)continue;
  for(const detail of details){
    const w=STREET_GROUND.has(id)?await streetGround():world;
    const scene=new THREE.Scene();scene.name=`${id}-${detail}`;const [ox,oz]=landmarkOrigin(byId[id]),y0=landmarkBaseY(byId[id],(x,z)=>w.at(x,z));
    scene.add(build(byId[id],detail,{ground:(x,z)=>w.at(x+ox,z+oz)-y0}));
    const bytes=await exportGlb(scene,`public/assets/landmarks/${id}-${detail}.glb`);
    console.log(id,detail,triangles(scene),'triangles',(bytes/1024).toFixed(0),'KB');
  }
}
