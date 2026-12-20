import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround,groundGeometry,drapeGeometry,borderLevel} from '../src/toronto-ground.js';
import {sidewalkSides,inventorySidewalks} from '../src/toronto-sidewalks.js';
import {nearSegment} from '../src/geo.js';

// docs/specs/0018, iteration "elevação e calçadas": HRDEM ground and the missing sidewalks.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
let cached=null;
async function load(){
  if(cached)return cached;
  const world=prepareTorontoCity(await read('public/data/toronto-city.osm.json'));
  const terrain=await read('public/data/toronto-terrain.json');
  cached={world,terrain,ground:torontoGround(terrain,world.city.terrainBox??world.city.context)};
  return cached;
}
const bloorAt=(world,x)=>world.features.filter(f=>f.kind==='path'&&f.tags?.name==='Bloor Street West')
  .flatMap(f=>f.points).reduce((best,p)=>Math.abs(p[0]-x)<Math.abs(best[0]-x)?p:best);

test('the HRDEM crop covers the surroundings with the park terrain zero', async()=>{
  const {world,terrain,ground}=await load();
  const park=await read('public/data/high-park-terrain.json');
  assert.equal(terrain.zeroMeters,park.zeroMeters);
  // Spec 0019: the crop is the corridor's terrain box, which holds the 0018 surroundings.
  assert.deepEqual(terrain.bboxWgs84,world.city.terrainBox.bboxWgs84);
  const [s0,w0,n0,e0]=world.city.context.bboxWgs84,[s1,w1,n1,e1]=terrain.bboxWgs84;
  assert.ok(s1<=s0&&w1<=w0&&n1>=n0&&e1>=e0,'terrain covers the 0018 surroundings');
  // Union Station (Front St W) has ground under it.
  assert.ok(Number.isFinite(ground.at(6880,740)));
  assert.match(terrain.sourceSha256,/^[a-f0-9]{64}$/);
  // Bloor dips about 11 m into the Keele valley and climbs back towards Dundas West.
  const west=ground.at(...bloorAt(world,-143)),keele=ground.at(...bloorAt(world,389)),dundas=ground.at(...bloorAt(world,968));
  assert.ok(west-keele>8&&west-keele<14,`${west} → ${keele}`);
  assert.ok(dundas-keele>9,`${keele} → ${dundas}`);
  // Never steeper than a street: under 8 % between samples 10 m apart along Bloor.
  for(let x=-140;x<1060;x+=10){
    const a=bloorAt(world,x),b=bloorAt(world,x+10),run=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(run>4)assert.ok(Math.abs(ground.at(...b)-ground.at(...a))/run<.08,`grade at x ${x}`);
  }
});

test('the ground mesh is the surface at() interpolates', async()=>{
  const {ground}=await load();
  const geometry=groundGeometry(ground),p=geometry.attributes.position,index=geometry.index.array;
  for(let t=0;t<index.length;t+=3*97){
    const v=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,index[t+k]));
    for(const [wa,wb,wc] of [[1/3,1/3,1/3],[.6,.3,.1],[.1,.1,.8]]){
      const x=v[0].x*wa+v[1].x*wb+v[2].x*wc,z=v[0].z*wa+v[1].z*wb+v[2].z*wc,y=v[0].y*wa+v[1].y*wb+v[2].y*wc;
      if(ground.spans?.contains(x,z,1))continue; // spec 0084: a bridge deck is drawn on its own, over the land mesh
      assert.ok(Math.abs(ground.at(x,z)-y)<1e-3);
    }
  }
  assert.ok(borderLevel(ground)<=Math.min(...[0,1,2].map(k=>p.getY(index[k])))+1e-6);
});

test('draped surfaces keep their outline and layer offset on the slope', async()=>{
  const {ground}=await load();
  // A 20 m × 10 m sidewalk slab at Keele, 5.6 cm above the ground.
  const flat=new THREE.PlaneGeometry(20,10).rotateX(-Math.PI/2).translate(400,.056,-262);
  const draped=drapeGeometry(flat,ground,3),p=draped.attributes.position;
  let area=0;
  for(let i=0;i<p.count;i+=3){
    const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);
    for(const [u,v] of [[a,b],[b,c],[c,a]])assert.ok(Math.hypot(u.x-v.x,u.z-v.z)<=3+1e-6);
    for(const q of [a,b,c])assert.ok(Math.abs(q.y-ground.at(q.x,q.z)-.056)<1e-4);
    area+=Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))/2;
  }
  assert.ok(Math.abs(area-200)<1e-3);
  assert.ok(draped.attributes.normal&&draped.attributes.uv);
});

test('buildings stand level on the highest ground under them', async()=>{
  const {world,ground}=await load();
  const buildings=world.features.filter(f=>f.kind==='building').slice(0,200);
  for(const b of buildings){
    const {high,low}=ground.grade(b.points);
    assert.ok(high>=low);
    for(const p of b.points)assert.ok(ground.at(...p)<=high+1e-6&&ground.at(...p)>=low-1e-6);
  }
});

test('sidewalks: mapped geometry first, then OSM tags, then the City inventory', async()=>{
  // OSM's own tags win over the inventory; the inventory only fills untagged streets.
  assert.deepEqual(sidewalkSides({tags:{sidewalk:'right','inventory:sidewalk':'both'}}),{left:false,right:true,source:'osm'});
  assert.deepEqual(sidewalkSides({tags:{sidewalk:'separate','inventory:sidewalk':'none'}}),{left:true,right:true,source:'osm'});
  assert.deepEqual(sidewalkSides({tags:{'inventory:sidewalk':'left'}}),{left:true,right:false,source:'inventory'});
  assert.equal(sidewalkSides({tags:{highway:'residential'}}),null);
  const {world}=await load();
  const features=world.features.filter(f=>f.generated),stats=world.city.sidewalks;
  assert.ok(features.length>5);
  assert.ok(stats.metres>100&&stats.metres<2000,`${stats.metres} m`);
  assert.equal(stats.fromInventory+stats.fromOsmTags,stats.metres);
  // Generated once: run again on the prepared world, nothing is left to add.
  assert.equal(inventorySidewalks(world).stats.metres,0);
  // Never on top of a mapped sidewalk or inside a building.
  // Crossings meet the sidewalk line by design; only walks along it count.
  const mapped=world.features.filter(f=>f.kind==='path'&&!f.generated&&['footway','pedestrian'].includes(f.tags?.highway)&&f.tags?.footway!=='crossing');
  const buildings=world.features.filter(f=>f.kind==='building');
  const inside=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
  for(const f of features){
    assert.equal(f.tags.footway,'sidewalk');
    assert.ok(['osm-sidewalk-tag','toronto-sidewalk-inventory'].includes(f.tags.source));
    for(const p of f.points){
      assert.ok(!buildings.some(b=>inside(p,b.points)),`${f.osmId} inside a building`);
      assert.ok(!mapped.some(m=>m.points.some((q,i)=>i&&nearSegment(p,m.points[i-1],q)<.4)),`${f.osmId} over a mapped walk`);
    }
  }
});
