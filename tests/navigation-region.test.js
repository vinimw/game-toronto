import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {highParkExitRoute,exitInstruction,regionRouteSteps} from '../src/navigation-region.js';
import {createMapNavigation} from '../src/map-navigation.js';import {CHERRY_BLOSSOMS_MEMORY} from '../src/cherry-blossoms-memory.js';import {ISLAND_MEMORY} from '../src/island-memory.js';
import {regionManifest} from '../src/regions.js';import {latLonToLocal} from '../src/geo.js';
const park=JSON.parse(readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url)));
const portal=regionManifest['high-park'].portals[0],portals=[{...portal,position:latLonToLocal(portal.geo.lat,portal.geo.lon,park.origin)}];
const original={id:'hint:island',name:'Toronto Island',destination:ISLAND_MEMORY,hint:true,objective:true};
test('outside hints/objectives use the mapped High Park exit, retaining mission identity and final label',()=>{
 const route=highParkExitRoute(original,{regionId:'high-park',portals});assert.equal(route.id,original.id);assert.equal(route.name,original.name);assert.equal(route.hint,true);assert.equal(route.regionExit,true);assert.equal(route.walkOnly,true);assert.deepEqual(route.destination,portals[0].position);assert.notEqual(route.destination,portals[0].position);assert.deepEqual(original.destination,ISLAND_MEMORY);assert.match(exitInstruction(route),/return to Toronto/);
});
test('local park goals and ordinary Toronto planning stay unchanged; an absent portal is never fabricated',()=>{
 assert.equal(highParkExitRoute(original,{regionId:'toronto',portals}),original);assert.equal(highParkExitRoute(original,{regionId:'high-park',destinationRegion:'high-park',portals}),original);assert.equal(highParkExitRoute(original,{regionId:'high-park',portals:[]}),original);
 const beach=highParkExitRoute({...original,name:'Woodbine Beach'},{regionId:'high-park',destinationRegion:'woodbine-beach',portals});assert.equal(beach.regionExit,true);
});
test('actual Cherry Hill trail connects to the exit instead of asking the park graph to reach Island',()=>{
 const planner=createMapNavigation(park,[]),exit=highParkExitRoute(original,{regionId:'high-park',portals});
 const bad=planner.plan(CHERRY_BLOSSOMS_MEMORY,original);assert.equal(bad.points,null);
 const good=planner.plan(CHERRY_BLOSSOMS_MEMORY,{...exit,name:exit.routeName});assert(good.points?.length>1);assert.match(good.steps[0],/High Park exit portal/);assert(good.points.every(([x,z])=>x>=park.bbox[0]&&x<=park.bbox[2]&&z>=park.bbox[1]&&z<=park.bbox[3]));
 const steps=regionRouteSteps(exit,good.steps);assert.match(steps.at(-1),/then continue to Toronto Island/);assert.equal(regionRouteSteps(original,good.steps),good.steps);
});
