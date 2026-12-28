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

test('the Coca-Cola Coliseum is reached by the Union Station bus, from the subway and from the street next to it (spec 0216)',()=>{
  const coliseum=world.arrivals.find(a=>a.id==='coca-cola-coliseum'),at=p=>nav.plan(p,{id:coliseum.id,name:coliseum.name,destination:coliseum.destination});
  const fromStClair=at([3976,-3496]);
  assert.deepEqual(fromStClair.legs.map(l=>l.mode),['walk','metro','walk','bus','walk'],fromStClair.steps.join(' | '));
  assert.ok(fromStClair.steps.some(s=>/^Take the bus from Union Station to Coca-Cola Coliseum \(\$2\)/.test(s)));
  const fromUnion=at([6882,732]);
  assert.deepEqual(fromUnion.legs.map(l=>l.mode),['walk','bus','walk']);
  assert.ok(fromUnion.seconds<500,'about six minutes, not a 4.5 km walk: '+fromUnion.seconds);
  assert.equal(nav.plan([6882,732],{id:coliseum.id,name:coliseum.name,destination:coliseum.destination},{money:1}).mode,'walk','without the fare there is no bus');
});

test('a streetcar of St Clair is used to go along St Clair, and the subway still wins where it is quicker (spec 0216)',()=>{
  const station={name:'St Clair Station',destination:[5873.2,-3953.2]};
  const along=nav.plan([4364,-3600],{id:'x',...station}); // the 512's Spadina Rd stop, going east to its loop
  assert.ok(along.legs.some(l=>l.mode==='streetcar'),along.steps.join(' | '));
  const far=nav.plan([-20,-108],{id:'x',...station});
  assert.ok(far.legs.some(l=>l.mode==='metro'));
});

test('the islands have routes: between their places, from the city (by ferry) and back to the city (spec 0230)',()=>{
  const place=id=>world.arrivals.find(a=>a.id===id),go=(from,id)=>{const t=place(id);return nav.plan(from,{id:t.id,name:t.name,destination:t.destination});};
  const centre=[7259,3591];
  // The prints: on Centre Island, the route to the dock, and now to the places that had none.
  for(const id of ['centre-island-dock','centreville-maze','franklin-garden','centre-island-beach','hanlans-point-statue','wards-island-beach','gibraltar-point-lighthouse']){
    const r=go(centre,id);assert.ok(r.points&&r.mode==='walk',id+': '+r.steps[0]);assert.match(r.steps[0],/^Walk \d+ m to /);
  }
  const back=go(centre,'union-station');
  assert.ok(back.points,'a route from the island to the city');
  assert.match(back.steps[0],/Ferry Dock\.$/);assert.match(back.steps[1],/^Take the ferry back to the Jack Layton Ferry Terminal/);
  const out=go([6882,732],'wards-island-beach');
  assert.ok(out.steps.some(s=>/take the ferry to Ward's Island/.test(s)),out.steps.join(' | '));
  assert.match(out.steps.at(-1),/Ward's Beach/);
});

test('the memories on Centre Island (26 and 27) have routes from the city, by ferry, and on the island (spec 0232)',()=>{
  const targets=routeTargets(world);
  for(const id of ['memory:island','memory:beavertails']){
    const t=targets.get(id);assert.ok(t,id+' is an audit target');
    for(const from of [[-20,-108],[3976,-3496]]){
      const r=nav.plan(from,{id:t.id,name:t.name,destination:t.destination});
      assert.ok(r.points&&r.island,id+' from '+from+': '+r.steps[0]);
      assert.ok(r.steps.some(x=>/take the ferry to Centre Island/.test(x)),r.steps.join(' | '));assert.match(r.steps.at(-1),/^Then walk to /);
    }
    const near=nav.plan([7259,3591],{id:t.id,name:t.name,destination:t.destination});assert.ok(near.points&&near.mode==='walk',id);
  }
});

test('every memory, station and place is a target, the streetcar tip\'s St Clair Station included',()=>{
  const targets=routeTargets(world);
  assert.ok(targets.size>=100,'targets: '+targets.size);
  for(const id of ['memory:casa-loma','memory:coliseum','memory:no-frills','station:st-clair-west-station','arrival:casa-loma','objective:st-clair-station','memory:island','memory:beavertails'])assert.ok(targets.has(id),id);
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
