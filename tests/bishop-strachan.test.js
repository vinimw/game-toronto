import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {BSS_ID,schoolFrame,schoolObstacles,schoolAnchors,schoolArrival,schoolDressing,DRIVE,FIELD,COURTYARDS,NORTH_WING,PIERS} from '../src/bishop-strachan.js';
import {landmarkObstacles,LANDMARK_MODELS} from '../src/toronto-landmarks.js';
import {latLonToLocal,pointInPolygon,nearSegment} from '../src/geo.js';
import {spawnPoint} from '../src/spawn-link.js';
import {torontoArrivals} from '../src/toronto-objectives.js';

const root=new URL('../',import.meta.url),read=p=>JSON.parse(readFileSync(new URL(p,root)));
const data=read('public/data/toronto-landmarks.json'),l=data.landmarks.find(l=>l.id===BSS_ID);
const clear=(p,obstacles,r=.45)=>obstacles.every(o=>!pointInPolygon(p,o.points)&&o.points.every((a,i)=>nearSegment(p,a,o.points[(i+1)%o.points.length])>r));

test('the school keeps the archived OSM outline, courtyards, north wing, drive and field',()=>{
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('tools/data/toronto-forest-hill.osm-source.json.gz',root))));
  const nodes=new Map(raw.elements.filter(e=>e.type==='node').map(e=>[e.id,e])),way=raw.elements.find(e=>e.type==='way'&&e.id===43886053);
  assert.deepEqual(l.points,way.nodes.map(id=>{const n=nodes.get(id);return latLonToLocal(n.lat,n.lon,data.origin).map(x=>Math.round(x*100)/100);}));
  for(const id of [...COURTYARDS,NORTH_WING,FIELD])assert.ok(l.extras.some(e=>e.osmId===id),String(id));
  assert.ok(l.refs.some(r=>r.osmId===DRIVE));
  // The model's axes follow the mapped front: its long walls stay parallel to them.
  const F=schoolFrame(l),front=[l.points[65],l.points[66]].map(F.to);assert.ok(Math.abs(front[0][1]-front[1][1])<.3);
});

test('nothing of the school is drawn twice and both models are valid GLBs',()=>{
  const own=new Set([l.osmId,...l.extras.map(e=>e.osmId),...l.parts.map(p=>p.osmId)]);
  for(const file of readdirSync(new URL('public/data/toronto-context/',root))){const s=read('public/data/toronto-context/'+file);
    for(const k of ['buildings','parts','containers','greens'])for(const b of s[k]??[])assert.ok(!own.has(b.osmId),file+' '+b.osmId);}
  for(const d of ['near','far']){const f=new URL('public/'+LANDMARK_MODELS[BSS_ID][d],root),b=readFileSync(f);
    assert.equal(b.toString('ascii',0,4),'glTF');assert.ok(statSync(f).size<(d==='near'?3.4e6:6e5),d);}
});

test('the building is solid, and she can walk from the street through both gates to the door and the steps',()=>{
  const all=landmarkObstacles({landmarks:[l]}),F=schoolFrame(l);
  assert.ok(all.some(o=>o.osmId===l.osmId)&&all.some(o=>o.osmId===NORTH_WING));
  assert.equal(schoolObstacles(l).filter(o=>o.id.includes(':pier:')).length,PIERS.length);
  assert.ok(!clear(F.at(-3.9,3),all));
  const walk=(...line)=>line.slice(1).forEach((b,i)=>{const a=line[i];for(let t=0;t<=1;t+=.02){const uv=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];assert.ok(clear(F.at(...uv),all),`blocked at u,v ${uv.map(v=>v.toFixed(1))}`);}});
  walk([-31,43],[-31,33],[-26,17],[-15,8],[-3.9,8],[-3.9,11],[-6.4,14],[-6.4,20]); // west mouth, drive, door, steps
  walk([22.4,43],[22.4,33],[17,15],[-3.9,8]); // east mouth
});

test('spawn links, discovery and dressing',()=>{
  const all=landmarkObstacles({landmarks:[l]}),anchors=schoolAnchors(data.landmarks);
  assert.equal(anchors.length,4);
  for(const a of anchors)assert.ok(clear(a.position,all),a.id);
  assert.equal(spawnPoint(data,BSS_ID).id,'bishop-strachan:entrance');
  assert.ok(torontoArrivals({landmarks:data}).some(a=>a.id===BSS_ID&&a.discovery&&a.place));
  assert.ok(schoolArrival(data.landmarks).arrivalRadius>0);assert.equal(schoolArrival([]),null);
  assert.ok(schoolDressing(l).extras.every(e=>e.tags.barrier||e.tags.leisure));
});

test('the map tiles carry the landmark buildings',()=>{
  const detail=read('public/data/toronto-map-detail.json'),tiles=detail.tiles,p=l.points[0].map(v=>Math.round(v*10)/10);
  assert.ok(tiles.some(t=>t.layers.landmark.some(b=>b[0]===p[0]&&b[1]===p[1]&&b.length===l.points.length*2)));
  assert.equal(detail.landmarksSha256,createHash('sha256').update(readFileSync(new URL('public/data/toronto-landmarks.json',root))).digest('hex'),'Run npm run map:detail');
});
