import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {line5Anchors,line5Entrance,towersOf,frontOf,entranceLayout,TOWERS} from '../src/line-5-condos.js';
import {parkerAnchors} from '../src/the-parker.js';
import {torontoArrivals} from '../src/toronto-objectives.js';

// Spec 0079 (V13): Line 5 Condos, 117 and 127 Broadway Ave (the owner's "122 Broadway Ave").
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const edgeDistance=([x,z],ring)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}));
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  return {landmarks,data,l5:landmarks.landmarks.find(l=>l.id==='line-5-condos'),parker:landmarks.landmarks.find(l=>l.id==='the-parker')};})();

test('Line 5 Condos is a landmark of two towers from their OSM footprints',async()=>{
  const {l5}=await load();
  assert.equal(l5.osmId,1475933552);assert.equal(l5.address,'117 Broadway Ave');
  assert.deepEqual(l5.extras.map(e=>e.osmId),[1475933553]);
  const towers=towersOf(l5);assert.deepEqual(towers.map(t=>t.address),['117 Broadway Ave','127 Broadway Ave']);
  assert.deepEqual(TOWERS.map(t=>t.height),[113.99,106.07]);
  // The towers touch but do not overlap; each fronts Broadway to the north.
  assert.ok(!towers[0].ring.some(p=>inPoly(p,towers[1].ring))&&!towers[1].ring.some(p=>inPoly(p,towers[0].ring)));
  for(const t of towers)assert.ok(frontOf(t).normal[1]<-.9,t.id+' fronts north (Broadway Ave)');
});

test('the generic sectors no longer draw the two towers; the rest of the block stays',async()=>{
  const {data}=await load();
  const sector=await read('public/'+data.sectors.find(s=>s.id===sectorOf([5840,-6480])).context);
  const ids=[...(sector.buildings??[]),...(sector.parts??[])].map(b=>b.osmId);
  assert.ok(!ids.includes(1475933552)&&!ids.includes(1475933553));
  assert.ok(sector.buildings.length>3,'neighbouring buildings stay');
});

test('LODs: far silhouette and near model are registered and within budget',async()=>{
  const m=LANDMARK_MODELS['line-5-condos'];assert.ok(m.far&&m.near);assert.ok(m.nearRadius>=500);
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  assert.ok(await size(m.far)<20e3,'far silhouette is tiny');assert.ok(await size(m.near)<900e3);
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');assert.ok(pages.includes("'line-5-condos'"));
});

test('collision: both towers are solid',async()=>{
  const {landmarks,l5}=await load();
  const obstacles=landmarkObstacles(landmarks).filter(o=>o.id.includes('line-5-condos'));
  assert.equal(obstacles.length,2);
  for(const t of towersOf(l5)){const c=t.ring.reduce((m,p)=>[m[0]+p[0]/t.ring.length,m[1]+p[1]/t.ring.length],[0,0]);
    assert.ok(obstacles.some(o=>inPoly(c,o.points)),t.id+' centre is solid');}
});

test('anchors: stable ids, pending content, a safe spawn at the entrance, clear of every obstacle',async()=>{
  const {landmarks,l5}=await load();
  const anchors=line5Anchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id),['line-5-condos:entrance','line-5-condos:broadway-view','line-5-condos:127-east']);
  const obstacles=landmarkObstacles(landmarks);
  for(const a of anchors){
    assert.equal(a.content,'pending',a.id);assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles)if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);
  }
  const e=line5Entrance(l5).point,ring=towersOf(l5)[0].ring;
  assert.ok(!inPoly(e,ring)&&edgeDistance(e,ring)<2,'discovery point just outside the lobby');
  const arrival=torontoArrivals({landmarks}).find(a=>a.id==='line-5-condos');
  assert.ok(arrival&&arrival.discovery&&arrival.arrivalRadius===7);assert.deepEqual(arrival.destination,e);
  assert.equal(entranceLayout(l5).court.length,4);
  // The Parker's own anchors are unchanged.
  assert.equal(parkerAnchors(landmarks.landmarks).length,6);
});

test('the lobby, the Broadway view and the 127 east side are reached on foot from the Eglinton arrival and from The Parker',async()=>{
  const {data,landmarks,parker}=await load();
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
  for(const a of line5Anchors(landmarks.landmarks)){
    assert.ok(playable.some(s=>s.id===sectorOf(a.position)),a.id+' in a playable sector');
    const [goal,d]=nearest(a.position);
    assert.ok(d<25,`${a.id} within 25 m of a street or walk (${d.toFixed(1)} m)`);
    assert.ok(fromStation.has(goal),a.id+' connected to Eglinton on foot');
    assert.ok(fromParker.has(goal),a.id+' connected to The Parker on foot (and back)');
  }
});
