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

test('she arrives on the sand by the water, facing the lake, and the way back is walkable',()=>{
  const walk=createWalkTest(world.features,world.bbox);
  const entry=regionManifest['woodbine-beach'].entries.boardwalk,portal=regionManifest['woodbine-beach'].portals[0];
  const at=g=>[(g.lon-WOODBINE_ORIGIN.lon)*111320*Math.cos(WOODBINE_ORIGIN.lat*Math.PI/180),-(g.lat-WOODBINE_ORIGIN.lat)*111320];
  const spawn=at(entry.geo),back=at(portal.geo);
  assert.ok(walk(...spawn),'arrival');assert.ok(walk(...back),'portal');
  assert.ok(world.features.some(f=>f.kind==='sand'&&pointInPolygon(spawn,f.points)),'on the sand');
  const lake=world.features.find(f=>f.name==='Lake Ontario');
  assert.ok(!pointInPolygon(spawn,lake.points));
  // Facing the lake: ahead of her there is water.
  const [dx,dz]=[-Math.sin(entry.yaw),-Math.cos(entry.yaw)];
  assert.ok(pointInPolygon([spawn[0]+dx*60,spawn[1]+dz*60],lake.points),'the water is a few steps ahead');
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

test('no tree stands on the boardwalk', async()=>{
  const {planTrees}=await import('../src/woodbine-art.js');
  const world=JSON.parse(readFileSync(new URL('../public/data/woodbine-beach.osm.json',import.meta.url),'utf8'));
  const walks=world.features.filter(f=>f.tags?.boardwalk==='yes');
  for(const t of planTrees(world,{spacing:8})){
    for(const f of walks)for(let i=1;i<f.points.length;i++){
      const [ax,az]=f.points[i-1],[bx,bz]=f.points[i],l2=(bx-ax)**2+(bz-az)**2||1;
      const u=Math.max(0,Math.min(1,((t.x-ax)*(bx-ax)+(t.z-az)*(bz-az))/l2));
      assert.ok(Math.hypot(t.x-(ax+u*(bx-ax)),t.z-(az+u*(bz-az)))>3.2,`tree ${t.id} on the boardwalk at ${t.x.toFixed(0)},${t.z.toFixed(0)}`);
    }
  }
});

test('the wet sand and foam bands follow the beach only, never cross the land to the lagoon',()=>{
  const world=JSON.parse(readFileSync(new URL('../public/data/woodbine-beach.osm.json',import.meta.url),'utf8'));
  for(const f of world.features.filter(f=>f.kind==='sand'&&['wet_sand','foam'].includes(f.tags?.surface))){
    const xs=f.points.map(p=>p[0]);
    assert.ok(Math.min(...xs)>100,`${f.tags.surface} band reaches x=${Math.min(...xs).toFixed(0)}`);
    for(let i=1;i<f.points.length;i++)assert.ok(Math.hypot(f.points[i][0]-f.points[i-1][0],f.points[i][1]-f.points[i-1][1])<80,`${f.tags.surface} band has a long straight cut`);
  }
});
