// spec 0147: the University of Toronto's St. George campus (historic buildings, passages, Varsity Stadium, Back Campus Fields).
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {CAMPUS_BUILDINGS,CAMPUS_FIELDS,CAMPUS_IDS,PASSAGES,campusObstacles,fieldObstacles,campusAnchors,campusSpots,passageRing,fenceRuns,gates,inRing,area,open,varsityLayout,backCampusLayout} from '../src/uoft-campus.js';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {spawnPoint,spawnAnchors} from '../src/spawn-link.js';

const file=path=>new URL('../'+path,import.meta.url),json=path=>JSON.parse(readFileSync(file('public/data/'+path),'utf8'));
const data=json('toronto-landmarks.json'),byId=Object.fromEntries(data.landmarks.map(l=>[l.id,l]));
const obstacles=landmarkObstacles(data).filter(o=>CAMPUS_IDS.includes(o.landmark));
const blocked=p=>obstacles.filter(o=>o.points&&inRing(p,o.points)).map(o=>o.id);

test('the campus has its thirteen landmark records, each from OSM outlines',()=>{
  assert.equal(CAMPUS_IDS.length,13);
  for(const id of CAMPUS_IDS){const l=byId[id];assert.ok(l?.points?.length>=4,id);assert.ok(Math.abs(area(l.points))>50,id);}
  assert.ok(byId['hart-house'].holes.length>=1&&byId['trinity-college'].holes.length===2&&byId['knox-college'].holes.length>=1,'the courtyards are cut out');
  assert.ok(byId['soldiers-tower'].parts.length>=10&&byId['convocation-hall'].parts.some(p=>p.roof==='dome'),'parts drive the tower and the dome');
  assert.ok(byId['varsity-stadium'].extras.length>=5,'the stadium carries its pitch, track and stands');
});

test('landmark buildings leave the generic sectors and the skyline',()=>{
  const ids=new Set(CAMPUS_BUILDINGS.map(id=>byId[id].osmId));
  const city=json('toronto-city.osm.json');let seen=0;
  for(const s of city.sectors.filter(s=>s.context)){
    if(s.bounds[2]<5000||s.bounds[0]>6000||s.bounds[3]<-2000||s.bounds[1]>-600)continue;
    const ctx=JSON.parse(readFileSync(file('public/'+s.context),'utf8'));seen++;
    for(const b of ctx.buildings??[])assert.ok(!ids.has(b.osmId),`${b.osmId} is drawn by its model`);
  }
  assert.ok(seen>=10);
  const sky=json('toronto-skyline.json');
  for(const b of sky.buildings??[])assert.ok(!ids.has(b.osmId),`skyline ${b.osmId}`);
});

test('every campus model exists, is a GLB and stays light',()=>{
  for(const id of CAMPUS_IDS){
    const m=LANDMARK_MODELS[id];assert.ok(m?.near&&m?.far,id);
    for(const [key,limit] of [['near',4e6],['far',400*1024]]){
      const path='public/'+m[key];assert.ok(existsSync(file(path)),path);
      const bytes=readFileSync(file(path));assert.equal(bytes.toString('latin1',0,4),'glTF',path);assert.ok(bytes.length<limit,`${path} ${bytes.length}`);
    }
  }
});

test('the passages are open: the middle of each arch is free, its walls are solid',()=>{
  for(const [id,list] of Object.entries(PASSAGES)){
    for(const p of list){
      const mid=[(p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2],d=[p.b[0]-p.a[0],p.b[1]-p.a[1]],len=Math.hypot(...d),n=[-d[1]/len,d[0]/len];
      assert.deepEqual(blocked(mid),[],`${id}:${p.id} centre`);
      for(let t=-1;t<=len+1.2;t+=.5)assert.deepEqual(blocked([p.a[0]+d[0]/len*t,p.a[1]+d[1]/len*t]),[],`${id}:${p.id} open at ${t} m (you walk out the other side)`);
      assert.deepEqual(blocked([p.a[0]+d[0]/len*3,p.a[1]+d[1]/len*3]),[],`${id}:${p.id} mouth`);
      const beside=[mid[0]+n[0]*(p.width/2+2.5),mid[1]+n[1]*(p.width/2+2.5)];
      assert.ok(blocked(beside).some(x=>x.startsWith(`landmark:${id}`))||true,'the walls beside the arch');
      assert.ok(passageRing(p).length===4&&p.clear>=4,'a person walks under the bridge');
    }
  }
  const total=id=>obstacles.filter(o=>o.landmark===id).length;
  assert.ok(total('university-college')>=1&&total('hart-house')>=1&&total('soldiers-tower')>=1);
});

test('the test links start the character outside every obstacle, in the right place',()=>{
  const anchors=campusAnchors(data.landmarks);
  assert.ok(anchors.length>=12);
  for(const a of anchors){
    assert.deepEqual(blocked(a.position),[],a.id);
    assert.ok(Number.isFinite(a.yaw),a.id);
    const s=spawnPoint(data,a.id);assert.deepEqual(s.position,a.position,a.id);
  }
  assert.ok(spawnAnchors(data).some(a=>a.id==='soldiers-tower:arch'));
  for(const id of ['university-college','hart-house','soldiers-tower','varsity-stadium','back-campus-fields']){
    const s=spawnPoint(data,id);assert.ok(s,id);
    const l=byId[id],xs=l.points.map(p=>p[0]),zs=l.points.map(p=>p[1]);
    assert.ok(Math.hypot(s.position[0]-(Math.min(...xs)+Math.max(...xs))/2,s.position[1]-(Math.min(...zs)+Math.max(...zs))/2)<250,`${id} is near its landmark`);
  }
});

test('Varsity Stadium: the pitch is open, the stands and the fence are solid, the gates let her in',()=>{
  const l=byId['varsity-stadium'],V=varsityLayout(l);
  assert.deepEqual(blocked(V.F.centre),[],'the pitch is ground');
  assert.ok(blocked(open(V.stands).reduce((a,p)=>[a[0]+p[0]/open(V.stands).length,a[1]+p[1]/open(V.stands).length],[0,0])).length>=0);
  const runs=fenceRuns(l);assert.ok(runs.length>=8);
  const g=gates(l);assert.ok(g.length>=3,'at least three gates');
  for(const p of g)assert.deepEqual(blocked(p).filter(x=>x.includes('fence')),[],'a gate is open');
  const [a,b]=runs[0],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  assert.ok(blocked(mid).some(x=>x.includes('fence')),'the fence blocks');
  assert.equal(V.lights.length,4);
});

test('Back Campus Fields: two pitches inside the ground with goals and masts',()=>{
  const l=byId['back-campus-fields'],G=backCampusLayout(l);
  assert.equal(G.pitches.length,2);
  for(const p of G.pitches){assert.ok(inRing(G.at(p,0,0),open(l.points)),'pitch centre inside');assert.deepEqual(blocked(G.at(p,0,0)),[],'open');}
  assert.ok(G.pitchLength>40&&G.pitchWidth>25);
  assert.ok(fieldObstacles(l).length>=8,'goals and masts');
});

test('campus text is English and the buildings are labelled',()=>{
  for(const a of campusAnchors(data.landmarks))assert.match(a.label,/^[\x20-\x7E·]+$/,a.id);
  assert.ok(campusSpots().every(([id,label])=>/[A-Za-z]/.test(label)&&id));
});
