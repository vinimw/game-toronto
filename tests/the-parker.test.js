import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {parkerAnchors,parkerEntrance,parkerFronts,parketteLayout} from '../src/the-parker.js';
import {torontoArrivals} from '../src/toronto-objectives.js';
import {landmarkOrigin} from '../src/landmark-frame.js';

// Spec 0078 (V12): The Parker (200 Redpath Ave) and Redpath Avenue Parkette (revisão 2).
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const segment=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
const edgeDistance=([x,z],ring)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}));
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  return {landmarks,data,parker:landmarks.landmarks.find(l=>l.id==='the-parker'),park:landmarks.landmarks.find(l=>l.id==='redpath-parkette')};})();

test('The Parker and its park are landmarks from their OSM outlines, with the tower parts',async()=>{
  const {parker,park}=await load();
  assert.equal(parker.osmId,1024709999);assert.equal(parker.address,'200 Redpath Ave');
  assert.deepEqual(parker.parts.map(p=>p.osmId).sort(),[1024709996,1024709997,1024709998]);
  assert.equal(Math.max(...parker.parts.map(p=>p.height??0)),123,'crown at 123 m (UrbanToronto: 123.13 m)');
  assert.equal(park.osmId,115224384);assert.equal(park.walkable,true);assert.equal(park.parts.length,0);
  assert.ok(park.paths.length>=3,'the parkette keeps its mapped paths');
  assert.ok(park.extras.some(e=>e.tags.leisure==='playground')&&park.features.some(f=>f.tags.playground==='structure'));
  // The Parker's lobby faces Redpath (east); the parkette is up Redpath Ave, north of Erskine Ave.
  const fr=parkerFronts(parker);
  assert.ok(fr.redpath.normal[0]>.9,'lobby front faces east');assert.ok(fr.broadway.normal[1]<-.9,'café front faces north');
  const [px,pz]=landmarkOrigin(park),[tx,tz]=landmarkOrigin(parker);
  assert.ok(pz<tz-150&&Math.hypot(px-tx,pz-tz)<300,'parkette north of the tower');
});

test('the generic sectors no longer draw the tower; the parkette keeps its lawn and gets trees; the NE corner is built (revisão 2)',async()=>{
  const {data}=await load();
  const body=async p=>read('public/'+data.sectors.find(s=>s.id===sectorOf(p)).context);
  const tower=await body([5712,-6450]);
  assert.ok(!(tower.buildings??[]).some(b=>b.osmId===1024709999),'tower out of the sector');
  // The owner: the NE corner of Redpath & Broadway is a building today, not the park OSM maps there.
  const corner=tower.buildings.find(b=>b.osmId===1555870758);assert.equal(corner?.tags.building,'apartments');
  assert.ok(!JSON.stringify(tower.greens).includes('1555870758'));
  const park=await body([5690,-6680]);
  assert.ok(park.greens.some(g=>g.osmId===115224384),'parkette lawn stays');
  const trees=park.trees.filter(t=>t.source==='estimate'&&t.id.startsWith('park-115224384-'));
  assert.ok(trees.length>=20,'a dense canopy ('+trees.length+')');
  // Off the mapped paths and out of the open lawn.
  const walks=park.walks.filter(w=>[105781344,105781345,105781350].includes(w.osmId));
  for(const t of trees){assert.ok(walks.every(w=>w.points.every((q,i)=>!i||segment([t.x,t.z],w.points[i-1],q)>=2.7)),t.id+' off the paths');
    assert.ok(Math.hypot(t.x-5702,t.z+6684)>=9,t.id+' out of the lawn');}
  // Park walks with no surface tag are drawn paved in Midtown.
  assert.ok(walks.length===3&&walks.every(w=>w.surface==='paved'));
});

test('LODs: far silhouette and near models are registered and generated within budget',async()=>{
  assert.ok(LANDMARK_MODELS['the-parker'].far&&LANDMARK_MODELS['the-parker'].near);
  assert.ok(LANDMARK_MODELS['the-parker'].nearRadius>=600,'near model from Yonge & Eglinton');
  assert.ok(LANDMARK_MODELS['redpath-parkette'].near&&!LANDMARK_MODELS['redpath-parkette'].far&&!LANDMARK_MODELS['broadway-park']);
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  assert.ok(await size(LANDMARK_MODELS['the-parker'].far)<20e3,'far silhouette is tiny');
  assert.ok(await size(LANDMARK_MODELS['the-parker'].near)<900e3);
  assert.ok(await size(LANDMARK_MODELS['redpath-parkette'].near)<200e3);
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');
  for(const id of ['the-parker','redpath-parkette'])assert.ok(pages.includes(`'${id}'`),id+' approved for Pages');
});

test('collision: the tower is solid; the parkette is ground with a solid play structure',async()=>{
  const {landmarks,parker,park}=await load();
  const obstacles=landmarkObstacles(landmarks);
  const tower=obstacles.find(o=>o.id.includes('the-parker'));assert.ok(tower,'tower obstacle');
  assert.ok(inPoly(landmarkOrigin(parker),tower.points));
  assert.ok(!obstacles.some(o=>o.id==='landmark:redpath-parkette'),'the park outline is not a wall');
  const play=obstacles.find(o=>o.id==='landmark:redpath-parkette:play-structure');assert.ok(play);
  const L=parketteLayout(park);assert.ok(inPoly([play.x,play.z],L.playground),'structure inside the playground');
  for(const q of L.lamps)assert.ok(inPoly(q,park.points.slice(0,-1)),'lamps inside the park');
});

test('anchors: stable ids, pending content, safe standing points outside every obstacle',async()=>{
  const {landmarks,parker}=await load();
  const anchors=parkerAnchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id),['the-parker:lobby','the-parker:cafe-corner','the-parker:broadway-view','redpath-parkette:entrance','redpath-parkette:playground','redpath-parkette:lawn']);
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

test('the lobby, the café corner and the parkette are reached on foot from the Eglinton arrival',async()=>{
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

test('the parkette anchors stand clear of its estimated trees (revisão 2)',async()=>{
  const {landmarks,data}=await load();
  for(const a of parkerAnchors(landmarks.landmarks).filter(a=>a.landmark==='redpath-parkette')){
    const body=await read('public/'+data.sectors.find(s=>s.id===sectorOf(a.position)).context);
    assert.ok(body.trees.every(t=>Math.hypot(t.x-a.position[0],t.z-a.position[1])>1.5),a.id+' clear of trees');
  }
});

test('at the 177 Redpath driveway the entrance path curves onto the sidewalk, which runs on straight (revisão 3)',async()=>{
  const {data}=await load();
  const body=await read('public/'+data.sectors.find(s=>s.id===sectorOf([5762,-6390])).context);
  const sidewalk=body.walks.find(w=>w.osmId===1179807418),entrance=body.walks.find(w=>w.osmId===205572912);
  assert.ok(sidewalk&&entrance);
  const end=entrance.points.at(-1),onSidewalk=Math.min(...sidewalk.points.slice(1).map((q,i)=>segment(end,sidewalk.points[i],q)));
  assert.ok(onSidewalk<.3,`the path meets the sidewalk (${onSidewalk.toFixed(2)} m)`);
  // A curve, not a kink: consecutive headings turn by less than 35°.
  const head=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),pts=entrance.points;
  for(let i=2;i<pts.length;i++){let t=Math.abs(head(pts[i-1],pts[i])-head(pts[i-2],pts[i-1]));if(t>Math.PI)t=Math.PI*2-t;assert.ok(t<.62,'smooth turn at '+i);}
  // Both ways are clear: no tree or building on the curve or on the sidewalk past the driveway.
  for(const p of [...pts,...sidewalk.points.slice(0,3)]){
    assert.ok(body.trees.every(t=>Math.hypot(t.x-p[0],t.z-p[1])>1),'no tree on the way at '+p);
    assert.ok(body.buildings.every(b=>!inPoly(p,b.points)),'no building on the way at '+p);
  }
});
