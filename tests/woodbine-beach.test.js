import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {SceneManager} from '../src/scene-manager.js';
import {regionManifest,WOODBINE_ORIGIN} from '../src/regions.js';
import {prepareWoodbineBeach} from '../src/map-loader.js';
import {buildWorld} from '../src/world.js';
import {createCharacter} from '../src/character.js';
import {createWalkTest} from '../src/movement.js';
import {nearestOnPath,pointInPolygon} from '../src/geo.js';
import {netPlan,volleyballNets} from '../src/beach-volleyball.js';
import {ttcRoute} from '../src/ttc-network.js';
import {REGION_STATIONS,metroDestinations,metroMarkup} from '../src/metro.js';

const data=JSON.parse(readFileSync(new URL('../public/data/woodbine-beach.osm.json',import.meta.url)));
const world=prepareWoodbineBeach(data);

test('the snapshot is OSM with its provenance, a lake, sand and a boardwalk',()=>{
  assert.equal(world.dataset,'woodbine-beach');
  assert.match(world.license,/ODbL/);
  for(const kind of ['water','sand','green','path','building'])assert.ok(world.features.some(f=>f.kind===kind),kind);
  assert.ok(world.features.some(f=>f.tags?.boardwalk==='yes'));
  assert.equal(world.features.find(f=>f.name==='Lake Ontario').kind,'water');
  assert.throws(()=>prepareWoodbineBeach({...data,dataset:'other'}));
});

test('she arrives on the boardwalk, facing the lake, and the way back is walkable',()=>{
  const walk=createWalkTest(world.features,world.bbox);
  const entry=regionManifest['woodbine-beach'].entries.boardwalk,portal=regionManifest['woodbine-beach'].portals[0];
  const at=g=>[(g.lon-WOODBINE_ORIGIN.lon)*111320*Math.cos(WOODBINE_ORIGIN.lat*Math.PI/180),-(g.lat-WOODBINE_ORIGIN.lat)*111320];
  const spawn=at(entry.geo),back=at(portal.geo);
  assert.ok(walk(...spawn),'arrival');assert.ok(walk(...back),'portal');
  const boardwalk=nearestOnPath(spawn,world.features,f=>f.tags?.boardwalk==='yes');
  assert.ok(boardwalk.dist<3,'on the boardwalk');
  const lake=world.features.find(f=>f.name==='Lake Ontario');
  assert.ok(!pointInPolygon(spawn,lake.points));
  // Facing the lake: ahead of her there is water.
  const [dx,dz]=[-Math.sin(entry.yaw),-Math.cos(entry.yaw)];
  assert.ok(pointInPolygon([spawn[0]+dx*400,spawn[1]+dz*400],lake.points),'the lake is ahead');
  assert.equal(portal.target.region,'toronto');
});

test('the lake blocks her and the beach does not',()=>{
  const walk=createWalkTest(world.features,world.bbox);
  const lake=world.features.find(f=>f.name==='Lake Ontario');
  const wet=[500,200];
  assert.ok(pointInPolygon(wet,lake.points));
  assert.equal(walk(...wet),false);
  const onBeach=[110,-20]; // in the bowl of the beach, between the boardwalk and the water
  assert.ok(world.features.some(f=>f.kind==='sand'&&f.name==='Woodbine Beach'&&pointInPolygon(onBeach,f.points)));
  assert.ok(walk(...onBeach),'she walks on the sand');
});

test('each beach volleyball court gets a net across its middle',()=>{
  const nets=volleyballNets(world.features);
  assert.ok(nets.length>50);
  for(const {ends,width} of nets)assert.ok(Math.abs(Math.hypot(ends[1][0]-ends[0][0],ends[1][1]-ends[0][1])-width)<1e-6);
  const court=[[0,0],[16,0],[16,8],[0,8],[0,0]],plan=netPlan(court);
  assert.ok(Math.abs(plan.ends[0][0]-8)<1e-6&&Math.abs(plan.ends[1][0]-8)<1e-6,'the net stands at the half-way line');
  assert.equal(netPlan([[0,0],[2,0],[2,2],[0,0]]),null);
});

test('the region builds, and she can leave by the subway portal',async()=>{
  const avatar=createCharacter(new THREE.Group());
  const manager=new SceneManager({manifest:regionManifest,loadRegion:async()=>world,buildScene:buildWorld,avatar});
  const prepared=manager.prepare('woodbine-beach','boardwalk',world);
  assert.equal(prepared.portals[0].arrivesAt,'broadview-station');
  assert.equal(world.environment,'woodbine-beach');
});

test('the subway takes her to Woodbine, and Woodbine is the way to the beach',()=>{
  const legs=ttcRoute('broadview-station','woodbine-station');
  assert.equal(legs.length,1);assert.equal(legs[0].line,2);
  assert.deepEqual(legs[0].stops.slice(-3),['greenwood-station','coxwell-station','woodbine-station']);
  assert.equal(ttcRoute('woodbine-station','union-station').at(-1).to,'union-station');
  const destinations=metroDestinations(REGION_STATIONS,'broadview-station',()=>false,{requireDiscovery:true});
  assert.equal(destinations[0].available,true,'a station of another region is open even before she has walked there');
  assert.deepEqual(REGION_STATIONS[0].region,{id:'woodbine-beach',entry:'boardwalk'});
  assert.ok(regionManifest[REGION_STATIONS[0].region.id].entries[REGION_STATIONS[0].region.entry]);
  assert.match(metroMarkup(REGION_STATIONS,'broadview-station',()=>false),/data-metro-go="woodbine-station"/);
});

test('the trip screen says Woodbine Beach in English',async()=>{
  const {subwayTrip}=await import('../src/subway-travel.js');
  const trip=subwayTrip('broadview-station','woodbine-station',{});
  assert.equal(trip.to.name,'Woodbine');
  assert.match(trip.tip,/Woodbine Beach/);
});
