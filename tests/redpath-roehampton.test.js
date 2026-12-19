// Spec 0078 (revisão 4): Redpath Ave & Roehampton Ave — the building site, 150 Redpath's plaza, 177 Redpath's
// corner, and the owner-reported fixes to the driveways and the parking behind 150 Redpath.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {siteLayout,frontageLayout,cornerLayout,parkingLayout,parkedCars,redpathRoehamptonAnchors,inPoly} from '../src/redpath-roehampton.js';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  const site=landmarks.landmarks.find(l=>l.id==='redpath-roehampton');
  const body=async p=>read('public/'+data.sectors.find(s=>s.id===sectorOf(p)).context);
  return {landmarks,data,site,body};})();

test('the building site is a fenced landmark from its OSM outline, keeping its ground and the neighbours',async()=>{
  const {site,body}=await load();
  assert.equal(site.osmId,1422571402);assert.ok(!site.walkable);
  assert.deepEqual(site.refs.map(r=>r.osmId).sort(),[1024100992,1024100993,1024100994,1179807418,1464993560,1464993564,56495110].sort());
  const sector=await body([5740,-6330]);
  assert.ok(sector.plazas.some(p=>p.osmId===1422571402&&p.surface==='dirt'),'the site keeps its dirt');
  const tower=await body([5760,-6280]);
  assert.ok(tower.buildings.some(b=>b.osmId===210544441),'150 Redpath stays a sector building');
  const S=siteLayout(site);
  for(const p of [...S.tower.corners,S.crane.base,...S.office])assert.ok(inPoly(p,S.ring),'inside the site: '+p);
});

test('150 Redpath stands over an open plaza; the corner of 177 Redpath is paved',async()=>{
  const {site,body}=await load();
  const parts=(await body([5776,-6280])).parts.filter(p=>[1024100993,1024100994].includes(p.osmId));
  assert.equal(parts.length,2);for(const p of parts)assert.equal(p.minHeight,7);
  const F=frontageLayout(site);assert.ok(F.columns.length>=6&&F.sculptures.length===2&&F.planters.length===2);
  for(const s of F.sculptures)assert.ok(inPoly(s.at,F.plaza),'sculpture on the plaza');
  const C=cornerLayout(site);assert.equal(C.steps.length,6);
  const court=C.court;for(const p of C.plaza)assert.ok(!inPoly(p,court),'corner plaza clear of Acadian Court');
});

test('owner-reported fixes: one garage ramp, a narrow lane to the parking, the parking behind 150 Redpath',async()=>{
  const {body}=await load();
  const north=await body([5675,-6300]);
  assert.ok(!north.roads.some(r=>r.osmId===122453292),'the second ramp is gone');
  assert.ok(north.roads.some(r=>r.osmId===1571502618),'one ramp stays');
  const lane=(await body([5715,-6260])).roads.filter(r=>r.osmId===208293365);
  assert.ok(lane.length&&lane.every(r=>Number(r.width)<=3.5&&r.lanes==='1'));
  const end=lane.flatMap(r=>r.points).reduce((m,p)=>p[1]>m[1]?p:m);
  assert.ok(Math.hypot(end[0]-5724,end[1]+6236)<1,'the lane reaches the parking aisle');
  const lot=(await body([5730,-6238])).plazas.find(p=>p.osmId===-78001);
  assert.ok(lot&&lot.surface==='asphalt','the parking behind 150 Redpath');
});

test('LODs, collision and anchors',async()=>{
  const {landmarks,site}=await load();
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  const model=LANDMARK_MODELS['redpath-roehampton'];
  assert.ok(await size(model.near)<900e3&&await size(model.far)<20e3);
  const obstacles=landmarkObstacles(landmarks).filter(o=>o.landmark==='redpath-roehampton');
  assert.ok(obstacles.some(o=>o.id==='landmark:redpath-roehampton'),'the hoarding is solid');
  assert.ok(obstacles.filter(o=>o.id.includes(':parked-car-')).length===parkedCars().length,'parked cars are solid');
  assert.ok(obstacles.filter(o=>o.id.includes(':column-')).length>=6);
  const anchors=redpathRoehamptonAnchors(site);
  assert.deepEqual(anchors.map(a=>a.id),['redpath-roehampton:site-gate','redpath-roehampton:150-redpath-plaza','redpath-roehampton:177-redpath-corner']);
  const all=landmarkObstacles(landmarks);
  for(const a of anchors){assert.equal(a.content,'pending');
    assert.ok(all.every(o=>!inPoly(a.position,o.points)),a.id+' stands outside every obstacle');}
});

test('revisão 5: parking with stalls and cars, real trees only, Untitled Toronto built',async()=>{
  const {data,site,body}=await load();
  const court=(await body([5730,-6238])).plazas.find(p=>p.osmId===-78001);
  const lots=[...(await body([5710,-6205])).plazas,...(await body([5710,-6195])).plazas].filter(p=>p.osmId===122453377);
  assert.ok(court&&lots.length===2,'the Eglinton lot spans two sectors');assert.ok(!inPoly([5695,-6235],court.points),'the lawn south of The Radley is not paved');
  const K=parkingLayout();assert.equal(parkedCars().length,K.stalls.filter(s=>s.car).length);assert.ok(K.stalls.length>=20&&K.stalls.filter(s=>s.car).length>=12&&K.lines.length>=K.stalls.length);
  for(const s of K.stalls)assert.ok([court,...lots].some(p=>inPoly(s.c,p.points)),'stall on a parking: '+s.c);
  const S=siteLayout(site),near=(t,r)=>r.some((p,i)=>{const q=r[(i+1)%r.length],dx=q[0]-p[0],dz=q[1]-p[1],k=Math.max(0,Math.min(1,((t.x-p[0])*dx+(t.z-p[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]+dx*k-t.x,p[1]+dz*k-t.z)<2.5;});
  const trees=(await body([5740,-6330])).trees;
  assert.ok(trees.every(t=>t.source!=='toronto'||!(inPoly([t.x,t.z],S.ring)||near(t,S.ring))),'no street tree on the hoarding line');
  assert.ok(trees.some(t=>t.id==='owner-0')&&trees.some(t=>t.id==='owner-1'),'the corner trees are sector trees');
  const north=await body([5790,-6560]);
  assert.ok(!north.plazas.some(p=>p.osmId===1422572229),'no construction dirt at Untitled Toronto');
  assert.ok(north.buildings.some(b=>b.osmId===-78002));
  const parts=(await body([5800,-6540])).parts.concat(north.parts).filter(p=>[-78003,-78004].includes(p.osmId));
  assert.deepEqual([...new Set(parts.map(p=>p.levels))].sort((a,b)=>a-b),[26,37]);
});

test('revisão 6: crossings instead of continuous sidewalks, and the passages that do not exist are gone',async()=>{
  const {body}=await load();
  const ids=async(p,k)=>(await body(p))[k].map(w=>w.osmId);
  assert.ok(!(await ids([5675,-6275],'roads')).includes(167925771),'the Bing loop on the lawn north of Roehampton');
  assert.ok(!(await ids([5740,-6200],'walks')).includes(798778855),'the footpath between the Eglinton lot and Eglinton');
  const aisle=(await body([5730,-6238])).roads.filter(r=>r.osmId===208295496);
  assert.ok(aisle.length&&aisle.every(r=>r.points.every(p=>p[1]<-6234)),'the aisle stops at the court');
  const crossings=(await body([5845,-6518])).walks.filter(w=>w.footway==='crossing'&&w.osmId<0);
  assert.ok(crossings.length&&crossings.every(c=>c['crossing:markings']==='ladder'),'the footway that ended mid-street is a marked crossing');
  const stub=(await body([5845,-6518])).walks.find(w=>w.osmId===215344194);
  const road=(await body([5845,-6518])).roads.find(r=>r.osmId===42965244);
  assert.ok(stub&&road,'the footway and the street exist');
  const end=stub.points.at(-1);
  const d=Math.min(...road.points.slice(1).map((q,i)=>{const p=road.points[i],dx=q[0]-p[0],dz=q[1]-p[1],t=Math.max(0,Math.min(1,((end[0]-p[0])*dx+(end[1]-p[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]+dx*t-end[0],p[1]+dz*t-end[1]);}));
  assert.ok(d>3,'the walk stops at the kerb, not on the street centre line: '+d);
});

test('revisão 7: the lidar excavation west of Redpath is filled to the street level',async()=>{
  const {GROUND_FILLS,fillPits}=await import('../src/toronto-ground.js');
  const w=20,h=20,data={zeroMeters:0,heightsCm:new Array(w*h).fill(5000)};
  for(let r=8;r<12;r++)for(let c=8;c<12;c++)data.heightsCm[r*w+c]=3700;
  const terrain={width:w,height:h,xAt:c=>5560+c*8,zAt:r=>-6460+r*8};
  fillPits(terrain,data,[{box:[5600,-6410,5660,-6370],plane:[5600,-6400,50,0,0]}]);
  assert.ok(data.heightsCm.every(v=>v>=4900),'no vertex stays 13 m under the rim');
  assert.ok(data.heightsCm[0]===5000,'ground outside the box is untouched');
  assert.ok(GROUND_FILLS.length>=1);
});
