import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {corridorWorld} from '../src/toronto-corridor.js';
import {torontoGround,setActiveGround} from '../src/toronto-ground.js';
import {normalizeRing,centroid} from '../src/building-shape.js';
import {buildUnionStation,colonnadeFrame,cutRing,headHouse,HEAD_HOUSE_DEPTH,LOGGIA_DEPTH} from '../src/union-station.js';
import {frontStreetPlan} from '../src/front-street.js';
import {createTraffic} from '../src/toronto-traffic.js';

// docs/specs/0113: Union Station's block builds without a freeze, the station stands on walls, and Front St has cars.
const read=async path=>JSON.parse(await readFile(new URL('../'+path,import.meta.url)));
const world=prepareTorontoCity(await read('public/data/toronto-city.osm.json'));
world.city.landmarks=await read('public/data/toronto-landmarks.json');
setActiveGround(torontoGround(await read('public/data/toronto-terrain.json'),world.city.terrainBox));
const data=await read('public/data/toronto-context/toronto_34_4.json');
const started=performance.now(),sector=corridorWorld(world,data),elapsed=performance.now()-started;
const station=sector.features.find(f=>f.osmId===world.city.corridor.unionBuilding);
const ring=normalizeRing(station.points);
const inside=([x,z],r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

test('the station sector is prepared without comparing every building to every landmark of the city',()=>{
  // It took 5.7 s, in one frame, with 2 000+ landmark outlines; about 20 ms with the box test (wide margin for slow machines).
  assert.ok(elapsed<1200,`${Math.round(elapsed)} ms`);
});

test('the head house stands behind the columns, open at the loggia, and the shed takes the rest of the outline',()=>{
  const columns=data.parts.filter(p=>p.part==='column').map(p=>centroid(normalizeRing(p.points)));
  const mid=centroid(columns),inner=centroid(ring),frame=colonnadeFrame(columns,[2*mid[0]-inner[0],2*mid[1]-inner[1]]);
  assert.ok(frame.n[1]<-.9,'the colonnade faces north, to Front St');
  const head=headHouse(ring,frame),shed=cutRing(ring,frame.depth,HEAD_HOUSE_DEPTH,false);
  assert.ok(inside(frame.at(0,LOGGIA_DEPTH+2),head),'wall behind the columns');
  assert.ok(!inside(frame.at(0,LOGGIA_DEPTH-2),head),'the loggia is open');
  assert.ok(inside(frame.at(0,HEAD_HOUSE_DEPTH+10),shed)&&!inside(frame.at(0,HEAD_HOUSE_DEPTH+10),head));
});

test('no piece of the station floats: the wall behind the colonnade reaches the ground',()=>{
  const built=buildUnionStation(sector,station,'high'),stone=built.root.getObjectByName('toronto:union-station-stone');
  const p=stone.geometry.attributes.position.array;let low=Infinity,high=-Infinity;
  // Wall triangles 5–7 m behind the columns, along the middle of the colonnade.
  const columns=data.parts.filter(q=>q.part==='column').map(q=>centroid(normalizeRing(q.points))),mid=centroid(columns),inner=centroid(ring);
  const frame=colonnadeFrame(columns,[2*mid[0]-inner[0],2*mid[1]-inner[1]]);
  for(let i=0;i<p.length;i+=9){const d=[0,3,6].map(k=>frame.depth([p[i+k],p[i+k+2]]));if(d.every(v=>Math.abs(v-LOGGIA_DEPTH)<.05))for(const k of [0,3,6]){low=Math.min(low,p[i+k+1]);high=Math.max(high,p[i+k+1]);}}
  assert.ok(high-low>16,`${low}–${high}`);
  built.dispose();
});

test('Front St: one lane each way, on the right, continuous, and cars keep moving past the station',()=>{
  const plan=frontStreetPlan();
  assert.deepEqual(plan.routes.map(r=>r.id),['front-east','front-west']);
  for(const r of plan.routes)for(let i=1;i<r.points.length;i++)assert.ok(Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])<.8,r.id+' jumps at '+i);
  const z=(r,x)=>r.points.reduce((b,p)=>Math.abs(p[0]-x)<Math.abs(b[0]-x)?p:b)[1],[east,west]=plan.routes;
  for(const x of [6250,6500,6700,6815,6930,7040])assert.ok(z(east,x)>z(west,x)+2,`eastbound is the south side at ${x}`);
  const traffic=createTraffic(plan,{maxCars:28,scatter:true});
  for(let i=0;i<600;i++)traffic.step(.1);
  assert.ok(traffic.cars.length>12&&traffic.cars.filter(c=>c.v>3).length>traffic.cars.length*.8);
});
