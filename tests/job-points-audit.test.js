// Spec 0183: every delivery point stands on walkable pavement (tools/audit-job-points.mjs): not in a building or against one, not on a subway
// entrance or a bus stop, not on the streetcar's right of way, not in the roadway. A new point in a bad place fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {auditJobPoints,problems,loadWorld,nearestValid} from '../tools/audit-job-points.mjs';
import {JOB_POINTS} from '../src/job-points.js';

test('no delivery point is inside a building, at a stop or entrance, or in the roadway',()=>{
  const bad=auditJobPoints().filter(r=>r.why.length).map(r=>`${r.point.id} ${JSON.stringify(r.at)}: ${r.why.join(', ')}`);
  assert.deepEqual(bad,[],'run node tools/audit-job-points.mjs --suggest for a nearby valid spot');
});

test('the audit does catch the bad spots it was written for',()=>{
  const world=loadWorld();
  assert.ok(problems(world,[6549.55,-1427.14]).includes('on a station entrance'),'Wellesley Station\'s door');
  assert.ok(problems(world,[6524,-1385]).includes('inside a building'),'a point in a Yonge Street building');
  const fix=nearestValid(world,[6524,-1385]);assert.ok(fix&&problems(world,fix.at).length===0,'and it finds a valid spot nearby');
  assert.ok(JOB_POINTS.length>=40);
});

test('every delivery route (pickup to drop-off, both ways) exists and never runs through a building',async()=>{
  const {auditJobRoutes}=await import('../tools/audit-job-points.mjs');
  const {bad,count}=auditJobRoutes();
  assert.ok(count>=150,'routes audited: '+count);
  assert.deepEqual(bad.map(b=>`${b.from} -> ${b.to}: ${b.why}`),[],'run node tools/audit-job-points.mjs --routes');
});

test('the planner leaves out the walks that go through a building, and the one on Hayden Street no longer cuts the block',async()=>{
  const {BLOCKED_OVERVIEW,BLOCKED_WAYS}=await import('../src/nav-blocked.js');
  assert.ok(BLOCKED_OVERVIEW.size>500,'blocked overview segments: '+BLOCKED_OVERVIEW.size);assert.ok(BLOCKED_WAYS.size>0);
  const {readFileSync}=await import('node:fs'),{createMapNavigation}=await import('../src/map-navigation.js');
  const read=p=>JSON.parse(readFileSync(new URL('../public/data/'+p,import.meta.url)));
  const city=read('toronto-city.osm.json'),overview=read('toronto-overview.json');
  const nav=createMapNavigation({bbox:city.bbox,features:city.features,city:{sectors:city.sectors,overview}},[]);
  const route=nav.plan([6410,-1919],{name:'Bloor-Yonge Station',destination:[6391.7,-2012.2]});
  assert.ok(route.points,'a route exists');
  const length=route.points.reduce((l,p,i)=>i?l+Math.hypot(p[0]-route.points[i-1][0],p[1]-route.points[i-1][1]):0,0);
  assert.ok(length>200,'it goes around the Xerox Centre (about 250 m), not straight through it (about 95 m): '+Math.round(length));
});
