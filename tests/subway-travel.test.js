import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {GENERAL_TIP,STATION_TIPS,fitText,subwayTrip} from '../src/subway-travel.js';
import {metroRegistry} from '../src/metro.js';
import {TTC_LINES,TTC_NAMES} from '../src/ttc-network.js';

const file=path=>new URL('../'+path,import.meta.url);
const read=path=>readFileSync(file(path),'utf8');

test('a trip names both stations, every stop and the change of line',()=>{
  const trip=subwayTrip('high-park-station','union-station');
  assert.equal(trip.from.name,'High Park');
  assert.equal(trip.to.name,'Union');
  assert.equal(trip.color,TTC_LINES[1].color,'the sign has the colour of the line that arrives');
  assert.deepEqual(trip.transfers,['St George']);
  assert.equal(trip.stops.filter(stop=>stop.id==='st-george-station').length,1,'the transfer is one stop');
  assert.equal(trip.stops[0].at,0);
  assert.equal(trip.stops.at(-1).at,1);
  assert.deepEqual(trip.segments.map(segment=>segment.line),[2,1]);
  assert.equal(trip.segments[0].end,trip.stops.find(stop=>stop.transfer).at,'the colour changes at the transfer');
  assert.equal(trip.segments.at(-1).end,1);
});

test('a direct trip has no transfer, and the way back is another trip',()=>{
  const trip=subwayTrip('keele-station','dundas-west-station');
  assert.deepEqual(trip.transfers,[]);
  assert.equal(trip.stops.length,2);
  assert.equal(subwayTrip('dundas-west-station','keele-station').to.name,'Keele');
  assert.equal(subwayTrip('keele-station','keele-station'),null);
  assert.equal(subwayTrip('keele-station','nowhere-station'),null);
});

test('every playable station has its own picture and tip',()=>{
  const city=JSON.parse(read('public/data/toronto-city.osm.json')),approved=read('tools/check-pages-dist.mjs');
  const ids=['high-park-station','keele-station','dundas-west-station',...metroRegistry(city).map(station=>station.id)];
  let bytes=statSync(file('public/assets/subway/platform.webp')).size;
  assert.ok(bytes<200*1024,'platform: '+bytes);
  for(const id of new Set(ids)){
    assert.ok(TTC_NAMES[id],id);
    // A station added later falls back to the icon and the general tip until it gets its own.
    if(!STATION_TIPS[id])continue;
    assert.ok(approved.includes(`'${id.replace('-station','')}'`),id+' is approved for the site');
  }
  for(const [id,tip] of Object.entries(STATION_TIPS)){
    const path=file(`public/assets/subway/stations/${id}.webp`);
    assert.ok(existsSync(path),id);
    assert.ok(statSync(path).size<30*1024,id);
    assert.equal(tip.split('*').length%2,1,id);
  }
  assert.equal(GENERAL_TIP.split('*').length%2,1);
});

test('long names shrink to fit the sign',()=>{
  assert.equal(fitText('Union Station',15),1);
  assert.ok(fitText('St Clair West Station',15)<.75);
});

test('loops only touch transform and opacity, and the bar and the train follow the measured progress',()=>{
  const css=read('src/subway-travel.css'),main=read('src/main.js');
  for(const [,body] of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)/g))
    for(const [,property] of body.matchAll(/([\w-]+):/g))assert.ok(['transform','opacity'].includes(property),property);
  assert.match(css,/\.st-bar i \{[^}]*var\(--p, 0\)/);
  assert.match(css,/\.st-train \{[^}]*var\(--p, 0\)/);
  assert.match(css,/prefers-reduced-motion/);
  assert.match(main,/primeSurroundings\?\.\(to\.destination,\{report:subwayTravel\.report\}\)/);
});
