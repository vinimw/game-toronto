import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {broadwayAnchors,broadwayEntrance,broadwayLayout,HEIGHTS} from '../src/broadway-117.js';
import {parkerAnchors} from '../src/the-parker.js';
import {torontoArrivals} from '../src/toronto-objectives.js';
import {landmarkOrigin} from '../src/landmark-frame.js';

// Spec 0079 (V13): Line 5 Condos at 117 Broadway Ave (north tower) with 127 Broadway Ave (south tower).
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const edgeDistance=([x,z],ring)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}));
const TOWERS=[1475933552,1475933553],TOWNHOUSES=[1475933554,1475933555,1475933556,1475933557],SITE=208292981;
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  return {landmarks,data,l:landmarks.landmarks.find(l=>l.id==='117-broadway'),parker:landmarks.landmarks.find(l=>l.id==='the-parker')};})();

test('117 Broadway Ave is a landmark from its OSM outline, with its twin tower, the townhouses and the finished site',async()=>{
  const {l,parker}=await load();
  assert.equal(l.osmId,1475933552);assert.equal(l.address,'117 Broadway Ave');assert.equal(l.name,'Line 5 Condos');
  assert.deepEqual(l.extras.map(e=>e.osmId).sort(),[...TOWERS.slice(1),...TOWNHOUSES,SITE].sort());
  // South of Broadway Ave, east of The Parker (Redpath & Broadway), the south tower behind it.
  const [x,z]=landmarkOrigin(l),[px,pz]=landmarkOrigin(parker),L=broadwayLayout(l);
  assert.ok(x>px+80&&x<px+160&&Math.abs(z-pz)<70,'east of The Parker along Broadway');
  assert.ok(L.broadway.normal[1]<-.9,'the Broadway front faces north');
  const south=L.south.reduce((m,p)=>[m[0]+p[0]/L.south.length,m[1]+p[1]/L.south.length],[0,0]);assert.ok(south[1]>z+30,'127 is south of 117');
  // Townhouses on the Broadway front, west to east; the tower plates inside the podiums.
  assert.equal(L.townhouses.length,4);assert.ok(L.townhouses.every((t,i)=>!i||t.s>L.townhouses[i-1].s));
  assert.ok(L.northTower.every(p=>inPoly(p,L.north))&&L.southTower.every(p=>inPoly(p,L.south)));
  assert.ok(HEIGHTS.north.top>=110&&HEIGHTS.north.top<=114,'UrbanToronto: 113.99 m maximum');
});

test('the generic sectors no longer draw the towers, the townhouses or the old site, nor trees inside the towers',async()=>{
  const {data,l}=await load();
  for(const s of ['toronto:28:-33','toronto:29:-33']){
    const body=await read('public/'+data.sectors.find(x=>x.id===s).context);
    const ids=new Set([...(body.buildings??[]),...(body.houses??[]),...(body.plazas??[])].map(b=>b.osmId));
    for(const id of [...TOWERS,...TOWNHOUSES,SITE])assert.ok(!ids.has(id),`${id} out of ${s}`);
    for(const t of body.trees??[])for(const id of TOWERS){const ring=(id===l.osmId?l.points:l.extras.find(e=>e.osmId===id).points).slice(0,-1);
      assert.ok(!inPoly([t.x,t.z],ring),`tree ${t.id} inside tower ${id}`);}
  }
  // The side yard's estimated trees are sector trees (the game's 3D trees), clear of the towers.
  const body=await read('public/'+data.sectors.find(x=>x.id==='toronto:29:-33').context);
  assert.ok(body.trees.filter(t=>t.source==='estimate'&&inPoly([t.x,t.z],l.extras.find(e=>e.osmId===SITE).points)).length>=5,'yard trees');
});

test('LODs: far silhouette and near model are registered, generated within budget and shipped to Pages',async()=>{
  const model=LANDMARK_MODELS['117-broadway'];
  assert.ok(model.far&&model.near&&model.nearRadius>=500);
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  assert.ok(await size(model.far)<20e3,'far silhouette is tiny');
  assert.ok(await size(model.near)<1.1e6,'near model under 1.1 MB');
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');assert.ok(pages.includes("'117-broadway'"));
});

test('collision: both towers and the townhouses are solid; planters and stoops too; the yard is open',async()=>{
  const {landmarks,l}=await load();
  const mine=landmarkObstacles(landmarks).filter(o=>o.landmark==='117-broadway');
  assert.ok(mine.some(o=>o.id==='landmark:117-broadway'&&inPoly(landmarkOrigin(l),o.points)),'north tower solid');
  for(const id of [TOWERS[1],...TOWNHOUSES])assert.ok(mine.some(o=>o.osmId===id),id+' solid');
  assert.ok(!mine.some(o=>o.osmId===SITE),'the yard is ground');
  assert.equal(mine.filter(o=>o.id.includes(':planter-')).length,2);assert.equal(mine.filter(o=>o.id.includes(':stoop-')).length,4);
});

test('anchors: stable ids, pending content, a spawn point; safe standing points outside every obstacle; the discovery at the lobby',async()=>{
  const {landmarks,l}=await load();
  const anchors=broadwayAnchors(l);
  assert.deepEqual(anchors.map(a=>a.id),['117-broadway:lobby','117-broadway:townhouses','117-broadway:across-broadway']);
  assert.equal(anchors.filter(a=>a.spawn).length,1);
  const obstacles=landmarkObstacles(landmarks);
  for(const a of anchors){
    assert.equal(a.content,'pending',a.id);assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles)if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);
  }
  const lobby=anchors[0],d=edgeDistance(lobby.position,l.points.slice(0,-1));assert.ok(d>1.5&&d<4,'lobby anchor in the forecourt');
  const e=broadwayEntrance(l).point;assert.ok(!inPoly(e,l.points.slice(0,-1))&&edgeDistance(e,l.points.slice(0,-1))<2);
  const arrival=torontoArrivals({landmarks}).find(a=>a.id==='117-broadway');
  assert.ok(arrival&&arrival.discovery&&arrival.arrivalRadius===7);assert.deepEqual(arrival.destination,e);
  assert.ok(!/[ãçéêíóõú]/i.test(arrival.reached),'English text');
});

test('on foot from the Eglinton arrival and from The Parker to 117 Broadway Ave and back, through playable sectors',async()=>{
  const {data,landmarks,l}=await load();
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
  const eglinton=data.corridorStations.find(s=>s.id==='eglinton-station'),[start]=nearest(eglinton.destination),fromEglinton=reach(start);
  const lobby=parkerAnchors(landmarks.landmarks).find(a=>a.id==='the-parker:lobby'),fromParker=reach(nearest(lobby.position)[0]);
  for(const a of broadwayAnchors(l)){
    assert.ok(playable.some(s=>s.id===sectorOf(a.position)),a.id+' in a playable sector');
    const [goal,d]=nearest(a.position);
    assert.ok(d<25,`${a.id} within 25 m of a street or walk node (${d.toFixed(1)} m)`);
    assert.ok(fromEglinton.has(goal),a.id+' connected to Eglinton on foot');
    assert.ok(fromParker.has(goal),a.id+' connected to The Parker on foot');
    assert.ok(reach(goal).has(start),a.id+' back to Eglinton');
  }
});
