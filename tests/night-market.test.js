// Spec 0215: the Lunar New Year night market on the lawn in front of the Stanley Barracks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MARKET_ORIGIN,toWorld,toLocal,sectorOf,PLAZA,inPlaza,POND,BRIDGE,PORTALS,BACKDROP,STALLS,STALL,BLOSSOMS,SIGNS,signRect,marketObstacles,marketPoint,marketAnchors} from '../src/night-market.js';
import {buildNightMarket} from '../src/night-market-build.js';
import {spawnPoint} from '../src/spawn-link.js';
import {pointInPolygon,nearSegment} from '../src/geo.js';

const file=path=>new URL('../'+path,import.meta.url);
const sector=JSON.parse(readFileSync(file('public/data/toronto-context/toronto_20_10.json'),'utf8'));
const SECTOR='toronto:20:10';
const corners=o=>{
  const c=Math.cos(o.yaw??0),s=Math.sin(o.yaw??0);
  if(o.radius!==undefined)return Array.from({length:8},(_,i)=>[o.x+Math.cos(i*Math.PI/4)*o.radius,o.z+Math.sin(i*Math.PI/4)*o.radius]);
  return [[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].map(([a,b])=>{const u=a*o.halfX,v=b*o.halfZ;return [o.x+u*c+v*s,o.z-u*s+v*c];});
};
const overlap=(a,b)=>corners(a).some(p=>pointInPolygon(p,corners(b).slice(0,4)))||corners(b).some(p=>pointInPolygon(p,corners(a).slice(0,4)));

test('the market sits in one sector, on the lawn in front of the Stanley Barracks',()=>{
  assert.equal(sectorOf(...MARKET_ORIGIN),SECTOR);
  const [x0,z0,x1,z1]=sector.bounds;
  for(const [u,v] of [[PLAZA.u0,PLAZA.v0],[PLAZA.u1,PLAZA.v0],[PLAZA.u1,PLAZA.v1],[PLAZA.u0,PLAZA.v1]]){
    const [x,z]=toWorld(u,v);assert.ok(x>x0&&x<x1&&z>z0&&z<z1,`the plaza corner (${u}, ${v}) leaves the sector`);
  }
  const barracks=sector.buildings.find(b=>b.tags?.name==='Stanley Barracks');
  assert.ok(barracks,'the Stanley Barracks is in the sector data');
  for(const p of barracks.points)assert.ok(!inPlaza(p[0],p[1],2),'the barracks stays out of the market ground');
  const [u,v]=toLocal(...MARKET_ORIGIN);assert.deepEqual([Math.round(u),Math.round(v)],[0,0]);
});

test('every piece with a body has its collision, in the sector, clear of the buildings and the street',()=>{
  const obstacles=marketObstacles();
  assert.ok(obstacles.length>=STALLS.length+BLOSSOMS.length+PORTALS.us.length*2);
  for(const o of obstacles)assert.equal(o.sector,SECTOR,o.id);
  assert.equal(new Set(obstacles.map(o=>o.id)).size,obstacles.length);
  const solid=[...sector.buildings.filter(b=>b.tags?.building!=='roof').map(b=>b.points)];
  for(const o of obstacles){
    for(const p of corners(o))for(const ring of solid)assert.ok(!pointInPolygon(p,ring),`${o.id} stands inside a building`);
    for(const road of sector.roads.filter(r=>r.highway!=='footway'))
      for(const p of corners(o).slice(0,4))assert.ok(!road.points.some((q,i)=>i&&nearSegment(p,road.points[i-1],q)<3),`${o.id} blocks the ${road.highway} way ${road.osmId}`);
  }
});

test('tents do not overlap each other, the pond, the backdrop, the portals or the trees',()=>{
  const obstacles=marketObstacles().filter(o=>o.kind==='wall'||o.kind==='furniture');
  for(let i=0;i<obstacles.length;i++)for(let j=i+1;j<obstacles.length;j++){
    assert.ok(!overlap(obstacles[i],obstacles[j]),`${obstacles[i].id} and ${obstacles[j].id} overlap`);
  }
  for(const s of STALLS){assert.ok(inPlaza(...toWorld(s.u,s.v)),`${s.id} is outside the plaza`);}
  for(const [u,v] of BLOSSOMS)assert.ok(inPlaza(...toWorld(u,v)));
});

test('she can walk in: the arrival is clear, on the axis, and looks at the garden',()=>{
  const p=marketPoint(),[u,v]=toLocal(...p.position);
  assert.ok(Math.abs(u)<.1&&v<STALLS[0].v&&v>PLAZA.v0-4);
  for(const o of marketObstacles())assert.ok(!corners({...o}).slice(0,4).some(c=>Math.hypot(c[0]-p.position[0],c[1]-p.position[1])<1.5),`${o.id} is on the arrival`);
  const spawn=spawnPoint({landmarks:[]},'night-market');
  assert.deepEqual(spawn?.position,p.position);
  // yaw 0 faces north (-z): she faces from the arrival towards the middle of the pond
  const [cx,cz]=toWorld(0,0),face=[-Math.sin(spawn.yaw),-Math.cos(spawn.yaw)],want=[cx-p.position[0],cz-p.position[1]],l=Math.hypot(...want);
  assert.ok(face[0]*want[0]/l+face[1]*want[1]/l>.99);
  assert.equal(marketAnchors().length,1);
});

test('the boards say what the stalls sell, in English, and each stall has one',()=>{
  assert.equal(new Set(SIGNS.map(s=>s.id)).size,SIGNS.length);
  for(const s of STALLS){assert.ok(signRect(s.sign),`${s.id} has no board`);assert.ok(['steam','cups','grill','trays','lanterns','fruit','toys'].includes(s.goods));}
  for(const s of SIGNS){assert.match(s.text,/^[A-Z0-9 &'.-]{3,26}$/,s.id);}
  assert.ok(SIGNS.some(s=>s.text==='WATERFRONT NIGHT MARKET'));
  const tiles=SIGNS.map(s=>signRect(s.id));
  for(const t of tiles)assert.ok(t.u0>=0&&t.u1<=1&&t.v0>=0&&t.v1<=1);
});

test('the layout keeps the pond, the bridge and the lantern field in the right order',()=>{
  assert.ok(BRIDGE.u0>=POND.u0+4&&BRIDGE.u1<=POND.u1-4,'the bridge stays well inside the pond');
  assert.ok(BRIDGE.v>POND.v0&&BRIDGE.v<POND.v1);
  assert.ok(BACKDROP.v>POND.v1+2,'the backdrop stands behind the pond');
  assert.ok(PORTALS.v>BACKDROP.v,'the portals reach past the backdrop');
  assert.ok(STALL.pitch>STALL.width+2,'room to walk between the tents of a row');
});

test('it builds only in its own sector and stays inside a triangle budget',()=>{
  assert.equal(buildNightMarket('toronto:19:10','high'),null);
  const high=buildNightMarket(SECTOR,'high'),low=buildNightMarket(SECTOR,'low');
  assert.ok(high&&low);
  assert.ok(high.triangles>20000&&high.triangles<85000,`${high.triangles} triangles at high`);
  assert.ok(low.triangles<high.triangles*.9,'low quality draws fewer pieces');
  assert.equal(high.obstacles.length,marketObstacles().length);
  assert.ok(high.root.children.some(c=>c.name==='toronto:night-market-halos'));
  high.dispose();low.dispose();
});
