import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {CHINATOWN_BOUNDS,CHINATOWN_CORNERS,CHINATOWN_STOREFRONTS,shownStorefronts,chinatownAnchors,chinatownArrival,buildChinatownDressing,standOf} from '../src/chinatown.js';
import {grillLayout,streetGrillAnchors,streetGrillEntrance,frontOf,STREET_GRILL_ID} from '../src/street-grill-bar.js';
import {torontoArrivals,TORONTO_ARRIVALS} from '../src/toronto-objectives.js';
import {spawnPoint} from '../src/spawn-link.js';
import {planBuilding} from '../src/toronto-buildings.js';
import {izakayaLayout,frontOf as izakayaFront} from '../src/baldwin-23.js';

// Spec 0082 (V15): Chinatown (Spadina Ave & Dundas St W), Baldwin Village and Street Grill Bar (20 Baldwin St).
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const segDist=([x,z],a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
const edgeDistance=(p,ring)=>Math.min(...ring.map((a,i)=>segDist(p,a,ring[(i+1)%ring.length])));
let cached;
const load=async()=>cached??=(async()=>{
  const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  const sectors=new Map();
  for(const s of data.sectors){const [,c,r]=s.id.split(':').map(Number);if(s.status==='playable'&&s.context&&c>=23&&c<=31&&r>=-6&&r<=3)sectors.set(s.id,await read('public/'+s.context));}
  return {landmarks,data,sectors,l:landmarks.landmarks.find(l=>l.id===STREET_GRILL_ID)};
})();

test('Chinatown and Baldwin Village are playable corridor sectors, marked for the district dressing',async()=>{
  const {data,sectors}=await load();
  const [w,n,e,s]=CHINATOWN_BOUNDS,status=Object.fromEntries(data.sectors.map(x=>[x.id,x.status]));
  for(const x of [w,(w+e)/2,e-1])for(const z of [n,(n+s)/2,s-1])assert.equal(status[sectorOf([x,z])],'playable',`${x},${z} is playable`);
  for(const c of Object.values(CHINATOWN_CORNERS)){const body=sectors.get(sectorOf(c.point));assert.ok(body?.chinatown,`${c.label} is in a chinatown sector`);}
  assert.ok(data.corridor.axes.some(a=>a.name==='Spadina Avenue')&&data.corridor.axes.some(a=>a.name==='Baldwin Street'));
  // The district's real storefronts come from OSM shop and restaurant nodes (no invented shops).
  const shops=[...sectors.values()].filter(b=>b.chinatown).flatMap(b=>(b.points??[]).filter(p=>p.type==='storefront'));
  assert.ok(shops.length>150,`${shops.length} mapped storefronts`);
});

test('the named corners are the crossing nodes of the streets in the sector data',async()=>{
  const {sectors}=await load();
  const roads=[...sectors.values()].flatMap(b=>b.roads??[]);
  const names={'spadina-dundas':['Spadina Avenue','Dundas Street West'],'spadina-baldwin':['Spadina Avenue','Baldwin Street'],
    'baldwin-mccaul':['Baldwin Street','McCaul Street'],'dundas-mccaul':['Dundas Street West','McCaul Street']};
  for(const [id,c] of Object.entries(CHINATOWN_CORNERS))for(const street of names[id]){
    const d=Math.min(...roads.filter(r=>r.name===street).flatMap(r=>r.points.slice(1).map((q,i)=>segDist(c.point,r.points[i],q))));
    // Spadina's two carriageways are ~16 m apart: a side street meets each one, not the island between them.
    assert.ok(d<16,`${c.label}: ${street} passes within 16 m (${d.toFixed(1)})`);
  }
});

test('Street Grill Bar is a landmark from the OSM outline that holds its node; the neighbouring row stays',async()=>{
  const {l,data,sectors}=await load();
  assert.equal(l.osmId,122168593);assert.equal(l.address,'20 Baldwin St');assert.equal(l.name,'Street Grill Bar');
  const body=sectors.get(sectorOf(l.points[0]));
  const node=body.points.find(p=>p.osmId===11800708015);
  assert.ok(node&&node.tags.name==='Street Grill Bar','the OSM node names the restaurant');
  assert.ok(inPoly([node.x,node.z],l.points.slice(0,-1)),'the node lies inside the landmark outline');
  const ids=[...sectors.values()].flatMap(b=>(b.buildings??[]).map(x=>x.osmId));
  assert.ok(!ids.includes(122168593),'the sectors no longer draw it');
  assert.ok(l.refs.length>=3&&l.refs.every(r=>ids.includes(r.osmId)),'the neighbours stay in the sectors');
  assert.ok(frontOf(l).normal[1]>.9,'the front faces south, onto Baldwin St');
  void data;
});

test('LOD: the near model is registered, small, and shipped to Pages',async()=>{
  const m=LANDMARK_MODELS[STREET_GRILL_ID];assert.ok(m.near&&!m.far&&m.nearRadius>=250);
  assert.ok((await stat(new URL('public/'+m.near,root))).size<300e3);
  assert.ok((await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8')).includes("'street-grill-bar'"));
});

test('collision: the building and its planters are solid; every anchor stands clear of buildings and obstacles',async()=>{
  const {landmarks,l,sectors}=await load();
  const obstacles=landmarkObstacles(landmarks);
  assert.equal(obstacles.filter(o=>o.id==='landmark:street-grill-bar').length,1);
  assert.equal(obstacles.filter(o=>o.landmark===STREET_GRILL_ID&&o.id.includes(':fence:')).length,4,'the patio fence (with a gap)');
  const anchors=chinatownAnchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id),['chinatown:spadina-dundas','chinatown:spadina-baldwin','chinatown:baldwin-village','chinatown:dundas-mccaul',
    'street-grill-bar:entrance','street-grill-bar:street-view','japanese-yakitori-izakaya:entrance','japanese-yakitori-izakaya:street-view']);
  const buildings=[...sectors.values()].flatMap(b=>(b.buildings??[]).map(x=>x.points.slice(0,-1)));
  for(const a of anchors){
    assert.equal(a.content,'pending');assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles){if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);
      else if(o.radius)assert.ok(Math.hypot(o.x-a.position[0],o.z-a.position[1])>o.radius+.4,`${a.id} clear of ${o.id}`);}
    for(const ring of buildings)if(Math.abs(ring[0][0]-a.position[0])<120&&Math.abs(ring[0][1]-a.position[1])<120)
      assert.ok(!inPoly(a.position,ring)&&edgeDistance(a.position,ring)>.6,`${a.id} clear of the sector buildings`);
  }
  const G=grillLayout(l);
  assert.ok(!inPoly(G.easel,l.points.slice(0,-1)));
  const e=streetGrillEntrance(l).point;assert.ok(!inPoly(e,l.points.slice(0,-1))&&edgeDistance(e,l.points.slice(0,-1))<2);
});

test('spawn links drop the character at the new places',async()=>{
  const {landmarks}=await load();
  for(const a of chinatownAnchors(landmarks.landmarks))assert.deepEqual(spawnPoint(landmarks,a.id)?.position,a.position);
  assert.equal(spawnPoint(landmarks,'street-grill-bar').id,'street-grill-bar:entrance');
  assert.equal(spawnPoint(landmarks,'chinatown').id,'chinatown:spadina-dundas');
  assert.equal(spawnPoint(landmarks,'chinatown-restaurant-a'),null,'an empty slot has no spawn');
});

test('restaurant slots are data-driven and the empty ones expose nothing until the owner sends references',async()=>{
  const {landmarks,data}=await load();
  assert.deepEqual(shownStorefronts().map(s=>s.id),['street-grill-bar','japanese-yakitori-izakaya']);
  const empty=CHINATOWN_STOREFRONTS.filter(s=>s.status==='awaiting-owner');
  assert.ok(empty.length>=1);
  for(const s of empty){assert.equal(s.name,null);assert.equal(s.address,null);assert.equal(s.landmark,null);assert.equal(s.content,'blocked');assert.equal(s.blockedBy,'owner-references-v19');}
  const ids=new Set(empty.map(s=>s.id));
  const arrivals=torontoArrivals({...data,landmarks});
  assert.ok(!arrivals.some(a=>ids.has(a.id))&&!chinatownAnchors(landmarks.landmarks).some(a=>ids.has(a.landmark)),'no marker, arrival or anchor for an empty slot');
  assert.ok(!landmarks.landmarks.some(l=>ids.has(l.id))&&!Object.keys(LANDMARK_MODELS).some(id=>ids.has(id)),'no model for an empty slot');
  // Street Grill Bar's anchors and discovery carry no content (no menu, memory or interior yet).
  assert.ok(streetGrillAnchors(landmarks.landmarks).every(a=>a.content==='pending'));
  const grill=arrivals.find(a=>a.id==='street-grill-bar'),china=arrivals.find(a=>a.id==='chinatown');
  assert.ok(grill.discovery&&grill.arrivalRadius===7&&!TORONTO_ARRIVALS.find(a=>a.id==='street-grill-bar').objective);
  assert.ok(china.discovery&&china.place);assert.deepEqual(china.destination,chinatownArrival().destination);
  assert.ok(!/menu|memory|interior/i.test(grill.reached+china.reached));
});

test('on foot from St Patrick Station along Dundas St W to Chinatown and Baldwin St, and back',async()=>{
  const {data,landmarks,sectors}=await load();
  const key=([x,z])=>`${Math.round(x*10)}:${Math.round(z*10)}`,nodes=new Map(),edges=new Map();
  const add=p=>{const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,new Set());}return k;};
  for(const body of sectors.values())for(const way of [...body.roads??[],...body.walks??[]]){
    if(way.highway==='motorway'||way.access==='private')continue;
    for(let i=1;i<way.points.length;i++){const a=add(way.points[i-1]),b=add(way.points[i]);edges.get(a).add(b);edges.get(b).add(a);}
  }
  const nearest=p=>{let best=null,d=Infinity;for(const [k,q] of nodes){const dd=Math.hypot(q[0]-p[0],q[1]-p[1]);if(dd<d){d=dd;best=k;}}return [best,d];};
  const reach=start=>{const seen=new Set([start]),q=[start];while(q.length){const k=q.shift();for(const m of edges.get(k))if(!seen.has(m)){seen.add(m);q.push(m);}}return seen;};
  const station=data.corridorStations.find(x=>x.id==='st-patrick-station');assert.ok(station,'St Patrick is a corridor station');
  const [start]=nearest(station.destination),fromStation=reach(start);
  const goals=[...chinatownAnchors(landmarks.landmarks).map(a=>[a.id,a.position]),['street-grill-bar:door',streetGrillEntrance(landmarks.landmarks.find(l=>l.id===STREET_GRILL_ID)).point]];
  for(const [id,p] of goals){
    const [goal,d]=nearest(p);assert.ok(d<12,`${id} within 12 m of a way (${d.toFixed(1)})`);
    assert.ok(fromStation.has(goal),`${id} is reached on foot from St Patrick`);
    assert.ok(reach(goal).has(start),`${id} leads back to the station`);
  }
});

test('district dressing: produce stands only at mapped grocers, off the walks, and solid',()=>{
  const edge={index:0,a:[0,0],b:[8,0],length:8,normal:[0,1]};
  const plan=kind=>({osmId:1,type:'mainstreet',height:9,base:0,edges:[edge],shopEdges:new Map([[0,{tags:{shop:kind,name:'X'}}]])});
  const grocer=buildChinatownDressing([plan('greengrocer')],{sector:'s'});
  assert.equal(grocer.stats.stands,1);assert.equal(grocer.obstacles.length,1);assert.ok(grocer.obstacles[0].points.length===4);
  const s=standOf(edge);assert.ok(s.c[1]>0&&s.c[1]<1.2,'against the wall, outside the building');
  assert.equal(buildChinatownDressing([plan('jewelry')],{sector:'s'}).stats.stands,0,'no stand at a shop that is not a grocer');
  assert.equal(buildChinatownDressing([plan('greengrocer')],{sector:'s',clearOf:()=>false}).stats.stands,0,'never on a walk or a kerb');
  for(const d of [grocer])d.dispose();
});

test('in Chinatown, Dundas St W fronts are storefront streets like Spadina Ave; elsewhere nothing changes',()=>{
  const road={kind:'path',tags:{highway:'secondary'},points:[[-50,10],[50,10]]};
  const building={kind:'building',osmId:5,tags:{building:'yes','building:levels':'3'},points:[[-5,0],[5,0],[5,-12],[-5,-12],[-5,0]]};
  const world=chinatown=>({features:[road],city:{points:[],buildingParts:[]},chinatown});
  assert.equal(planBuilding(building,world(true)).type,'mainstreet');
  assert.ok(planBuilding(building,world(true)).shopEdges.size>=1);
  assert.equal(planBuilding(building,world(false)).type,'walkup','the approved rule outside the district');
});

test('revisão 1: 23 Baldwin St carries the OSM names of its front; the patios keep a way in',async()=>{
  const {landmarks,sectors}=await load();
  const z=landmarks.landmarks.find(l=>l.id==='japanese-yakitori-izakaya');
  assert.equal(z.osmId,109200491);assert.equal(z.address,'23 Baldwin St');
  const points=[...sectors.values()].flatMap(b=>b.points??[]);
  for(const [id,name] of [[11800668431,'Japanese Yakitori Izakaya'],[5755339813,'Light café']]){
    const p=points.find(q=>q.osmId===id);assert.equal(p?.tags?.name,name);assert.ok(inPoly([p.x,p.z],z.points.slice(0,-1)),name+' is inside no. 23');}
  assert.ok(izakayaFront(z).normal[1]<-.9,'no. 23 faces north, onto Baldwin St');
  assert.ok(LANDMARK_MODELS['japanese-yakitori-izakaya']?.near);
  assert.equal(spawnPoint(landmarks,'japanese-yakitori-izakaya').id,'japanese-yakitori-izakaya:entrance');
  // Each patio fence leaves a gap of at least 1.2 m between its front runs.
  for(const fence of [grillLayout(landmarks.landmarks.find(l=>l.id===STREET_GRILL_ID)).fence,izakayaLayout(z).fence]){
    const gap=Math.hypot(fence[2][0][0]-fence[1][1][0],fence[2][0][1]-fence[1][1][1]);assert.ok(gap>=1.2,`gap ${gap.toFixed(2)} m`);}
});
