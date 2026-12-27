// Spec 0199: the GPS on the real map data. Routes from points of the city to every memory, station and place the game sends the player to
// exist, end at the place, never run through a building and say what to do. The full run (about 15,000 routes): node tools/audit-routes.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditRoutes,routeTargets} from '../tools/audit-routes.mjs';
import {loadRouteWorld} from '../tools/route-world.mjs';
import {ROUTE_LINKS} from '../src/route-links.js';
import {loadWorld,near} from '../tools/audit-job-points.mjs';
import {pointInPolygon} from '../src/geo.js';

const world=loadRouteWorld(),nav=world.navigation();

test('the route to Casa Loma exists from St Clair Avenue West, where it used to fail (the door stood on a 13-node garden walk)',()=>{
  const casa=world.arrivals.find(a=>a.id==='casa-loma');
  const route=nav.plan([3976,-3496],{id:casa.id,name:casa.name,destination:casa.destination});
  assert.ok(route.points,'a route exists');
  assert.match(route.steps.at(-1),/Casa Loma/);
  const last=route.points.at(-2);
  assert.ok(Math.hypot(last[0]-casa.destination[0],last[1]-casa.destination[1])<=64);
});

test('every memory, station and place is a target, the streetcar tip\'s St Clair Station included',()=>{
  const targets=routeTargets(world);
  assert.ok(targets.size>=100,'targets: '+targets.size);
  for(const id of ['memory:casa-loma','memory:coliseum','memory:no-frills','station:st-clair-west-station','arrival:casa-loma','objective:st-clair-station'])assert.ok(targets.has(id),id);
});

test('routes from many points of the city reach every target, through no building',()=>{
  const first=world.stations.find(s=>s.id==='st-clair-west-station').destination;
  const {bad,count,metro}=auditRoutes({spread:3,places:false,extra:[['st-clair-west',first],['casa-start',[3976,-3496]]]});
  assert.ok(count>=500,'routes audited: '+count);
  assert.ok(metro>count/2,'far places go through the subway: '+metro+' of '+count);
  assert.deepEqual(bad.map(b=>`${b.from} ${JSON.stringify(b.at)} -> ${b.to}: ${b.why}`),[],'run node tools/audit-routes.mjs');
});

test('the extra walks (ROUTE_LINKS) never cross a building',()=>{
  const city=loadWorld();
  for(const link of ROUTE_LINKS){
    const buildings=near(city,link.points[0],{parts:false}).buildings;
    for(let i=1;i<link.points.length;i++){
      const a=link.points[i-1],b=link.points[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));
      for(let k=0;k<=steps;k++){
        const p=[a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps];
        assert.ok(!buildings.some(q=>pointInPolygon(p,q)),`${link.id} crosses a building at ${p.map(Math.round)}`);
      }
    }
  }
});

test('the open map has a "Nearest subway" button that routes to the closest station (also on a phone)',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(html,/id="map-nearest-metro"[^>]*>Nearest subway</);
  assert.match(main,/\$\('map-nearest-metro'\)\.addEventListener\('click'[^]*nearestMetroTarget[^]*selectMapTarget\(target\)/);
  assert.match(main,/walkOnly:true,metro:true/,'the route to the station is on foot');
  assert.match(main,/walkOnly:Boolean\(navigation\.target\.walkOnly\)/,'the planner is told');
  const css=readFileSync(new URL('../src/map-hud.css',import.meta.url),'utf8');
  assert.match(css,/map-heading[^}]*flex-wrap|flex-wrap: wrap/,'the heading wraps on a phone, so the button is never cut off');
});
