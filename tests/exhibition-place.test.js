// Spec 0131: Exhibition Place, Fort York and the airport's mainland terminal.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {regionManifest} from '../src/regions.js';
import {BILLY_BISHOP_REGION,CNE_POINTS,DROP_OFF,DROP_OFF_ENTRY,AIRPORT_MEMORY_SPOT,exhibitionAnchors,EXHIBITION_PLACES} from '../src/exhibition-place.js';
import {spawnPoint} from '../src/spawn-link.js';
import {latLonToLocal} from '../src/geo.js';
import {LANDMARK_MODELS} from '../src/toronto-landmarks.js';
import {torontoArrivals} from '../src/toronto-objectives.js';

const file=path=>new URL('../'+path,import.meta.url),json=path=>JSON.parse(readFileSync(file('public/data/'+path),'utf8'));
const city=json('toronto-city.osm.json'),landmarks=json('toronto-landmarks.json');
const IDS=['bmo-field','coca-cola-coliseum','princes-gates','billy-bishop-terminal'];
const inRing=([x,z],ring)=>ring.reduce((hit,[ax,az],i)=>{const [bx,bz]=ring[(i+ring.length-1)%ring.length];return (az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax?!hit:hit;},false);
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const sectorData=p=>{const s=city.sectors.find(s=>s.id===sectorOf(p));return s?.context?JSON.parse(readFileSync(file('public/'+s.context),'utf8')):null;};

test('the four landmarks come from their OSM outlines and have models under 400 KB',()=>{
  for(const id of IDS){
    const l=landmarks.landmarks.find(l=>l.id===id);
    assert.ok(l?.points?.length>4,id);
    const model=LANDMARK_MODELS[id];assert.ok(model,id);
    for(const key of ['near','far'])if(model[key]){const path='public/'+model[key];assert.ok(existsSync(file(path)),path);assert.ok(statSync(file(path)).size<400*1024,path);}
  }
});

test('the box from Dufferin to Bathurst Quay plays: every square with something in it is a playable sector',()=>{
  const status=new Map(city.sectors.map(s=>[s.id,s]));
  for(const id of ['toronto:17:9','toronto:20:9','toronto:22:10','toronto:26:10'])assert.equal(status.get(id)?.status,'playable',id);
  for(const id of ['toronto:21:9','toronto:21:10','toronto:23:10','toronto:27:10']){const s=status.get(id);assert.ok(!s||s.status==='playable',id);}
  for(const s of city.sectors.filter(s=>s.status==='playable'&&s.context))assert.ok(existsSync(file('public/'+s.context)),s.context);
});

test('the drop-off is a region entry of the same city, a walkable spot clear of every building',()=>{
  const region=regionManifest[BILLY_BISHOP_REGION];
  assert.equal(region.id,BILLY_BISHOP_REGION);assert.ok(region.entries[DROP_OFF_ENTRY]);assert.deepEqual(region.portals,[]);
  const {lat,lon}=region.entries[DROP_OFF_ENTRY].geo,at=latLonToLocal(lat,lon,city.origin);
  assert.ok(Math.hypot(at[0]-DROP_OFF.position[0],at[1]-DROP_OFF.position[1])<.5,'the entry is the drop-off');
  for(const p of [DROP_OFF.position,AIRPORT_MEMORY_SPOT.position,...Object.values(CNE_POINTS).map(p=>p.position)]){
    const data=sectorData(p);assert.ok(data,`${p} is in a playable sector`);
    assert.ok(![...data.buildings??[]].some(b=>inRing(p,b.points)),`${p} stands inside a building`);
    for(const l of landmarks.landmarks.filter(l=>l.points))assert.ok(!inRing(p,l.points),`${p} stands inside ${l.id}`);
  }
});

test('the memory of the airport has a prepared spot and no content yet',()=>{
  assert.equal(AIRPORT_MEMORY_SPOT.content,'pending');
  const [x,z]=AIRPORT_MEMORY_SPOT.position,[dx,dz]=DROP_OFF.position;
  assert.ok(Math.hypot(x-dx,z-dz)<40,'a few steps from the drop-off');
});

test('test links open at every place, and the discoveries are English text',()=>{
  for(const id of Object.keys(CNE_POINTS))assert.deepEqual(spawnPoint(landmarks.landmarks,id)?.position,CNE_POINTS[id].position,id);
  assert.equal(exhibitionAnchors().length,Object.keys(CNE_POINTS).length);
  const arrivals=torontoArrivals(city);
  for(const p of EXHIBITION_PLACES){assert.ok(p.reached.length>20&&/^[\x20-\x7e—’]+$/.test(p.reached),p.id);assert.ok(arrivals.some(a=>a.id===p.id),`${p.id} is a place of the map`);}
});
