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
import {buildLine5Condos} from './line-5-condos.mjs';
import {buildParkwood6} from './parkwood-6.mjs';
import {torontoGround} from '../../src/toronto-ground.js';
import {landmarkOrigin,landmarkBaseY} from '../../src/landmark-frame.js';

const data=JSON.parse(await readFile('public/data/toronto-landmarks.json','utf8'));
// The runtime ground (same HRDEM crop and box), for structures that span uneven ground.
const city=JSON.parse(await readFile('public/data/toronto-city.osm.json','utf8'));
// Spec 0043 (revisão 11): the very ground the game uses (underpasses carved, retaining walls cut,
// caps), so each model meets the ground it is placed on.
const world=torontoGround(JSON.parse(await readFile('public/data/toronto-terrain.json','utf8')),city.terrainBox,{underpasses:city.underpasses??[],cutWalls:city.cutWalls??[]});
const byId=Object.fromEntries(data.landmarks.map(l=>[l.id,l]));
// Far models only where the landmark reads from far away (the tower, the stadium roof).
const builders={'cn-tower':[buildCnTower,['near','far']],'rogers-centre':[buildRogersCentre,['near','far']],
  'ripleys-aquarium':[buildRipleysAquarium,['near']],'roundhouse':[buildRoundhouse,['near']],
  'skywalk':[buildSkywalk,['near']],'rod-robbie-bridge':[buildRodRobbieBridge,['near']],
  // Spec 0078 (V12): The Parker reads from Yonge–Eglinton (far), the park only near.
  'the-parker':[buildTheParker,['near','far']],'redpath-parkette':[buildRedpathParkette,['near']],
  // Revisão 4: the crane and the frame read from afar; hoarding, plazas and furniture only near.
  'redpath-roehampton':[buildRedpathRoehampton,['near','far']],
  // Spec 0079 (V13): Line 5 Condos reads from Yonge–Eglinton (far), the details only near.
  'line-5-condos':[buildLine5Condos,['near','far']],
  // Spec 0081 (V14): 6 Parkwood Ave and its street fronts (the block reads from St Clair, far is the plain massing).
  'parkwood-6':[buildParkwood6,['near','far']]};
const only=process.argv[2];
for(const [id,[build,details]] of Object.entries(builders)){
  if(only&&only!==id)continue;
  for(const detail of details){
    const scene=new THREE.Scene();scene.name=`${id}-${detail}`;const [ox,oz]=landmarkOrigin(byId[id]),y0=landmarkBaseY(byId[id],(x,z)=>world.at(x,z));
    scene.add(await build(byId[id],detail,{ground:(x,z)=>world.at(x+ox,z+oz)-y0}));
    const bytes=await exportGlb(scene,`public/assets/landmarks/${id}-${detail}.glb`);
    console.log(id,detail,triangles(scene),'triangles',(bytes/1024).toFixed(0),'KB');
  }
}
