import test from 'node:test';
import {WALK_SPEED} from '../src/player-speed-settings.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {subtractTriangle,waterTerrainCut} from '../src/water-terrain-cut.js';
import {createWalkTest,movePlayer} from '../src/movement.js';
import {pointInPolygon} from '../src/geo.js';
const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name,import.meta.url)));
const area=p=>Math.abs(p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+a[0]*b[1]-b[0]*a[1];},0)/2);
test('water subtraction preserves area and interpolated source elevations',()=>{
 const source=[[0,0,0],[4,0,4],[0,4,8]],cut=[[0,0],[2,0],[0,2]];
 const parts=subtractTriangle(source,cut);
 assert.ok(Math.abs(parts.reduce((sum,p)=>sum+area(p),0)-6)<1e-9);
 for(const p of parts)for(const [x,z,y] of p)assert.ok(Math.abs(y-x-2*z)<1e-9);
 assert.deepEqual(subtractTriangle(source,[...cut].reverse()),parts);
});
test('cut terrain leaves no triangles over water and retains smooth normals',()=>{
 const g=new THREE.PlaneGeometry(10,10,4,4).rotateX(-Math.PI/2);
 g.setAttribute('color',new THREE.Float32BufferAttribute(new Array(g.attributes.position.count*3).fill(.5),3));
 const ring=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-2]];
 const result=waterTerrainCut(g,[{points:ring}]),p=result.attributes.position,n=result.attributes.normal;
 let sum=0;
 for(let i=0;i<p.count;i+=3){
   const tri=[0,1,2].map(k=>[p.getX(i+k),p.getZ(i+k)]);
   assert.ok(!pointInPolygon([tri.reduce((s,v)=>s+v[0],0)/3,tri.reduce((s,v)=>s+v[1],0)/3],ring));
   sum+=area(tri);
 }
 assert.ok(Math.abs(sum-84)<1e-5);
 for(let i=0;i<n.count;i++)assert.ok(n.getY(i)>.999);
});
test('reported pond collision identifies the OSM shore and preserves navigation at 1x and 15x',()=>{
 const world=read('high-park-expanded.osm.json'),events=[],walk=createWalkTest(world.features,world.bbox,{onReject:r=>events.push(r)});
 const original=JSON.stringify(world);
 assert.equal(walk(-442,473),true);
 const probe=walk.inspect(-442,472.3);
 assert.equal(probe.reason,'water');assert.equal(probe.osmId,174225267);
 assert.ok(Math.abs(probe.distanceToEdge-.348939)<1e-5);
 for(const multiplier of [1,15]){
  let pos=[-442,473];
  for(let i=0;i<60;i++)pos=movePlayer(pos,[0,-WALK_SPEED*multiplier/60],walk,1/60).position;
  assert.ok(walk(...pos)); // the shore is slanted here: walking into it now slides along it (spec 0183), never into the water
  const start=[...pos];
  for(let i=0;i<10;i++)pos=movePlayer(pos,[-WALK_SPEED*multiplier/60,0],walk,1/60).position;
  assert.ok(start[0]-pos[0]>WALK_SPEED*10/60*.9);assert.ok(walk(...pos));
 }
 assert.ok(events.some(e=>e.current&&e.osmId===174225267));
 assert.equal(JSON.stringify(world),original);
});

test('actual Grenadier shore raycasts agree with water collision and HRDEM on land',async()=>{
 const {addTerrainChunks,createTerrain}=await import('../src/high-park-terrain.js');
 const {realParkStyle}=await import('../src/visual-settings.js');
 const world=read('high-park-expanded.osm.json'),data=read('high-park-terrain.json');
 const terrain=createTerrain(data,world.bbox,world.bboxWgs84),before=JSON.stringify(data);
 const pond=world.features.find(f=>f.osmId===174225267),scene=new THREE.Scene();
 addTerrainChunks(scene,terrain,[],realParkStyle,null,[pond]);scene.updateMatrixWorld(true);
 const ground=scene.children.filter(m=>m.name==='terrain-chunk'),ray=new THREE.Raycaster();
 function hit(x,z){ray.set(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0));return ray.intersectObjects(ground)[0];}
 assert.equal(hit(-440,473),undefined);
 const land=hit(-442,473);assert.ok(land);assert.ok(Math.abs(land.point.y-terrain.at(-442,473))<.0001);
 let checked=0;
 for(let i=0;i<pond.points.length-1;i+=7){
   const a=pond.points[i],b=pond.points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
   if(length<1)continue;
   for(const side of [-1,1]){
     const x=(a[0]+b[0])/2-dz/length*.5*side,z=(a[1]+b[1])/2+dx/length*.5*side;
     if(pointInPolygon([x,z],pond.points)){assert.equal(hit(x,z),undefined);checked++;}
   }
 }
 assert.ok(checked>10);assert.equal(JSON.stringify(data),before);
});


test('road refinement follows terrain without moving source vertices or road boundaries',async()=>{
 const {drapeSurface}=await import('../src/terrain-surface-drape.js');
 const vertices=[0,.03,0,0,.03,8,8,.03,0];
 const terrain={at:(x,z)=>Math.max(0,1-Math.abs(x-2)/2-Math.abs(z-2)/2)};
 const result=drapeSurface(vertices,terrain);
 assert.ok(result.positions.length>vertices.length);
 for(let i=0;i<3;i++){
   const index=result.sourceVertexMap[i]*3;
   assert.equal(result.positions[index],vertices[i*3]);
   assert.equal(result.positions[index+2],vertices[i*3+2]);
 }
 for(let i=0;i<result.positions.length;i+=3){
   const [x,y,z]=result.positions.slice(i,i+3);
   assert.ok(Math.abs(y-terrain.at(x,z)-.03)<1e-8);
   assert.ok(x>=0&&z>=0&&x+z<=8);
 }
});
