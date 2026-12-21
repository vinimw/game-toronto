import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BROADWAY_IDS,athleticsFrame,stadiumRing,athleticsInside,athleticsFence,broadwayAnchors} from '../src/broadway-campus.js';
import {landmarkObstacles,LANDMARK_MODELS} from '../src/toronto-landmarks.js';
import {latLonToLocal,pointInPolygon,nearSegment} from '../src/geo.js';
import {spawnPoint} from '../src/spawn-link.js';
import {torontoArrivals} from '../src/toronto-objectives.js';

const root=new URL('../',import.meta.url),read=p=>JSON.parse(readFileSync(new URL(p,root)));
const data=read('public/data/toronto-landmarks.json'),list=data.landmarks;
const campus=list.filter(l=>BROADWAY_IDS.includes(l.id));

test('Broadway landmarks preserve the archived OSM building and football-field outlines',()=>{
  assert.equal(campus.length,3);
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('tools/data/toronto-midtown.osm-source.json.gz',root))));
  const nodes=new Map(raw.elements.filter(e=>e.type==='node').map(e=>[e.id,e]));
  for(const l of campus){
    const way=raw.elements.find(e=>e.type==='way'&&e.id===l.osmId);
    assert.ok(way);
    assert.deepEqual(l.points,way.nodes.map(id=>{const n=nodes.get(id);return latLonToLocal(n.lat,n.lon,data.origin).map(x=>Math.round(x*100)/100);}));
  }
  const pitch=raw.elements.find(e=>e.type==='way'&&e.id===141532976);
  assert.equal(pitch.tags.sport,'canadian_football');
  assert.equal(pitch.tags.surface,'artificial_turf');
  const F=athleticsFrame(campus.find(l=>l.id==='ntci-athletics'));
  assert.ok(F.length>98&&F.length<101&&F.width>50&&F.width<53);
});

test('school and church are not duplicated as generic sector or skyline buildings; all LODs are small valid GLBs',()=>{
  const excluded=new Set(campus.filter(l=>!l.walkable).map(l=>l.osmId));
  for(const file of readdirSync(new URL('public/data/toronto-context/',root))){
    const sector=read('public/data/toronto-context/'+file);
    for(const k of ['buildings','parts','containers'])for(const b of sector[k]??[])assert.ok(!excluded.has(b.osmId),file+' '+b.osmId);
  }
  assert.ok(read('public/data/toronto-skyline.json').buildings.every(b=>!excluded.has(b.osmId)));
  for(const l of campus)for(const lod of ['near','far']){
    const path=LANDMARK_MODELS[l.id][lod],bytes=readFileSync(new URL('public/'+path,root));
    assert.equal(bytes.subarray(0,4).toString(),'glTF');
    assert.equal(bytes.readUInt32LE(4),2);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    assert.ok(statSync(new URL('public/'+path,root)).size<(lod==='far'?400e3:1500e3));
  }
});

test('field has two usable gates, a solid fence, no building obstacle, and anchors outside buildings',()=>{
  const field=campus.find(l=>l.id==='ntci-athletics'),F=athleticsFrame(field),obstacles=landmarkObstacles(data);
  assert.ok(field.walkable);assert.ok(athleticsInside(F.center,field));
  assert.ok(!athleticsInside([5419,-6398],field));
  assert.ok(stadiumRing(F).length>40&&athleticsFence(field).length>30);
  assert.ok(!obstacles.some(o=>o.landmark===field.id&&o.kind==='building'));
  for(const side of [-1,1]){
    const gate=F.at(0,side*72);
    assert.ok(!obstacles.filter(o=>o.landmark===field.id).some(o=>pointInPolygon(gate,o.points)||o.points.some((p,i)=>nearSegment(gate,p,o.points[(i+1)%o.points.length])<.6)));
  }
  for(const a of broadwayAnchors(list)){
    assert.equal(a.content,'pending');assert.ok(Number.isFinite(a.yaw));
    assert.ok(obstacles.every(o=>!o.points||!pointInPolygon(a.position,o.points)),a.id);
    assert.ok(spawnPoint(data,a.id));
    const sector=read('public/data/toronto-context/toronto_'+Math.floor(a.position[0]/200)+'_'+Math.floor(a.position[1]/200)+'.json');
    for(const b of sector.buildings??[])assert.ok(!pointInPolygon(a.position,b.points),a.id+' must not spawn inside generic building '+b.osmId);
  }
  for(const id of BROADWAY_IDS)assert.ok(torontoArrivals({landmarks:data}).some(a=>a.id===id&&a.discovery&&a.place));
});
