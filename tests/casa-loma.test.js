import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {CASA_LOMA_ID,CASA_LOMA_BOUNDS,CASA_LOMA_ROUTES,CASA_LOMA_CORNERS,castleParts,entranceLayout,casaLomaAnchors,casaLomaEntrance} from '../src/casa-loma.js';
import {parkwoodEntrance,homeEntry,PARKWOOD_ID} from '../src/parkwood.js';
import {torontoArrivals,TORONTO_ARRIVALS} from '../src/toronto-objectives.js';
import {spawnPoint,spawnAnchors} from '../src/spawn-link.js';
import {torontoGround} from '../src/toronto-ground.js';
import {dressingLayout,churchillAnchors} from '../src/park-dressing.js';
import {spadinaAnchors,spadinaEntrance} from '../src/spadina-house.js';
import {casaLomaCar} from '../src/casa-loma.js';
import {secondCupLayout,secondCupEntrance,secondCupAnchors} from '../src/second-cup.js';
import {loblawsLayout,loblawsAnchors} from '../src/loblaws.js';
import {STREET_LEVEL} from '../src/toronto-buildings.js';

// Spec 0085 (V15.02): 6 Parkwood Ave to Casa Loma (1 Austin Terrace), on foot by three verified public routes.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const segDist=([x,z],a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
const edgeDistance=(p,ring)=>Math.min(...ring.map((a,i)=>segDist(p,a,ring[(i+1)%ring.length])));
const segmentsCross=(a,b,c,d)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};
const lineDistance=(p,pts)=>Math.min(...pts.slice(1).map((q,i)=>segDist(p,pts[i],q)));
let cached;
const load=async()=>cached??=(async()=>{
  const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  const sectors=new Map();
  for(const s of data.sectors){const [,c,r]=s.id.split(':').map(Number);if(s.status==='playable'&&s.context&&c>=20&&c<=24&&r>=-20&&r<=-13)sectors.set(s.id,await read('public/'+s.context));}
  return {landmarks,data,sectors,l:landmarks.landmarks.find(l=>l.id===CASA_LOMA_ID),p:landmarks.landmarks.find(l=>l.id===PARKWOOD_ID)};
})();
// The walking network of the sectors: car roads (drawn with their sidewalks) and walks, joined at shared nodes.
function network(sectors,skip=()=>false){
  const key=([x,z])=>`${Math.round(x*10)}:${Math.round(z*10)}`,nodes=new Map(),edges=new Map();
  const add=p=>{const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,new Set());}return k;};
  for(const body of sectors.values())for(const way of [...body.roads??[],...body.walks??[]]){
    if(way.highway==='motorway'||way.access==='private'||way.access==='no')continue;
    for(let i=1;i<way.points.length;i++){if(skip(way.points[i-1],way.points[i],way))continue;const a=add(way.points[i-1]),b=add(way.points[i]);edges.get(a).add(b);edges.get(b).add(a);}
  }
  const nearest=p=>{let best=null,d=Infinity;for(const [k,q] of nodes){const dd=Math.hypot(q[0]-p[0],q[1]-p[1]);if(dd<d){d=dd;best=k;}}return [best,d];};
  const reach=start=>{const seen=new Set([start]),q=[start];while(q.length){const k=q.shift();for(const m of edges.get(k))if(!seen.has(m)){seen.add(m);q.push(m);}}return seen;};
  return {nearest,reach};
}

test('the corridor from Parkwood to Casa Loma is playable, with the new streets as axes and the district marked',async()=>{
  const {data,sectors}=await load();
  const status=Object.fromEntries(data.sectors.map(x=>[x.id,x.status]));
  for(const r of Object.values(CASA_LOMA_ROUTES))for(const p of r.points)assert.equal(status[sectorOf(p)],'playable',`${r.label}: ${p} is playable`);
  for(const name of ['Spadina Road','Austin Terrace','Walmer Road','Russell Hill Drive','Davenport Road'])assert.ok(data.corridor.axes.some(a=>a.name===name),`${name} is an axis`);
  for(const c of Object.values(CASA_LOMA_CORNERS))assert.ok(sectors.get(sectorOf(c.point))?.casaLoma,`${c.label} is in a casaLoma sector`);
  const [w,n,e,s]=CASA_LOMA_BOUNDS;assert.ok(w<4338&&e>4583&&n<-3594&&s>-2792,'the bounds hold every junction of the routes');
  // The neighbourhood's houses, trees and walks are there (mapped OSM houses, City street trees), not an empty tunnel.
  const near=[...sectors.entries()].filter(([id,b])=>b.casaLoma);
  const houses=near.flatMap(([,b])=>b.buildings??[]).length,trees=near.flatMap(([,b])=>b.trees??[]).length;
  assert.ok(houses>400,`${houses} buildings`);assert.ok(trees>800,`${trees} trees`);
});

test('every route follows the streets it names, junction by junction',async()=>{
  const {sectors}=await load();
  const ways=[...sectors.values()].flatMap(b=>[...b.roads??[],...b.walks??[]]);
  const named=name=>ways.filter(w=>w.name===name);
  for(const r of Object.values(CASA_LOMA_ROUTES)){
    for(const p of r.points){
      const d=Math.min(...r.via.flatMap(name=>named(name).map(w=>lineDistance(p,w.points))));
      assert.ok(d<25,`${r.label}: ${p} lies on ${r.via.join(' / ')} (${d.toFixed(1)} m)`);
    }
  }
  assert.ok(named('Baldwin Steps').some(w=>w.highway==='steps'),'the Baldwin Steps are a mapped stair in the sectors');
});

test('Casa Loma is a landmark from its OSM outline with its ~100 building parts; the stables and houses stay',async()=>{
  const {l,sectors}=await load();
  assert.equal(l.osmId,198471666);assert.equal(l.address,'1 Austin Terrace');assert.equal(l.name,'Casa Loma');
  const parts=castleParts(l);
  assert.ok(parts.length>=90,`${parts.length} parts`);
  assert.ok(Math.max(...parts.map(p=>p.top))>=35,'the towers rise to 35–37 m');
  assert.ok(parts.filter(p=>p.roof==='pyramidal'&&p.roofHeight).length>=6,'pyramidal tower roofs with their roof heights');
  assert.ok(parts.filter(p=>p.kind==='column').length>=7,'the porte-cochère and loggia columns');
  const ids=[...sectors.values()].flatMap(b=>(b.buildings??[]).map(x=>x.osmId));
  assert.ok(!ids.includes(198471666),'the sectors no longer draw it');
  assert.ok(ids.includes(198471670),'the stables (330 Walmer Rd) stay in the sectors');
  const E=entranceLayout(l);assert.ok(E.normal[1]<-.7,'the porte-cochère faces north, onto the forecourt off Austin Terrace');
});

test('LOD: near and far models are registered and shipped to Pages',async()=>{
  const m=LANDMARK_MODELS[CASA_LOMA_ID];assert.ok(m.near&&m.far&&m.nearRadius>=500);
  assert.ok((await stat(new URL('public/'+m.near,root))).size<3e6);
  assert.ok((await stat(new URL('public/'+m.far,root))).size<600e3);
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');assert.ok(pages.includes("'casa-loma'"));
});

test('collision: the castle is solid; every anchor stands clear of buildings and obstacles',async()=>{
  const {landmarks,sectors}=await load();
  const obstacles=landmarkObstacles(landmarks);
  assert.equal(obstacles.filter(o=>o.id==='landmark:casa-loma').length,1);
  const anchors=casaLomaAnchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id).slice(0,4),['casa-loma:entrance','casa-loma:front-view','casa-loma:west-view','casa-loma:east-view']);
  assert.equal(anchors.length,4+Object.keys(CASA_LOMA_CORNERS).length);
  const buildings=[...sectors.values()].flatMap(b=>(b.buildings??[]).map(x=>x.points.slice(0,-1)));
  for(const a of [...anchors,...secondCupAnchors(landmarks.landmarks),...loblawsAnchors(landmarks.landmarks)]){ // + revisão 2
    assert.equal(a.content,'pending');assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles){if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);
      else if(o.radius)assert.ok(Math.hypot(o.x-a.position[0],o.z-a.position[1])>o.radius+.4,`${a.id} clear of ${o.id}`);}
    for(const ring of buildings)if(Math.abs(ring[0][0]-a.position[0])<120&&Math.abs(ring[0][1]-a.position[1])<120)
      assert.ok(!inPoly(a.position,ring)&&edgeDistance(a.position,ring)>.6,`${a.id} clear of the sector buildings`);
  }
});

test('spawn links drop the character at Parkwood, the route corners and Casa Loma; the discovery is exterior only',async()=>{
  const {landmarks,data}=await load();
  for(const a of casaLomaAnchors(landmarks.landmarks))assert.deepEqual(spawnPoint(landmarks,a.id)?.position,a.position);
  assert.equal(spawnPoint(landmarks,'casa-loma').id,'casa-loma:entrance');
  assert.equal(spawnPoint(landmarks,'parkwood-6').id,'parkwood-6:entrance');
  assert.ok(spawnAnchors(landmarks).some(a=>a.id==='casa-loma:spadina-austin'));
  const arrivals=torontoArrivals({...data,landmarks}),c=arrivals.find(a=>a.id==='casa-loma');
  assert.ok(c.discovery&&c.arrivalRadius===7&&!TORONTO_ARRIVALS.find(a=>a.id==='casa-loma').objective);
  assert.deepEqual(c.destination,casaLomaEntrance(landmarks.landmarks.find(l=>l.id===CASA_LOMA_ID)).point);
  assert.ok(!/ticket|tour|room|memory|interior/i.test(c.reached));
  // Casa Loma has no interior; the only one is Parkwood's own (spec 0118).
  assert.equal(homeEntry(landmarks.landmarks).landmark,'parkwood-6');
});

test('on foot from 6 Parkwood Ave to Casa Loma and back, by Route A and by Route B, and round Route C',async()=>{
  const {landmarks,sectors,l,p}=await load();
  const start=parkwoodEntrance(p).point,goal=casaLomaEntrance(l).point;
  const all=network(sectors);
  const [s,ds]=all.nearest(start),[g,dg]=all.nearest(goal);
  assert.ok(ds<15&&dg<25,`door ways within reach (${ds.toFixed(1)}, ${dg.toFixed(1)} m)`);
  assert.ok(all.reach(s).has(g),'Casa Loma is reached on foot from 6 Parkwood Ave');
  assert.ok(all.reach(g).has(s),'and back');
  for(const a of casaLomaAnchors(landmarks.landmarks)){const [k,d]=all.nearest(a.position);assert.ok(d<20,`${a.id} near a way (${d.toFixed(1)})`);assert.ok(all.reach(s).has(k),`${a.id} reached from Parkwood`);}
  // Distinct routes: without Spadina Rd between Russell Hill Dr and Austin Terrace (route A's southern half, its
  // sidewalks and crossings), she still gets there by Russell Hill Dr and Walmer Rd (route B), and the other way round.
  const A=[[4450,-3240],[4463,-3185],[4520,-2975]],Bw=CASA_LOMA_ROUTES.B.points.slice(4,7); // clear of the junctions where they meet
  const cut=line=>(a,b)=>lineDistance([(a[0]+b[0])/2,(a[1]+b[1])/2],line)<22;
  const withoutA=network(sectors,cut(A)),withoutB=network(sectors,cut(Bw));
  assert.ok(withoutA.reach(withoutA.nearest(start)[0]).has(withoutA.nearest(goal)[0]),'route B alone reaches Casa Loma');
  assert.ok(withoutB.reach(withoutB.nearest(start)[0]).has(withoutB.nearest(goal)[0]),'route A alone reaches Casa Loma');
  // Route C: from Austin Terrace down Walmer Rd and back up the Baldwin Steps, without Spadina Rd's last block.
  const C=CASA_LOMA_ROUTES.C.points,[c0]=all.nearest(C[0]),[c1]=all.nearest(C.at(-1)),noSpadina=network(sectors,cut([[4526,-2950],[4463,-3185]]));
  assert.ok(noSpadina.reach(noSpadina.nearest(C[0])[0]).has(noSpadina.nearest(C[3])[0]),'Walmer Rd reaches Davenport Rd at the foot of the steps');
  assert.ok(all.reach(c0).has(c1));
});

test('the walk has no impossible slope: the ground along each route stays walkable (stairs excepted)',async()=>{
  const {data}=await load();
  const terrain=await read('public/data/toronto-terrain.json'),{roads}=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,data.terrainBox,{roads:roads.filter(r=>!r.walk)});
  for(const [k,r] of Object.entries(CASA_LOMA_ROUTES)){
    let worst=0;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(k==='C'&&i>=4&&i<=6)continue; // the Baldwin Steps and the path to them climb the escarpment
      for(let t=0;t+4<=len;t+=4){const p=[a[0]+(b[0]-a[0])*t/len,a[1]+(b[1]-a[1])*t/len],q=[a[0]+(b[0]-a[0])*(t+4)/len,a[1]+(b[1]-a[1])*(t+4)/len];
        worst=Math.max(worst,Math.abs(ground.at(...q)-ground.at(...p))/4);}
    }
    assert.ok(worst<.35,`${r.label}: steepest ${Math.round(worst*100)} %`);
  }
  // Casa Loma stands on the hill crest, about 25 m above Davenport Rd at the foot of the Baldwin Steps.
  const up=ground.at(4526,-2950)-ground.at(4583,-2792);assert.ok(up>12,`${up.toFixed(1)} m from Davenport Rd up to Austin Terrace`);
});

test('Spadina Rd crosses the Nordheimer Ravine on its bridge deck, not down in the ravine',async()=>{
  const {data}=await load();
  const terrain=await read('public/data/toronto-terrain.json'),{roads}=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,data.terrainBox,{roads:roads.filter(r=>!r.walk)});
  const mid=[4416.5,-3342.5],deck=ground.at(...mid),floor=ground.land(...mid);
  assert.ok(ground.spans.contains(...mid),'the deck covers the middle of the bridge');
  assert.ok(deck-floor>6,`the deck stands ${(deck-floor).toFixed(1)} m over the ravine floor`);
  const ends=[ground.at(4432.19,-3291.06),ground.at(4400.86,-3393.96)];
  assert.ok(Math.abs(deck-(ends[0]+ends[1])/2)<1.5,'the deck runs level between its abutments');
});

// Revisão 1 (owner's review): the sunken building, Sir Winston Churchill Park, the castle's garden front, Spadina House.
test('77 Clarendon Ave no longer sits in the HRDEM excavation',async()=>{
  const {data,sectors}=await load();
  const terrain=await read('public/data/toronto-terrain.json'),{roads}=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,data.terrainBox,{roads:roads.filter(r=>!r.walk)});
  const b=[...sectors.values()].flatMap(s=>s.buildings).find(b=>b.osmId===1317779683);assert.ok(b,'77 Clarendon Ave is in the sectors');
  const g=b.points.map(p=>ground.at(...p)),inside=ground.at(4750,-3330);
  assert.ok(Math.max(...g)-Math.min(...g)<6,`under 6 m of fall under the footprint (${(Math.max(...g)-Math.min(...g)).toFixed(1)})`);
  assert.ok(inside>Math.min(...g)-.5,`no pit inside the footprint (${inside.toFixed(1)} m against ${Math.min(...g).toFixed(1)})`);
});

test('Sir Winston Churchill Park is dressed from OSM: ten lit courts, fences, playground, beds and trees, ground kept',async()=>{
  const {landmarks}=await load(),park=landmarks.landmarks.find(l=>l.id==='churchill-park');
  assert.ok(park?.walkable,'the park is ground');
  const L=dressingLayout(park);
  assert.equal(L.courts.length,10);assert.equal(L.masts.length,18);assert.equal(L.structures.length,2);assert.equal(L.swings.length,1);
  assert.ok(L.fences.length>=3&&L.beds.length>=7&&L.playgrounds.length===1&&L.trees.length>=30,'fences, beds, playground and estimated trees');
  for(const c of L.courts)assert.ok(c.length>23&&c.width>10,`court ${c.osmId}: ${c.length.toFixed(1)} × ${c.width.toFixed(1)} m`);
  for(const t of L.trees)assert.ok(!L.paths.some(p=>lineDistance(t.point,p)<3),'trees stay off the paths');
  assert.ok(LANDMARK_MODELS['churchill-park'].near&&LANDMARK_MODELS['spadina-house'].far);
  const pages=await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8');assert.ok(pages.includes("'churchill-park'")&&pages.includes("'spadina-house'"));
  for(const id of ['churchill-park-near','spadina-house-near','spadina-house-far'])assert.ok((await stat(new URL(`public/assets/landmarks/${id}.glb`,root))).size<2.2e6,id);
});

test('the castle garden front and Spadina House: beds, fountains, walls and hedges open where paths cross them',async()=>{
  const {landmarks,l}=await load(),house=landmarks.landmarks.find(x=>x.id==='spadina-house');
  const G=dressingLayout(l);
  assert.equal(G.fountains.length,2);assert.ok(G.beds.length>=10&&G.walls.length>=4&&G.hedges.length===1);
  for(const w of [...G.walls,...G.hedges,...dressingLayout(house).hedges])for(const r of w.runs)for(const p of [...G.paths,...house.paths.map(x=>x.points)])
    for(let i=1;i<p.length;i++)assert.ok(!segmentsCross(r.a,r.b,p[i-1],p[i]),`barrier ${w.osmId} leaves path gaps`);
  // Every route stays clear of every new obstacle.
  const obs=landmarkObstacles(landmarks).filter(o=>/churchill-park|spadina-house|casa-loma:/.test(o.id));
  for(const [k,r] of Object.entries(CASA_LOMA_ROUTES))for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let t=0;t<=len;t+=1){const p=[a[0]+(b[0]-a[0])*t/len,a[1]+(b[1]-a[1])*t/len];for(const o of obs)assert.ok(!inPoly(p,o.points),`route ${k} runs into ${o.id}`);}}
});

test('spawn links reach the park and Spadina Museum; the museum is an exterior-only discovery',async()=>{
  const {landmarks,data,sectors}=await load(),house=landmarks.landmarks.find(x=>x.id==='spadina-house');
  const anchors=[...churchillAnchors(landmarks.landmarks),...spadinaAnchors(landmarks.landmarks)];
  assert.equal(anchors.length,6); // three in the park, Montclair Avenue Parkette, two at Spadina House
  assert.equal(spawnPoint(landmarks,'montclair-parkette').id,'montclair-parkette:planters');
  const obs=landmarkObstacles(landmarks),blocks=[...sectors.values()].flatMap(s=>s.buildings.map(b=>b.points));
  for(const a of anchors){assert.deepEqual(spawnPoint(landmarks,a.id)?.position,a.position);
    for(const o of obs)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.8,`${a.id} clear of ${o.id}`);
    for(const b of blocks)assert.ok(!inPoly(a.position,b),`${a.id} outside the buildings`);}
  assert.equal(spawnPoint(landmarks,'spadina-house').id,'spadina-house:front');
  const m=torontoArrivals({...data,landmarks}).find(a=>a.id==='spadina-museum');
  assert.ok(m.discovery&&m.arrivalRadius===7);assert.deepEqual(m.destination,spadinaEntrance(house).point);
  assert.ok(!/ticket|tour|room|memory|interior/i.test(m.reached));
});

test('Forest Hill Village continues north of Montclair Ave: Lonsdale Rd, the Spadina Rd shops and the parkette planters',async()=>{
  const body=await read('public/data/toronto-context/toronto_21_-21.json'),north=body.buildings.filter(b=>b.points.some(([,z])=>z<-4040));
  assert.ok(body.playable&&north.length>=30,`${north.length} buildings north of Montclair Ave`);
  assert.ok(body.roads.some(r=>r.name==='Lonsdale Road'),'Lonsdale Rd is mapped');
  assert.ok(body.points.some(p=>p.tags?.amenity&&p.tags?.name),'the village shops and cafés are mapped');
  const {landmarks}=await load(),pk=landmarks.landmarks.find(l=>l.id==='montclair-parkette');
  assert.ok(pk?.walkable&&dressingLayout(pk).beds.length===2,'two raised planters');
  assert.ok(LANDMARK_MODELS['montclair-parkette'].near);
});

// Revisão 2 (owner's review): 77 Clarendon at street level, the castle's vintage car, Second Cup and Loblaws.
test('77 Clarendon Ave keeps its floor at the uphill street (its walk-out storey shows downhill)',()=>{
  assert.ok(STREET_LEVEL.has(1317779683));
});

test('the vintage car stands on the paved forecourt by the porte-cochère and blocks like furniture',async()=>{
  const {landmarks}=await load(),l=landmarks.landmarks.find(x=>x.id==='casa-loma'),car=casaLomaCar(l);
  const E=entranceLayout(l),d=Math.hypot(car.point[0]-E.porch[0],car.point[1]-E.porch[1]);
  assert.ok(d>8&&d<20,`${d.toFixed(1)} m from the porch`);
  assert.ok(landmarkObstacles(landmarks).some(o=>o.id==='landmark:casa-loma:vintage-car'));
  for(const a of casaLomaAnchors(landmarks.landmarks))assert.ok(Math.hypot(a.position[0]-car.point[0],a.position[1]-car.point[1])>3.5,a.id);
});

test('Second Cup: the corner café on Spadina Rd and Lonsdale Rd, its door kept for a way in later',async()=>{
  const {landmarks}=await load(),l=landmarks.landmarks.find(x=>x.id==='second-cup');
  assert.equal(l?.osmId,1316550314);assert.equal(l.address,'415 Spadina Rd');
  const S=secondCupLayout(l),E=secondCupEntrance(l);
  assert.ok(S.lonsdale.normal[1]>.9&&S.spadina.normal[0]<-.9,'the two street fronts');
  assert.ok(Math.hypot(S.corner[0]-4222,S.corner[1]+4053.7)<1,'the café holds the corner');
  assert.ok(Math.hypot(E.door[0]-l.features[0].point[0],E.door[1]-l.features[0].point[1])<8,'the door is by the café node');
  assert.ok(LANDMARK_MODELS['second-cup'].near);
  assert.ok((await stat(new URL('public/assets/landmarks/second-cup-near.glb',root))).size<1e6);
  assert.equal(spawnPoint(landmarks,'second-cup').id,'second-cup:entrance');
});

test('Loblaws over St Clair West Station: the store front, the station entrance and the ramp parapets',async()=>{
  const {landmarks}=await load(),l=landmarks.landmarks.find(x=>x.id==='loblaws-st-clair');
  assert.equal(l?.osmId,20344182);
  const L=loblawsLayout(l);
  assert.ok(L.front.length>=3&&L.passage&&L.store.t>0,'front, entrance and driveway found');
  assert.equal(l.extras.filter(e=>e.tags.barrier==='retaining_wall').length,2);
  assert.ok(landmarkObstacles(landmarks).some(o=>o.id.startsWith('landmark:loblaws-st-clair')));
  for(const d of ['near','far'])assert.ok((await stat(new URL(`public/assets/landmarks/loblaws-st-clair-${d}.glb`,root))).size<1e6);
  assert.equal(loblawsAnchors(landmarks.landmarks).length,2);
});

// Revisão 3: the park's unpaved walks are drawn by the park model (the streets draw only hard-surfaced walks).
test('Churchill Park keeps its gravel and untagged walks, which its model draws',async()=>{
  const {unpavedTrail}=await import('../tools/landmarks/park-dressing.mjs');
  const {landmarks}=await load(),l=landmarks.landmarks.find(x=>x.id==='churchill-park');
  const trails=l.paths.filter(unpavedTrail);
  assert.ok(trails.length>=10,`${trails.length} trails`);
  assert.ok(trails.some(p=>p.osmId===34371239&&p.tags.surface==='fine_gravel'));
  assert.ok(!l.paths.filter(p=>p.tags?.footway==='sidewalk').some(unpavedTrail));
});

// Spec 0179: the garden's beds (shrubs) and its low kerb walls block; the mapped paths stay open.
test('Casa Loma grounds: every planted bed and low wall is solid, and the paths still cross the walls',async()=>{
  const {landmarks,l}=await load(),G=dressingLayout(l),obs=landmarkObstacles(landmarks);
  for(const b of G.beds)assert.ok(obs.some(o=>o.id===`landmark:casa-loma:planter:${b.osmId}`),`bed ${b.osmId} blocks`);
  for(const w of G.walls)assert.ok(w.runs.every((_,i)=>obs.some(o=>o.id===`landmark:casa-loma:wall:${w.osmId}:${i}`)),`wall ${w.osmId} blocks`);
  assert.ok(G.walls.some(w=>(w.height??1)<.9),'the 0.5 m kerb walls are among them');
  const castle=obs.filter(o=>/^landmark:casa-loma:(planter|wall)/.test(o.id));
  for(const p of l.paths)for(let i=1;i<p.points.length;i++){const a=p.points[i-1],b=p.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let t=0;t<=len;t+=.5){const q=[a[0]+(b[0]-a[0])*t/len,a[1]+(b[1]-a[1])*t/len];
      for(const o of castle.filter(o=>o.id.includes(':planter:')))assert.ok(!inPoly(q,o.points)||edgeDistance(q,o.points)<.6,`path ${p.osmId} runs through bed ${o.id}`);}}
});
