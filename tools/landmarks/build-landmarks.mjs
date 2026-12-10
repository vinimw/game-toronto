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

const data=JSON.parse(await readFile('public/data/toronto-landmarks.json','utf8'));
const byId=Object.fromEntries(data.landmarks.map(l=>[l.id,l]));
// Far models only where the landmark reads from far away (the tower, the stadium roof).
const builders={'cn-tower':[buildCnTower,['near','far']],'rogers-centre':[buildRogersCentre,['near','far']],
  'ripleys-aquarium':[buildRipleysAquarium,['near']],'roundhouse':[buildRoundhouse,['near']]};
const only=process.argv[2];
for(const [id,[build,details]] of Object.entries(builders)){
  if(only&&only!==id)continue;
  for(const detail of details){
    const scene=new THREE.Scene();scene.name=`${id}-${detail}`;scene.add(build(byId[id],detail));
    const bytes=await exportGlb(scene,`public/assets/landmarks/${id}-${detail}.glb`);
    console.log(id,detail,triangles(scene),'triangles',(bytes/1024).toFixed(0),'KB');
  }
}
