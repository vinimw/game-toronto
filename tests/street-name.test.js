import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createStreetNamer} from '../src/street-name.js';

// Spec 0094: the HUD names the street the character stands on.
const roads=[
  {name:'Eglinton Avenue West',highway:'primary',points:[[0,0],[200,0]]},
  {name:'Oxton Avenue',highway:'residential',points:[[100,0],[100,150]]},
  {name:'Mall Path',highway:'footway',points:[[0,50],[200,50]]},
  {name:'',highway:'residential',points:[[0,100],[200,100]]},
];
test('names the road under and beside the character',()=>{
  const namer=createStreetNamer(roads);
  assert.equal(namer.size,2,'only named streets for cars count');
  assert.equal(namer.at([20,0]),'Eglinton Avenue West');
  assert.equal(namer.at([20,12]),'Eglinton Avenue West','on the sidewalk');
  assert.equal(namer.at([100,80]),'Oxton Avenue');
});
test('shows nothing away from named streets, ignoring footways and unnamed roads',()=>{
  const namer=createStreetNamer(roads);
  assert.equal(namer.at([20,50]),null);
  assert.equal(namer.at([20,100]),null);
});
test('keeps the current street across a junction until another is clearly closer',()=>{
  const namer=createStreetNamer(roads);
  assert.equal(namer.at([100,-20+19]),'Eglinton Avenue West');
  assert.equal(namer.at([103,-1]),'Eglinton Avenue West');
  assert.equal(namer.at([104,40]),'Oxton Avenue');
});
test('the real Toronto overview names Eglinton',async()=>{
  const overview=JSON.parse(await readFile(new URL('../public/data/toronto-overview.json',import.meta.url)));
  const namer=createStreetNamer(overview.roads);
  const road=overview.roads.find(r=>r.name==='Eglinton Avenue West'&&r.points.length>3);
  assert.equal(namer.at(road.points[2]),'Eglinton Avenue West');
});
test('the HUD has a street-name element',async()=>{
  assert.match(await readFile(new URL('../index.html',import.meta.url),'utf8'),/id="street-name"/);
});
