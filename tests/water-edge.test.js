import test from 'node:test';
import assert from 'node:assert/strict';
import {bankGeometry,bankInset,buildWaterEdge,shoreRing,smoothOutline} from '../src/water-edge.js';
import {pointInPolygon} from '../src/geo.js';

const pond=[[0,0],[14,-2],[22,6],[16,16],[4,14],[-3,7]];
const terrain={at:(x,z)=>1.2+Math.max(0,(Math.hypot(x-10,z-7)-9))*.15};

test('small outlines are rounded and stay inside the mapped shape',()=>{
  const smooth=smoothOutline(pond);
  assert.ok(smooth.length>pond.length*3);
  const centre=[10,7];
  for(const point of smooth)assert.ok(pointInPolygon([point[0]+(centre[0]-point[0])*.02,point[1]+(centre[1]-point[1])*.02],pond),'rounded outline stays inside');
  const long=Array.from({length:120},(_,i)=>[Math.cos(i/120*6.28)*50,Math.sin(i/120*6.28)*50]);
  assert.equal(smoothOutline(long),long,'long outlines already fine');
});

test('the shoreline normals point into the water',()=>{
  const ring=shoreRing(pond);
  for(const {point,normal} of ring.filter((_,i)=>i%7===0))
    assert.ok(pointInPolygon([point[0]+normal[0]*.5,point[1]+normal[1]*.5],pond),'normal points inward');
});

test('the bank slopes instead of dropping straight down',()=>{
  assert.ok(bankInset(2)>bankInset(.2));
  assert.ok(bankInset(50)<=2.4);
  const geometry=bankGeometry(pond,.8,terrain);
  const y=geometry.attributes.position;
  let min=Infinity,max=-Infinity;
  for(let i=0;i<y.count;i++){min=Math.min(min,y.getY(i));max=Math.max(max,y.getY(i));}
  assert.ok(min<.8&&max>=.85);
  assert.ok(geometry.attributes.color.count===y.count);
});

test('a pond edge adds shallows, foam and plants within a small budget',()=>{
  const root=buildWaterEdge({points:smoothOutline(pond),level:.8,terrain,osmId:42});
  assert.ok(root.children.length>=2);
  let triangles=0;
  root.traverse(mesh=>{if(mesh.isMesh)triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*(mesh.isInstancedMesh?mesh.count:1);});
  assert.ok(triangles<8000,'triangles '+triangles);
  const bare=buildWaterEdge({points:pond,level:.8,terrain,osmId:42,plants:false});
  assert.ok(bare.children.length<=root.children.length);
});
