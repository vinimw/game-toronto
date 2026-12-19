import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {parkerAnchors,parkerEntrance,parkerFronts,parkLayout} from '../src/the-parker.js';
import {torontoArrivals} from '../src/toronto-objectives.js';
import {landmarkOrigin} from '../src/landmark-frame.js';

// Spec 0078 (V12): The Parker (200 Redpath Ave) and the park at 100 Broadway Ave.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const edgeDistance=([x,z],ring)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}));
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  return {landmarks,data,parker:landmarks.landmarks.find(l=>l.id==='the-parker'),park:landmarks.landmarks.find(l=>l.id==='broadway-park')};})();

test('The Parker and its park are landmarks from their OSM outlines, with the tower parts',async()=>{
  const {parker,park}=await load();
  assert.equal(parker.osmId,1024709999);assert.equal(parker.address,'200 Redpath Ave');
  assert.deepEqual(parker.parts.map(p=>p.osmId).sort(),[1024709996,1024709997,1024709998]);
  assert.equal(Math.max(...parker.parts.map(p=>p.height??0)),123,'crown at 123 m (UrbanToronto: 123.13 m)');
  assert.equal(park.osmId,1555870758);assert.equal(park.walkable,true);assert.equal(park.parts.length,0);
  // The park is across Broadway, north-east of the tower; the lobby faces Redpath (east).
  const fr=parkerFronts(parker);
  assert.ok(fr.redpath.normal[0]>.9,'lobby front faces east');assert.ok(fr.broadway.normal[1]<-.9,'café front faces north');
  const [px,pz]=landmarkOrigin(park),[tx,tz]=landmarkOrigin(parker);
  assert.ok(px>tx&&pz<tz-30&&Math.hypot(px-tx,pz-tz)<90,'park across the corner');
});

test('the generic sectors no longer draw the tower or the park lawn',async()=>{
  const {data}=await load();
  for(const id of new Set([sectorOf([5712,-6450]),sectorOf([5750,-6510])])){
    const sector=data.sectors.find(s=>s.id===id);assert.equal(sector.status,'playable',id);
    const body=await read('public/'+sector.context);
    assert.ok(!(body.buildings??[]).some(b=>b.osmId===1024709999||b.id===1024709999),'tower out of '+id);
    assert.ok(!JSON.stringify(body.greens??[]).includes('1555870758'),'park lawn out of '+id);
  }
});

test('LODs: far silhouette and near models are registered and generated within budget',async()=>{
  assert.ok(LANDMARK_MODELS['the-parker'].far&&LANDMARK_MODELS['the-parker'].near);
  assert.ok(LANDMARK_MODELS['the-parker'].nearRadius>=600,'near model from Yonge & Eglinton');
  assert.ok(LANDMARK_MODELS['broadway-park'].near&&!LANDMARK_MODELS['broadway-park'].far);
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  assert.ok(await size(LANDMARK_MODELS['the-parker'].far)<20e3,'far silhouette is tiny');
  assert.ok(await size(LANDMARK_MODELS['the-parker'].near)<900e3);
  assert.ok(await size(LANDMARK_MODELS['broadway-park'].near)<400e3);
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');
  for(const id of ['the-parker','broadway-park'])assert.ok(pages.includes(`'${id}'`),id+' approved for Pages');
});

test('collision: the tower is solid, the park is ground with solid mounds and trunks',async()=>{
  const {landmarks,parker,park}=await load();
  const obstacles=landmarkObstacles(landmarks);
  const tower=obstacles.find(o=>o.id.includes('the-parker'));assert.ok(tower,'tower obstacle');
  assert.ok(!obstacles.some(o=>o.id==='landmark:broadway-park'),'the park outline is not a wall');
  const parkSolid=obstacles.filter(o=>o.landmark==='broadway-park');
  assert.ok(parkSolid.some(o=>o.kind==='planter')&&parkSolid.some(o=>o.kind==='tree'));
  const ring=park.points.slice(0,-1);
  for(const o of parkSolid)assert.ok(inPoly([o.x,o.z],ring),o.id+' inside the park');
  const L=parkLayout(park);assert.ok(inPoly(L.water.centre,ring),'water pad inside');
  for(const p of L.pebbles)assert.ok(inPoly(p.at,ring));
  // The tower obstacle is the building outline.
  assert.ok(inPoly(landmarkOrigin(parker),tower.points));
});

test('anchors: stable ids, pending content, safe standing points outside every obstacle',async()=>{
  const {landmarks,parker}=await load();
  const anchors=parkerAnchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id),['the-parker:lobby','the-parker:cafe-corner','the-parker:broadway-view','broadway-park:plaza','broadway-park:seat-wall']);
  const obstacles=landmarkObstacles(landmarks);
  for(const a of anchors){
    assert.equal(a.content,'pending',a.id);assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles)if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);
  }
  // The lobby anchor stands on the Redpath sidewalk, 1–4 m off the facade.
  const lobby=anchors[0],d=edgeDistance(lobby.position,parker.points.slice(0,-1));assert.ok(d>1&&d<4,'lobby anchor on the sidewalk');
  // Discovery: an arrival at the lobby door, just outside the outline.
  const e=parkerEntrance(parker).point;assert.ok(!inPoly(e,parker.points.slice(0,-1))&&edgeDistance(e,parker.points.slice(0,-1))<2);
  const arrival=torontoArrivals({landmarks}).find(a=>a.id==='the-parker');
  assert.ok(arrival&&arrival.discovery&&arrival.arrivalRadius===7);assert.deepEqual(arrival.destination,e);
});

test('the lobby, the café corner and the park are reached on foot from the Eglinton arrival',async()=>{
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
  const eglinton=data.corridorStations.find(s=>s.id==='eglinton-station');
  const [start]=nearest(eglinton.destination),seen=new Set([start]),queue=[start];
  while(queue.length){const k=queue.shift();for(const n of edges.get(k))if(!seen.has(n)){seen.add(n);queue.push(n);}}
  for(const a of parkerAnchors(landmarks.landmarks)){
    assert.ok(playable.some(s=>s.id===sectorOf(a.position)),a.id+' in a playable sector');
    const [goal,d]=nearest(a.position);
    assert.ok(d<25,`${a.id} within 25 m of a street or walk (${d.toFixed(1)} m)`);
    assert.ok(seen.has(goal),a.id+' connected to Eglinton on foot');
  }
});
