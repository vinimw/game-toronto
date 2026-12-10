import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createWalkTest} from '../src/movement.js';
import {SceneManager} from '../src/scene-manager.js';
import {regionManifest,GATE_AURA} from '../src/regions.js';
import {nearSegment} from '../src/geo.js';
import {pathWidth} from '../src/visual-settings.js';
import {createForestPlacements} from '../src/park-forest.js';
import {entranceGateBlocks,entranceTrees} from '../src/north-entrance-art.js';
import {prepareTorontoCity,corridorPolyline} from '../src/toronto-city.js';
import {parkEdgeTrees,parkEdgeObstacles,selectEdgeTrees,validParkEdge,EDGE_VARIANTS} from '../src/toronto-park-edge.js';
import {parkSign,parkBed,parkSignObstacles,toWorld} from '../src/toronto-park-sign.js';

// docs/specs/0016: High Park seen from the Toronto scene uses the park's own trees.
const read=path=>readFile(new URL('../'+path,import.meta.url));
async function load(){
  const [edgeBytes,cityBytes,parkBytes]=await Promise.all(['public/data/toronto-park-edge.json',
    'public/data/toronto-city.osm.json','public/data/high-park-expanded.osm.json'].map(read));
  const edge=JSON.parse(edgeBytes),world=prepareTorontoCity(JSON.parse(cityBytes));
  return {edge,world,parkBytes,park:JSON.parse(parkBytes)};
}

test('the park edge is the park\'s own tree layout, from the current expanded data',async()=>{
  const {edge,parkBytes,park,world}=await load();
  assert.ok(validParkEdge(edge));
  assert.deepEqual(edge.origin,world.origin);
  assert.equal(edge.source.sha256,createHash('sha256').update(parkBytes).digest('hex'),'rebuild with tools/build_toronto_park_edge.mjs');
  assert.equal(edge.source.osmSourceSha256,park.sourceSha256);
  const [a,b,c,d]=edge.band,round=value=>Math.round(value*100)/100;
  const expected=createForestPlacements(park).filter(t=>t.x>=a&&t.x<c&&t.z>=b&&t.z<d)
    .map(t=>[round(t.x),round(t.z),t.variant,round(t.scale),round(t.yaw),t.osmId??0]).sort((p,q)=>p[1]-q[1]||p[0]-q[0]);
  assert.deepEqual(edge.trees,expected);
  assert.ok(edge.trees.length>150,'a park, not a few trees: '+edge.trees.length);
  assert.ok(edge.trees.filter(tree=>tree[5]).length>80,'mostly mapped OSM trees');
});

test('edge trees keep off the scene streets; trunks are solid only inside the scene',async()=>{
  const {edge,world}=await load();
  const trees=parkEdgeTrees(edge,world.features);
  // The entrance trees come with the park's art. Two art-only ones stand where this scene draws
  // Bloor St W (−39, −124) and the Colborne Lodge Drive sidewalk (−5, −102), so they are left out.
  const entrance=trees.filter(tree=>tree.id.startsWith('north-tree:')).map(tree=>tree.id);
  assert.equal(entrance.length,entranceTrees.length-2);
  assert.ok(!entrance.includes('north-tree:6')&&!entrance.includes('north-tree:9'));
  assert.ok(trees.every(tree=>EDGE_VARIANTS[tree.variant]));
  for(const feature of world.features.filter(f=>f.kind==='path'))
    for(let i=1;i<feature.points.length;i++)for(const tree of trees)
      assert.ok(nearSegment([tree.x,tree.z],feature.points[i-1],feature.points[i])>1.5,`${tree.id} on ${feature.osmId}`);
  const obstacles=parkEdgeObstacles(trees,world.bbox);
  const [minX,minZ,maxX,maxZ]=world.bbox;
  assert.ok(obstacles.length>0);
  assert.ok(obstacles.every(o=>o.x>minX&&o.x<maxX&&o.z>minZ&&o.z<maxZ&&o.radius<1.1));
  assert.equal(new Set(obstacles.map(o=>o.id)).size,obstacles.length);
  // Mobile Low draws a nearer subset of the same trees.
  const low=selectEdgeTrees(trees,'low');
  assert.ok(low.length<trees.length&&low.every(tree=>trees.includes(tree)));
});

test('the HIGH PARK sign and its sister bed stand beside the gate, off every path',async()=>{
  const {edge,world}=await load();
  const obstacles=parkSignObstacles();
  assert.deepEqual(obstacles.map(o=>o.kind),['wall','rock','rock','rock']);
  const wall=obstacles[0];
  assert.equal(wall.halfX,parkSign.width/2);assert.equal(wall.halfZ,parkSign.depth/2);
  // Beside the gate, not on it: just outside the wing piers, west for the sign and east for the bed.
  const piers=entranceGateBlocks({...world,terrain:{at:()=>0}}).map(p=>p.points.reduce(([a,b],q)=>[a+q[0]/4,b+q[1]/4],[0,0]));
  const nearest=place=>Math.min(...piers.map(([x,z])=>Math.hypot(x-place.x,z-place.z)));
  assert.ok(nearest(parkSign)<8&&nearest(parkSign)>4,'sign beside the west wing '+nearest(parkSign));
  assert.ok(nearest(parkBed)<8&&nearest(parkBed)>4,'bed beside the east wing '+nearest(parkBed));
  assert.ok(parkSign.x<piers[0][0]&&parkBed.x>piers[3][0]);
  // The whole planted footprint (front carpet to back shrubs) keeps off every path of the scene.
  const footprint=place=>{const half=(place.width??4.6)/2+.9,points=[];
    for(let lx=-half;lx<=half;lx+=.5)for(let lz=-3.2;lz<=2.6;lz+=.5)points.push(toWorld(place,lx,lz));return points;};
  for(const place of [parkSign,parkBed])for(const point of footprint(place))
    for(const feature of world.features.filter(f=>f.kind==='path'))
      for(let i=1;i<feature.points.length;i++)
        assert.ok(nearSegment(point,feature.points[i-1],feature.points[i])>pathWidth(feature)/2,`planting on ${feature.osmId} at ${point}`);
  for(const tree of parkEdgeTrees(edge,world.features))for(const place of [parkSign,parkBed])
    assert.ok(Math.hypot(tree.x-place.x,tree.z-place.z)>5,'tree in the planting '+tree.id);
});

test('the gate → station route stays walkable with the edge trees and the sign',async()=>{
  const {edge,world}=await load();
  const solid=[...parkEdgeObstacles(parkEdgeTrees(edge,world.features),world.bbox),...parkSignObstacles()];
  const walk=createWalkTest([...world.features,...entranceGateBlocks({...world,terrain:{at:()=>0}})],world.bbox);
  const clear=([x,z])=>walk(x,z)&&solid.every(o=>o.radius!==undefined?Math.hypot(x-o.x,z-o.z)>o.radius+.3:
    Math.abs((x-o.x)*Math.cos(o.yaw)-(z-o.z)*Math.sin(o.yaw))>o.halfX+.3||Math.abs((x-o.x)*Math.sin(o.yaw)+(z-o.z)*Math.cos(o.yaw))>o.halfZ+.3);
  const line=corridorPolyline(world).slice(0,-1),blocked=[];
  for(let i=1;i<line.length;i++){
    const [a,b]=[line[i-1],line[i]],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.5);
    for(let j=0;j<=steps;j++){const p=[a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps];if(!clear(p))blocked.push(p);}
  }
  assert.deepEqual(blocked,[]);
  // The wall itself blocks.
  assert.equal(clear([parkSign.x,parkSign.z]),false);
});

test('the gate aura: touching the bluish veil in the arch offers the way into High Park',async()=>{
  const {world}=await load();
  const manager=new SceneManager({manifest:regionManifest,avatar:{root:new THREE.Object3D()},buildScene:()=>({}),loadRegion:async()=>world});
  const prepared=manager.prepare('toronto','start',world);
  const portal=prepared.portals.find(p=>p.id==='toronto:high-park-gate');
  assert.ok(portal.aura,'the real city enters through the aura');
  assert.deepEqual(portal.position.map(v=>+v.toFixed(2)),GATE_AURA.center);
  manager.active={portals:prepared.portals};
  const near=point=>manager.nearbyPortal(point)?.id??null;
  // Touching: on the veil and up to halfAcross either side, across the arch's width.
  assert.equal(near(GATE_AURA.center),'toronto:high-park-gate');
  const [cx,cz]=GATE_AURA.center,c=Math.cos(GATE_AURA.yaw),s=Math.sin(GATE_AURA.yaw);
  const local=(along,across)=>[cx+along*c+across*s,cz-along*s+across*c];
  assert.equal(near(local(4.5,1.2)),'toronto:high-park-gate');
  assert.equal(near(local(0,2.2)),null,'a step in front of the veil is not touching it');
  assert.equal(near(local(5.8,0)),null,'the pillar side is outside the arch');
  // The start and the arrival back from the park are outside the aura, so no prompt on arrival.
  assert.equal(near(prepared.spawn),null);
  const back=manager.prepare('toronto','high-park-gate',world);
  assert.equal(near(back.spawn),null);
  // The aura fills the arch between the two tall pillars, without touching them.
  const piers=entranceGateBlocks({...world,terrain:{at:()=>0}}).map(p=>p.points.reduce(([a,b],q)=>[a+q[0]/4,b+q[1]/4],[0,0]));
  assert.ok(Math.abs(Math.hypot(piers[1][0]-cx,piers[1][1]-cz)-Math.hypot(piers[2][0]-cx,piers[2][1]-cz))<.3,'centred in the arch');
  for(const pillar of [piers[1],piers[2]])assert.ok(Math.hypot(pillar[0]-cx,pillar[1]-cz)>GATE_AURA.halfAlong+.4);
});
