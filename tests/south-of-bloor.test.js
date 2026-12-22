import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STREET_SHOPS} from '../src/street-shops.js';

// Spec 0101: the map south of Bloor St W, Lansdowne Ave to Spadina Ave, down to the terrain's south edge.
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const city=read('public/data/toronto-city.osm.json');
const status=(x,z)=>city.sectors.find(s=>s.id===`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`)?.status;
const K=111320*Math.cos(43.65235*Math.PI/180);
const local=(lat,lon)=>[(lon+79.465)*K,-(lat-43.65235)*111320];

test('spec 0101: every sector of the box south of Bloor St W is playable', () => {
  const missing=[];
  for(let x=1400;x<5650;x+=200)for(let z=-1700;z<1700;z+=200)if(status(x,z)!=='playable')missing.push(`${x},${z}`);
  assert.deepEqual(missing,[]);
});

test('spec 0101: the streets of the new area are in the sector files and reach the terrain edge', () => {
  const names=new Set();
  for(const s of city.sectors){
    if(s.status!=='playable'||!s.context||s.bounds[0]<1369||s.bounds[2]>5155||s.bounds[1]<-420||s.bounds[3]>1709)continue;
    for(const r of read('public/'+s.context).roads??[])if(r.name)names.add(r.name);
  }
  for(const n of ['Queen Street West','King Street West','Dundas Street West','College Street','Ossington Avenue','Dufferin Street','Lansdowne Avenue','Bathurst Street','Liberty Street'])assert.ok(names.has(n),n);
});

test('spec 0101: the corners used by the test links stand on playable ground', () => {
  for(const [lat,lon] of [[43.6440,-79.4207],[43.6475,-79.4242],[43.6409,-79.4175],[43.6530,-79.4120]]){
    const [x,z]=local(lat,lon);assert.equal(status(x,z),'playable',`${x|0},${z|0}`);
  }
});

test('spec 0101: the new shopping streets get the Forest Hill Village storefront', () => {
  const south=STREET_SHOPS.filter(s=>s.area.startsWith('South of Bloor'));
  assert.ok(south.length>=60,`${south.length} buildings`);
  const streets=new Set(south.map(s=>s.street));
  assert.ok(streets.has('Queen Street West')&&streets.has('College Street'));
  const landmarks=read('public/data/toronto-landmarks.json').landmarks;
  for(const s of south)assert.ok(landmarks.some(l=>l.id===`shop-${s.osmId}`),`shop-${s.osmId}`);
});
