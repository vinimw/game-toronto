// Spec 0206: the ground inside Spadina Crescent is one gentle plane that meets the ring road, so the stone building, lawns and paths fit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround} from '../src/toronto-ground.js';
import {crescentPlane,CRESCENT_RING,CRESCENT_INSET,CRESCENT_MARGIN} from '../src/spadina-crescent.js';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
let cached;
const load=async()=>cached??=(async()=>{
  const data=await read('public/data/toronto-city.osm.json'),world=prepareTorontoCity(data),terrain=await read('public/data/toronto-terrain.json'),overview=await read('public/data/toronto-overview.json');
  return torontoGround(terrain,world.city.terrainBox??world.city.context,{underpasses:data.underpasses??[],cutWalls:data.cutWalls??[],roads:overview.roads.filter(r=>!r.walk),landSpans:(await read('public/data/toronto-land-spans.json')).spans});
})();

test('the island is flat: no humps or pits of 2 to 3 m, only the gentle plane that follows the street',async()=>{
  const g=await load(),plane=crescentPlane(g.at);let worst=0;
  for(let x=5140;x<=5200;x+=3)for(let z=-848;z<=-775;z+=3)worst=Math.max(worst,Math.abs(g.at(x,z)-plane.at(x,z)));
  assert.ok(worst<.25,`${worst.toFixed(2)} m off the plane`);
  assert.ok(Math.hypot(plane.sx,plane.sz)<.02,'the plane itself is gentle (under 2 %)');
});

test('the lawn under the building footprint is level, so no plinth is needed',async()=>{
  const g=await load(),grade=g.grade([[5150,-800],[5180,-800],[5180,-830],[5150,-830]]);
  assert.ok(grade.high-grade.low<.4,`${(grade.high-grade.low).toFixed(2)} m of grade under the building`);
});

test('the street ring and its walks are untouched: the plane starts beyond the inset',async()=>{
  const g=await load();
  // Along the ring road the ground never moves more than the plane could: no cliff between kerb and lawn.
  let worst=0;
  for(let i=1;i<CRESCENT_RING.length-1;i++){
    const [x,z]=CRESCENT_RING[i],[px,pz]=CRESCENT_RING[i-1];
    const dx=x-px,dz=z-pz,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;
    for(const side of [1,-1]){const a=g.at(x+nx*side*3,z+nz*side*3),b=g.at(x+nx*side*(CRESCENT_INSET+CRESCENT_MARGIN),z+nz*side*(CRESCENT_INSET+CRESCENT_MARGIN));worst=Math.max(worst,Math.abs(a-b)/(CRESCENT_INSET+CRESCENT_MARGIN-3));}
  }
  assert.ok(worst<.5,`steepest ${(worst*100).toFixed(0)} % from the kerb toward the lawn`);
});
