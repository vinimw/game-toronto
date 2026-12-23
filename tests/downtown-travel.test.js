// Spec 0119: subway travel to and from the ten downtown stations (King, Queen, Dundas, College, Wellesley, Bloor–Yonge, Rosedale, Bay,
// Sherbourne, Castle Frank): ready, reachable from the rest of the network, a trip both ways with a tip in English, and a door.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metroRegistry,metroDestinations,metroPortalAt,portalAura,routeText} from '../src/metro.js';
import {subwayTrip} from '../src/subway-travel.js';

const city=JSON.parse(readFileSync(new URL('../public/data/toronto-city.osm.json',import.meta.url),'utf8'));
const NEW=['king','queen','dundas','college','wellesley','bloor-yonge','rosedale','bay','sherbourne','castle-frank'].map(n=>`${n}-station`);

test('the ten downtown stations are ready with a door, an arrival and a name',()=>{
  const stations=metroRegistry(city);
  for(const id of NEW){
    const s=stations.find(x=>x.id===id);
    assert.ok(s,`${id} is in the registry`);assert.ok(s.ready,`${id} sits in a playable sector`);
    assert.ok(s.name&&/^[\x20-\x7e–é]+$/.test(s.name),`${id} has an English name`);
    const sites=s.portals?.length?s.portals:[s];
    assert.ok(sites.length>=1);
    for(const p of sites)assert.equal(metroPortalAt([s],portalAura(p).center)?.id,id,`${id}: standing at its door opens the station`);
  }
});

test('every pair of stations (new, Union and High Park) is a trip both ways',()=>{
  const stations=metroRegistry(city),ids=[...NEW,'union-station','high-park-station'];
  for(const a of ids)for(const b of ids){
    if(a===b)continue;
    const trip=subwayTrip(a,b);
    assert.ok(trip,`${a} → ${b} has a route`);
    assert.ok(trip.stops.length>=2&&trip.tip&&routeText(a,b),`${a} → ${b} names its stops, route and tip`);
    assert.ok(!/[ãçõáéíóú]/i.test(trip.tip),`${b}'s tip is in English`);
  }
  for(const from of ids){
    const out=metroDestinations(stations,from,()=>true).filter(d=>d.available).map(d=>d.id);
    for(const id of NEW.filter(n=>n!==from))assert.ok(out.includes(id),`${id} can be picked from ${from}`);
  }
});

test('the travel screen only offers a downtown station she has reached on foot',()=>{
  const stations=metroRegistry(city);
  const some=metroDestinations(stations,'union-station',id=>id==='queen-station',{requireDiscovery:true});
  assert.equal(some.find(d=>d.id==='queen-station').available,true);
  assert.equal(some.find(d=>d.id==='king-station').available,false);
});
