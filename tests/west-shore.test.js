// Spec 0177: the lake's west shore (Sunnyside to Ontario Place) is the mapped OSM shore, and the land behind it is never under water.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWater} from '../src/waterfront-geo.js';
import {expandTerrain,shoreGround,WEST_FREEBOARD} from '../src/toronto-ground.js';
import {createTerrain} from '../src/high-park-terrain.js';
import {pointInPolygon} from '../src/geo.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name,import.meta.url)));
const waterfront=read('toronto-waterfront.json'),city=read('toronto-city.osm.json');
const zero=read('toronto-terrain.json').zeroMeters;

test('the lake outline follows the west shore instead of a straight line at z 2359',()=>{
  const lake=createWater(waterfront,zero);
  assert.ok(waterfront.westShore.x0<0&&waterfront.westShore.x1===4430.51);
  // Ontario Drive's south end, the Exhibition lawns and the Ontario Place causeway are land; the open lake is water.
  for(const [x,z] of [[3669,2340],[3700,2440],[3200,2400],[3300,2420]])assert.equal(lake.contains(x,z),false,`${x},${z} is land`);
  for(const [x,z] of [[3600,2900],[3000,2700],[1500,2300],[-300,2600]])assert.equal(lake.contains(x,z),true,`${x},${z} is lake`);
  // The Cinesphere islet is land inside the lake.
  const islet=waterfront.islands.at(-1);
  assert.equal(lake.contains(3910,2640),!pointInPolygon([3910,2640],islet));
  assert.equal(lake.contains(3910,2640),false);
});

test('the banded outline agrees with a plain point-in-polygon test',()=>{
  const lake=createWater(waterfront,zero);
  let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<4000;i++){
    const x=-900+random()*5200,z=1700+random()*1800;
    const plain=pointInPolygon([x,z],waterfront.water)&&!waterfront.islands.some(p=>pointInPolygon([x,z],p));
    assert.equal(lake.contains(x,z),z>lake.north&&plain,`${x.toFixed(1)},${z.toFixed(1)}`);
  }
});

test('the land of the west shore stands over the lake, so nothing drawn there is under water',()=>{
  const data=expandTerrain(read('toronto-terrain.json')),copy={...data,heightsCm:Array.from(data.heightsCm)};
  const terrain=createTerrain(copy,city.terrainBox.bbox,city.terrainBox.bboxWgs84,{maxCells:2300000});
  const lake=createWater(waterfront,copy.zeroMeters);
  shoreGround(terrain,copy,lake);
  const floor=lake.level+WEST_FREEBOARD-.01;
  let checked=0;
  for(let x=-700;x<4400;x+=40)for(let z=1800;z<2900;z+=40){
    if(lake.contains(x,z)||lake.shoreDistance(x,z,300)>=300)continue;
    checked++;assert.ok(terrain.at(x,z)>=floor,`${x},${z} is ${terrain.at(x,z).toFixed(2)} m, lake ${lake.level.toFixed(2)} m`);
  }
  assert.ok(checked>500,'sampled '+checked);
});
