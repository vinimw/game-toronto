import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {eglintonWestAnchors,ecEntrance,kushiEntrance,ecLayout,libraryLayout,kushiLayout,ccLayout,LANDMARK_IDS,KUSHI_POINT,inPoly} from '../src/eglinton-west.js';
import {line5Anchors} from '../src/line-5-condos.js';
import {parkerAnchors} from '../src/the-parker.js';
import {torontoArrivals} from '../src/toronto-objectives.js';
import {regradeStreets} from '../src/toronto-ground.js';

// Spec 0080 (V13.1): EC Toronto, the Northern District Library and Sake Bar Kushi on the Eglinton West corridor.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const edgeDistance=([x,z],ring)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}));
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  const by=id=>landmarks.landmarks.find(l=>l.id===id);
  return {landmarks,data,ec:by('ec-toronto'),lib:by('northern-district-library'),kushi:by('sake-bar-kushi')};})();

test('the three corridor landmarks come from their verified OSM outlines and addresses',async()=>{
  const {ec,lib,kushi}=await load();
  assert.equal(ec.osmId,78288184);assert.equal(ec.address,'124 Eglinton Ave W');assert.equal(ec.tags['building:levels'],'4');
  assert.equal(lib.osmId,56476847);assert.equal(lib.address,'40 Orchard View Blvd');
  assert.deepEqual(lib.parts.map(p=>p.osmId),[167925820],'the co-op tower above the library');
  assert.deepEqual(lib.entrances.map(e=>e.osmId),[1300861036]);
  assert.equal(kushi.osmId,104938638);assert.equal(kushi.address,'257 Eglinton Ave W');
  // Geography: EC Toronto on the north side of Eglinton (front facing south), Kushi on the south side (front facing
  // north), the library fronting Orchard View Blvd (south), east of EC and north of Eglinton; Kushi west of both.
  assert.ok(ecLayout(ec).normal[1]>.9);assert.ok(kushiLayout(kushi).normal[1]<-.9);assert.ok(libraryLayout(lib).front.normal[1]>.9);
  assert.ok(kushi.points[0][0]<ec.points[0][0]&&ec.points[0][0]<lib.points[0][0]);
  assert.ok(lib.points[0][1]<ec.points[0][1]-150,'the library is north of Eglinton Ave W');
  // Kushi is the storefront under its OSM point, between its neighbours.
  const K=kushiLayout(kushi),[t0,t1]=K.kushi;assert.ok(t1-t0>=9.5,'Kushi is a front of about 10 m');
  assert.ok(K.west[1]-K.west[0]>=4,'the light-grey neighbour (257) to the west');
  const along=(KUSHI_POINT[0]-K.front.a[0])*K.front.d[0]+(KUSHI_POINT[1]-K.front.a[1])*K.front.d[1];assert.ok(along>t0&&along<t1,'the OSM point is on the Kushi front');
});

test('revisão 1: the gym (North Toronto Memorial Community Centre) with its rooftop pool, fronting Eglinton',async()=>{
  const {landmarks}=await load(),cc=landmarks.landmarks.find(l=>l.id==='north-toronto-community-centre');
  assert.equal(cc.osmId,42474462);assert.equal(cc.address,'200 Eglinton Ave W');
  assert.deepEqual(cc.extras.map(e=>e.osmId),[121510308]);assert.deepEqual(cc.entrances.map(e=>e.osmId),[2065748023]);
  const C=ccLayout(cc);assert.ok(C.front.normal[1]>.9,'its long front faces Eglinton (south)');assert.ok(C.pool.every(p=>inPoly(p,cc.points.slice(0,-1))),'the pool is on its roof');
  const ground=await readFile(new URL('src/toronto-ground.js',root),'utf8');assert.ok(ground.includes('SMOOTH_ZONES'),'Eglinton West gets the smoother street profile');
});

test('the generic sectors no longer draw the landmark buildings; their neighbours stay',async()=>{
  const {data,ec,lib,kushi}=await load();
  for(const l of [ec,lib,kushi]){
    const c=l.points[0],sector=await read('public/'+data.sectors.find(s=>s.id===sectorOf(c)).context);
    const ids=[...(sector.buildings??[]),...(sector.parts??[])].map(b=>b.osmId);
    assert.ok(!ids.includes(l.osmId),l.id);assert.ok(sector.buildings.length>5,l.id+': neighbours stay');
    assert.equal(sector.playable,true,l.id+' in a playable sector');assert.equal(sector.midtown,true);
  }
  // The new Eglinton West strip carries its own buildings (the Kushi block was outside the V11 download).
  const strip=await read('public/'+data.sectors.find(s=>s.id==='toronto:23:-30').context);
  assert.ok(strip.buildings.some(b=>b.osmId===104937260),'the church at 256 Eglinton Ave W, across from Kushi');
});

test('LODs registered and within budget; Pages approves the files',async()=>{
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');
  for(const id of LANDMARK_IDS){const m=LANDMARK_MODELS[id];assert.ok(m?.near,id);assert.ok(await size(m.near)<450e3,id);assert.ok(pages.includes(`'${id}'`),id);}
  assert.ok(await size(LANDMARK_MODELS['northern-district-library'].far)<20e3);
});

test('collision: each landmark building is solid',async()=>{
  const {landmarks}=await load();
  for(const id of LANDMARK_IDS){const o=landmarkObstacles(landmarks).filter(o=>o.landmark===id||o.id===`landmark:${id}`);assert.equal(o.length,1,id);}
});

test('anchors: stable ids, pending content, safe points outside every landmark; discoveries at the doors',async()=>{
  const {landmarks,ec,kushi,data}=await load();
  const anchors=eglintonWestAnchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id),['ec-toronto:entrance','ec-toronto:eglinton-view','northern-district-library:entrance',
    'northern-district-library:orchard-view','sake-bar-kushi:entrance','sake-bar-kushi:eglinton-view','north-toronto-community-centre:entrance','north-toronto-community-centre:eglinton-front']);
  const obstacles=landmarkObstacles(landmarks);
  for(const a of anchors){
    assert.equal(a.content,'pending',a.id);assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles)if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);
    // and clear of the generic buildings of its sector
    const sector=await read('public/'+data.sectors.find(s=>s.id===sectorOf(a.position)).context);
    for(const b of sector.buildings)assert.ok(!inPoly(a.position,b.points),`${a.id} outside building ${b.osmId}`);
  }
  for(const [l,e] of [[ec,ecEntrance(ec).point],[kushi,kushiEntrance(kushi).point]]){
    const ring=l.points.slice(0,-1);assert.ok(!inPoly(e,ring)&&edgeDistance(e,ring)<2,l.id+' discovery just outside the door');}
  const arrivals=torontoArrivals({landmarks});
  for(const id of LANDMARK_IDS){const a=arrivals.find(a=>a.id===id);assert.ok(a?.discovery&&a.arrivalRadius===7,id);}
  assert.equal(arrivals.find(a=>a.id==='northern-district-library').destination.join(),landmarks.landmarks.find(l=>l.id==='northern-district-library').entrances[0].point.join());
  // The earlier Midtown anchors are unchanged.
  assert.equal(parkerAnchors(landmarks.landmarks).length,6);assert.equal(line5Anchors(landmarks.landmarks).length,3);
});

test('every anchor is reached on foot from the Eglinton arrival and from The Parker, and back',async()=>{
  const {data,landmarks}=await load();
  const playable=data.sectors.filter(s=>s.status==='playable');
  const key=([x,z])=>`${Math.round(x*10)}:${Math.round(z*10)}`,nodes=new Map(),edges=new Map();
  const add=p=>{const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,new Set());}return k;};
  for(const sector of playable){
    if(!sector.context)continue;const [,c,r]=sector.id.split(':').map(Number);if(c<20||r>-25)continue; // Midtown only
    const body=await read('public/'+sector.context);
    for(const way of [...body.roads??[],...body.walks??[]]){
      if(way.highway==='motorway'||way.access==='private')continue;
      for(let i=1;i<way.points.length;i++){const a=add(way.points[i-1]),b=add(way.points[i]);edges.get(a).add(b);edges.get(b).add(a);}
    }
  }
  const nearest=p=>{let best=null,d=Infinity;for(const [k,q] of nodes){const e=Math.hypot(q[0]-p[0],q[1]-p[1]);if(e<d){d=e;best=k;}}return [best,d];};
  const reach=start=>{const seen=new Set([start]),queue=[start];while(queue.length){const k=queue.shift();for(const n of edges.get(k))if(!seen.has(n)){seen.add(n);queue.push(n);}}return seen;};
  const eglinton=data.corridorStations.find(s=>s.id==='eglinton-station');
  const fromStation=reach(nearest(eglinton.destination)[0]),fromParker=reach(nearest(parkerAnchors(landmarks.landmarks)[0].position)[0]);
  for(const a of eglintonWestAnchors(landmarks.landmarks)){
    assert.ok(playable.some(s=>s.id===sectorOf(a.position)),a.id+' in a playable sector');
    const [goal,d]=nearest(a.position);
    assert.ok(d<25,`${a.id} within 25 m of a street or walk (${d.toFixed(1)} m)`);
    assert.ok(fromStation.has(goal),a.id+' connected to Eglinton on foot');
    assert.ok(fromParker.has(goal),a.id+' connected to The Parker on foot');
  }
});

test('test links: ?spawn=<anchor id> resolves to a safe anchor (a bare landmark id means its entrance)',async()=>{
  const {landmarks}=await load();
  const {spawnPoint,spawnAnchors}=await import('../src/spawn-link.js');
  for(const id of LANDMARK_IDS){const p=spawnPoint(landmarks,id);assert.equal(p.id,`${id}:entrance`);assert.ok(p.position.every(Number.isFinite)&&Number.isFinite(p.yaw));}
  assert.equal(spawnPoint(landmarks,'sake-bar-kushi:eglinton-view').id,'sake-bar-kushi:eglinton-view');
  assert.equal(spawnPoint(landmarks,'the-parker')?.landmark??spawnPoint(landmarks,'the-parker')?.id.split(':')[0],'the-parker');
  assert.equal(spawnPoint(landmarks,'nowhere'),null);assert.equal(spawnPoint(landmarks,''),null);
  assert.ok(new Set(spawnAnchors(landmarks).map(a=>a.id)).size===spawnAnchors(landmarks).length,'anchor ids are unique');
  const main=await readFile(new URL('src/main.js',root),'utf8');assert.ok(main.includes("spawnPoint(world.city?.landmarks,flags.get('spawn'))"));
});

test('revisão 2: in a smooth zone a street split into short ways gets one continuous grade, no step at the joins',()=>{
  // 41 × 9 cells of 8 m; the ground falls 5 m from west to east in two 2.5 m terraces (the HRDEM under Eglinton W).
  const width=41,height=9,heightsCm=Array.from({length:width*height},(_,k)=>{const c=k%width;return 10000+(c<20?250:0)+(c<10?250:0);});
  const data={heightsCm,zeroMeters:0};
  const terrain={width,height,xAt:c=>c*8,zAt:r=>r*8,at:(x,z)=>{const c=Math.min(width-2,Math.floor(x/8)),r=Math.min(height-2,Math.floor(z/8));const g=(i,j)=>heightsCm[j*width+i]/100;const u=x/8-c,v=z/8-r;return g(c,r)*(1-u)*(1-v)+g(c+1,r)*u*(1-v)+g(c,r+1)*(1-u)*v+g(c+1,r+1)*u*v;}};
  const ways=[[0,56],[56,104],[104,160],[160,216],[216,272],[272,320]].map(([a,b])=>({highway:'primary',points:[[a,32],[b,32]]}));
  regradeStreets(terrain,data,ways,null,{zones:[{box:[-10,-10,330,80],window:64,verge:16,walks:8}]});
  const row=heightsCm.slice(4*width,5*width),steps=row.slice(1).map((v,i)=>Math.abs(v-row[i]));
  assert.ok(Math.max(...steps)<=40,`no step over 0.4 m between 8 m cells (max ${Math.max(...steps)} cm)`);
  assert.ok(row[0]-row[width-1]>300,'the street still follows the ground down');
  const across=[3,5].map(r=>heightsCm[r*width+20]);
  assert.ok(across.every(v=>Math.abs(v-row[20])<=2),'no cross slope within the street and its walks');
});
