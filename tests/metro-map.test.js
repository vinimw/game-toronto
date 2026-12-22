import test from 'node:test';
import assert from 'node:assert/strict';
import {TTC_LINES} from '../src/ttc-network.js';
import {metroMarkup} from '../src/metro.js';
import {METRO_MAP_STATIONS,METRO_MAP_LINES,METRO_MAP_BOX} from '../src/metro-map.js';
import {nearSegment} from '../src/geo.js';

// Spec 0111: the subway travel map.
const station=id=>({id,ready:true});
const stops=html=>new Map([...html.matchAll(/<g class="(subway-stop[^"]*)" data-station="([^"]+)"([^>]*)>/g)].map(m=>[m[2],{kind:m[1],rest:m[3]}]));

test('every station of the game network is on the map once, on its line',()=>{
  const ids=METRO_MAP_STATIONS.map(s=>s.id);
  assert.equal(new Set(ids).size,ids.length);
  for(const line of Object.values(TTC_LINES))for(const id of line.stations){
    const s=METRO_MAP_STATIONS.find(s=>s.id===id);
    assert.ok(s,id+' is on the map');
    const points=METRO_MAP_LINES.find(l=>l.id===line.id).points;
    const at=[[s.x,s.y],...(s.also?[s.also]:[])];
    assert.ok(at.some(p=>points.some((b,i)=>i&&nearSegment(p,points[i-1],b)<2)),`${id} on line ${line.id}`);
  }
  const [x,y,width,height]=METRO_MAP_BOX;
  for(const s of METRO_MAP_STATIONS)assert.ok(s.x>x&&s.x<x+width&&s.y>y&&s.y<y+height,s.id);
});

test('only built stations can be chosen; the current one and the missing ones cannot',()=>{
  const built=['st-george-station','union-station','dufferin-station'].map(station);
  const map=stops(metroMarkup(built,'st-george-station',()=>false));
  assert.equal(map.size,METRO_MAP_STATIONS.length);
  assert.deepEqual([...map].filter(([,s])=>s.rest.includes('data-metro-go')).map(([id])=>id).sort(),['dufferin-station','union-station']);
  assert.match(map.get('st-george-station').kind,/current/);
  assert.match(map.get('union-station').rest,/Line 1 to Union/);
  assert.match(map.get('kipling-station').rest,/not in the game yet/);
});

test('with the on-foot setting, a station not reached yet is shown but cannot be chosen',()=>{
  const built=['st-george-station','union-station','dufferin-station'].map(station);
  const map=stops(metroMarkup(built,'st-george-station',id=>id==='union-station',{requireDiscovery:true}));
  assert.ok(map.get('union-station').rest.includes('data-metro-go'));
  assert.ok(!map.get('dufferin-station').rest.includes('data-metro-go'));
  assert.match(map.get('dufferin-station').rest,/not discovered yet/);
});
