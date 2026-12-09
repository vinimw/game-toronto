import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import {normalizeRing,orientedRect,chooseRoof,isStarShaped,centroid,signedArea} from '../src/building-shape.js';
import {buildBuildingGeometry,makeFacadeBuilding,SURFACE,roofOverhang} from '../src/building-facade.js';
import {applyFacadeShader,facadeDetail,setFacadeDetail} from '../src/facade-shader.js';
import {terrainBuildingBatches} from '../src/terrain-buildings.js';
import {addBuildingFoundation} from '../src/building-grounding.js';
import {buildingHeight} from '../src/movement.js';
import {seeded} from '../src/geo.js';

const rotate=(points,degrees,[cx,cz]=[0,0])=>{
  const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return points.map(([x,z])=>[cx+(x-cx)*c-(z-cz)*s,cz+(x-cx)*s+(z-cz)*c]);
};
const rectangle=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
const house=(points,tags={building:'house'},osmId=1)=>({osmId,kind:'building',tags,points});
const sequence=values=>{let i=0;return ()=>values[i++%values.length];};

test('ring normalisation drops the closing vertex and fixes orientation',()=>{
  const closed=[...rectangle(10,6),[-5,-3]];
  const ring=normalizeRing(closed);
  assert.equal(ring.length,4);
  assert.ok(signedArea(ring)>0);
  assert.ok(signedArea(normalizeRing([...rectangle(10,6)].reverse()))>0);
  assert.equal(normalizeRing([[0,0],[1,1]]),null);
});

test('oriented rectangle recovers size, rotation and centre of a rotated footprint',()=>{
  const ring=normalizeRing(rotate(rectangle(12,7),-17,[0,0]).map(([x,z])=>[x+40,z-25]));
  const rect=orientedRect(ring);
  assert.ok(Math.abs(rect.a-6)<1e-6&&Math.abs(rect.b-3.5)<1e-6);
  assert.ok(Math.abs(rect.cx-40)<1e-6&&Math.abs(rect.cz+25)<1e-6);
  assert.ok(rect.fill>.999);
  assert.ok(Math.abs(rect.ux*rect.vx+rect.uz*rect.vz)<1e-9);
});

test('roof choice follows OSM tags and falls back to footprint shape',()=>{
  const rand=sequence([.1]);
  const rectRing=normalizeRing(rectangle(10,6)),rect=orientedRect(rectRing);
  assert.equal(chooseRoof({building:'house'},rectRing,rect,sequence([.1])).kind,'gable');
  assert.equal(chooseRoof({building:'house'},rectRing,rect,sequence([.9])).kind,'hip');
  assert.equal(chooseRoof({building:'house','roof:shape':'hipped'},rectRing,rect,rand).kind,'hip');
  assert.equal(chooseRoof({building:'house','roof:shape':'flat'},rectRing,rect,rand).kind,'flat');
  assert.equal(chooseRoof({building:'apartments'},rectRing,rect,rand).kind,'flat');
  assert.equal(chooseRoof({building:'garage'},rectRing,rect,rand).kind,'flat');
  const large=normalizeRing(rectangle(30,20));
  assert.equal(chooseRoof({building:'house'},large,orientedRect(large),rand).kind,'flat');
  const notch=normalizeRing([[0,0],[12,0],[12,4],[5,4],[5,10],[0,10]]);
  const choice=chooseRoof({building:'house'},notch,orientedRect(notch),rand);
  assert.notEqual(choice.kind,'gable');
  assert.notEqual(choice.kind,'hip');
});

test('star-shaped test accepts convex and rejects strongly concave footprints',()=>{
  const convex=normalizeRing(rectangle(8,8)),u=normalizeRing([[0,0],[10,0],[10,10],[7,10],[7,3],[3,3],[3,10],[0,10]]);
  assert.ok(isStarShaped(convex,centroid(convex)));
  assert.equal(isStarShaped(u,centroid(u)),false);
});

test('gabled house: outward wall normals, roof above the eave and bounded overhang',()=>{
  const feature=house(rotate(rectangle(10,6),30).map(([x,z])=>[x+3,z+4]));
  const built=buildBuildingGeometry(feature,6.4,sequence([.1,.3,.3,.3,.3,.3,.3,.3,.9]));
  assert.equal(built.info.roofShape,'gable');
  const walls=built.walls,roof=built.roof;
  const pos=walls.attributes.position,nor=walls.attributes.normal;
  const centre=[3,4];
  for(let i=0;i<pos.count;i+=3){
    if(Math.abs(nor.getY(i))>.5||walls.attributes.aSurface.getZ(i)!==1)continue; // main wall faces only
    const mid=[(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3];
    if(Math.hypot(mid[0]-centre[0],mid[1]-centre[1])<1e-6)continue;
    assert.ok(nor.getX(i)*(mid[0]-centre[0])+nor.getZ(i)*(mid[1]-centre[1])>0,'wall normal points away from the centre');
  }
  let maxY=-Infinity,minRoofY=Infinity;
  const rp=roof.attributes.position;
  for(let i=0;i<rp.count;i++){maxY=Math.max(maxY,rp.getY(i));minRoofY=Math.min(minRoofY,rp.getY(i));}
  assert.ok(Math.abs(maxY-(6.4+built.info.roofRise))<1e-6||built.info.chimney);
  assert.ok(minRoofY<6.4&&minRoofY>6.4-.3,'eave dips slightly below the wall top');
  const xs=feature.points.map(p=>p[0]),zs=feature.points.map(p=>p[1]);
  const [x0,z0,x1,z1]=built.info.extent;
  assert.ok(x0>=Math.min(...xs)-6&&x1<=Math.max(...xs)+6&&z0>=Math.min(...zs)-6&&z1<=Math.max(...zs)+6);
  for(const g of [walls,roof]){
    for(const name of ['position','normal','color','aFacade','aSurface'])assert.ok(g.getAttribute(name),name);
    assert.equal(g.getAttribute('aFacade').itemSize,4);assert.equal(g.getAttribute('aSurface').itemSize,3);
    assert.equal(g.getAttribute('aFacade').count,g.getAttribute('position').count);
    assert.equal(g.getAttribute('aSurface').count,g.getAttribute('position').count);
  }
});

test('flat roof gets a parapet and apartments get a precast or brick surface',()=>{
  const feature=house(rectangle(24,14),{building:'apartments','building:levels':'4'},77);
  const built=buildBuildingGeometry(feature,12.8,seeded(5));
  assert.equal(built.info.roofShape,'flat');
  assert.ok(built.info.roofRise>.4&&built.info.roofRise<.7);
  assert.ok([SURFACE.brick,SURFACE.panel].includes(built.info.wallSurface));
  assert.equal(built.info.levels,4);
});

test('OSM roof and wall colours are used only when valid',()=>{
  const valid=buildBuildingGeometry(house(rectangle(10,6),{building:'house','building:colour':'#336699','roof:colour':'red'}),6.4,seeded(2));
  const invalid=buildBuildingGeometry(house(rectangle(10,6),{building:'house','building:colour':'red, grey','roof:colour':'nonsense'}),6.4,seeded(2));
  const wall=g=>[g.walls.getAttribute('color').getX(0),g.walls.getAttribute('color').getY(0),g.walls.getAttribute('color').getZ(0)];
  const blue=new THREE.Color('#336699');
  assert.ok(Math.abs(wall(valid)[2]/wall(valid)[0]-blue.b/blue.r)<.05);
  assert.ok(invalid.walls.getAttribute('color').count>0);
});

test('every building in the expanded OSM snapshot gets finite, budgeted geometry',async()=>{
  const data=JSON.parse(await readFile(new URL('../public/data/high-park-expanded.osm.json',import.meta.url)));
  const features=data.features.filter(f=>f.kind==='building');
  assert.ok(features.length>700);
  const shapes=new Map();let triangles=0;
  for(const f of features){
    const built=buildBuildingGeometry(f,buildingHeight(f.tags),seeded((Number(f.osmId)||1)%2147483647+7));
    assert.ok(built,'building '+f.osmId);
    for(const g of [built.walls,built.roof])for(const v of g.attributes.position.array)assert.ok(Number.isFinite(v));
    shapes.set(built.info.roofShape,(shapes.get(built.info.roofShape)??0)+1);
    triangles+=built.info.triangles;
    assert.ok(built.info.triangles<2500,'triangle budget for '+f.osmId);
  }
  assert.ok(triangles/features.length<240,'average triangles per building '+triangles/features.length);
  for(const kind of ['gable','hip','pyramid','flat'])assert.ok(shapes.get(kind)>0,kind);
});

test('facade buildings merge with foundations and boxes into a single batch mesh',()=>{
  const scene=new THREE.Scene(),batch=terrainBuildingBatches(scene);
  const facade=makeFacadeBuilding(house(rectangle(10,6)),6.4,1);
  const plain=new THREE.Group();plain.add(new THREE.Mesh(new THREE.BoxGeometry(4,3,4),new THREE.MeshLambertMaterial()));
  addBuildingFoundation(plain,[[0,0],[4,0],[4,4],[0,4]],{foundation:true,floor:2,bottom:-3});
  batch.add(facade,[0,0]);batch.add(plain,[1,1]);batch.attach();
  assert.equal(scene.children.length,1);
  const merged=scene.children[0].geometry;
  assert.ok(merged.getAttribute('aFacade')&&merged.getAttribute('aSurface'));
  assert.equal(merged.getAttribute('aFacade').count,merged.getAttribute('position').count);
  assert.ok(merged.getAttribute('aSurface').array.some(v=>v===SURFACE.stucco),'foundation carries the plinth surface');
  assert.ok(scene.children[0].material.customProgramCacheKey().startsWith('facade-v2|'));
});

test('facade shader exposes attributes and the quality switch',()=>{
  const material=applyFacadeShader(new THREE.MeshStandardMaterial({vertexColors:true}));
  const shader={uniforms:{},
    vertexShader:'#include <begin_vertex>',
    fragmentShader:'#include <color_fragment>\n#include <emissivemap_fragment>\n#include <metalnessmap_fragment>'};
  material.onBeforeCompile(shader,null);
  assert.match(shader.vertexShader,/attribute vec4 aFacade/);
  assert.match(shader.fragmentShader,/vFacade/);
  assert.match(shader.fragmentShader,/roughnessFactor=mix/);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\+=facadeGlow/);
  assert.equal(shader.uniforms.facadeDetail,facadeDetail);
  setFacadeDetail('low');assert.equal(facadeDetail.value,0);
  setFacadeDetail('balanced');assert.equal(facadeDetail.value,1);
  setFacadeDetail('high');assert.equal(facadeDetail.value,1);
});

test('roof overhang stays inside the review tolerance and heights depend on type when untagged',()=>{
  assert.ok(roofOverhang<=.25);
  assert.equal(buildingHeight({building:'garage'}),3.2);
  assert.equal(buildingHeight({building:'apartments'}),12.8);
  assert.equal(buildingHeight({building:'apartments','building:levels':'6'}),6*3.2);
  assert.equal(buildingHeight({building:'house'}),6.4);
  assert.equal(buildingHeight({building:'garage',height:'5'}),5);
});

test('windows, door and cornice are real geometry on house walls',()=>{
  const built=buildBuildingGeometry(house(rectangle(12,8),{building:'house','building:levels':'2'},9),6.4,seeded(11));
  const kinds=new Map();
  const surface=built.walls.getAttribute('aSurface');
  for(let i=0;i<surface.count;i++)kinds.set(surface.getX(i),(kinds.get(surface.getX(i))??0)+1);
  assert.ok(kinds.get(SURFACE.glass)>=6*4,'glass quads for windows');
  assert.ok(kinds.get(SURFACE.paint)>kinds.get(SURFACE.glass),'frames, sills, door and cornice');
  const garage=buildBuildingGeometry(house(rectangle(6,6),{building:'garage'},10),3.2,seeded(3));
  const gs=garage.walls.getAttribute('aSurface');
  for(let i=0;i<gs.count;i++)assert.notEqual(gs.getX(i),SURFACE.glass);
});
