import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {onV15Walk,ST_PATRICK_EXIT,CHINATOWN_BOUNDS,CHINATOWN_CORNERS,CHINATOWN_STOREFRONTS,shownStorefronts,chinatownAnchors,chinatownArrival,buildChinatownDressing,standOf} from '../src/chinatown.js';
import {grillLayout,streetGrillAnchors,streetGrillEntrance,frontOf,STREET_GRILL_ID} from '../src/street-grill-bar.js';
import {torontoArrivals,TORONTO_ARRIVALS} from '../src/toronto-objectives.js';
import {spawnPoint} from '../src/spawn-link.js';
import {planBuilding} from '../src/toronto-buildings.js';
import {PLAYER_RADIUS} from '../src/movement.js';
import {FACADE_CLEARANCE,SIDEWALK_LINE,facingEdges,setbackObstacles,shiftSidewalks} from '../src/facade-setback.js';
import {isCarRoad,roadHalf,walkHalf} from '../src/toronto-street-art.js';
import {spawnAnchors} from '../src/spawn-link.js';
import {metroRegistry,stationPortals,portalAura,metroPortalAt} from '../src/metro.js';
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
    'chinatown:st-patrick','street-grill-bar:entrance','street-grill-bar:street-view','japanese-yakitori-izakaya:entrance','japanese-yakitori-izakaya:street-view']);
  const buildings=[...sectors.entries()].flatMap(([id,b])=>(b.buildings??[]).map(x=>x.points.slice(0,-1)));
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
  assert.deepEqual(spawnPoint(landmarks,'5869,-388'),{id:'coordinates',label:'5869 m E · 388 m N',position:[5869,-388],yaw:0},'a spot by coordinates');
  assert.equal(spawnPoint(landmarks,'5869,-388,1.57').yaw,1.57);assert.equal(spawnPoint(landmarks,'5869;-388'),null);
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

test('revisão 2: St Patrick has a metro portal at each of its four entrances; the spawn is its main exit',async()=>{
  const {data,landmarks}=await load();
  const station=metroRegistry(data).find(s=>s.id==='st-patrick-station'),raw=data.corridorStations.find(s=>s.id==='st-patrick-station');
  assert.deepEqual(ST_PATRICK_EXIT,{entrance:station.entrance,destination:station.destination},'the exit matches the importer');
  const portals=stationPortals(station);
  assert.deepEqual(portals.map(p=>p.osmEntrance).sort(),raw.entrances.map(e=>e.osmId).sort());
  for(const p of portals){const c=portalAura(p).center;assert.equal(metroPortalAt([station],c)?.id,'st-patrick-station');
    assert.ok(Math.hypot(c[0]-p.entrance[0],c[1]-p.entrance[1])<1.2,'the aura stands at its entrance');}
  // Other stations keep their single main portal.
  assert.ok(metroRegistry(data).filter(s=>s.id!=='st-patrick-station').every(s=>stationPortals(s).length===1));
  const spawn=spawnPoint(landmarks,'chinatown:st-patrick');assert.deepEqual(spawn.position,station.destination);
});

// Spec 0082 (revisão 3): the setback strips of one sector, as toronto-corridor.js builds them.
const sectorSetback=(id,body)=>{
  const roads=(body.roads??[]).map(r=>({kind:'path',tags:{...r},points:r.points})).filter(isCarRoad).map(r=>({points:r.points,half:roadHalf(r)}));
  const edges=facingEdges([...(body.buildings??[]),...(body.containers??[])].map(b=>b.points),roads);
  return {roads,edges,strips:setbackObstacles(id,edges,{entrances:(body.points??[]).filter(p=>p.type==='subway_entrance').map(p=>[p.x,p.z])})};
};
const touches=(p,o,r=PLAYER_RADIUS)=>inPoly(p,o.points)||edgeDistance(p,o.points)<=r;

test('revisão 3: the facade setback (unit): street-facing walls only, the sidewalk moves out, never past the kerb',()=>{
  // A 20 m shopfront along z = 0 facing a road at z = 8 (half 4: kerb at z = 4); its side walls face no road.
  const shop=[[0,0],[20,0],[20,-12],[0,-12],[0,0]],road={points:[[-50,8],[70,8]],half:4};
  const edges=facingEdges([shop],[road]);
  assert.equal(edges.length,1,'only the front faces the road');assert.deepEqual(edges[0].n.map(v=>Math.round(v)+0),[0,1]);
  const [strip]=setbackObstacles('t',edges);
  assert.ok(touches([10,FACADE_CLEARANCE+PLAYER_RADIUS-.05],strip)&&!touches([10,FACADE_CLEARANCE+PLAYER_RADIUS+.05],strip),'she walks 1.95 m off the wall');
  assert.ok(!touches([-1.5,-6],strip),'the gap beside the building stays open');
  assert.equal(setbackObstacles('t',edges,{entrances:[[10,0]]}).length,0,'a station door keeps its facade free');
  const walk={points:[[-10,.6],[10,.6],[30,.6]],tags:{footway:'sidewalk'}},crossing={points:[[10,.6],[10,15]]};
  shiftSidewalks([walk],[walk,crossing],edges,[road],()=>.9);
  assert.deepEqual(walk.points[1],[10,SIDEWALK_LINE],'the sidewalk moves out to her line');
  assert.deepEqual(walk.points[0],[-10,.6],'beside the building it stays');assert.deepEqual(crossing.points[0],[10,SIDEWALK_LINE],'the crossing follows');
  const tight={points:[[10,.6]],tags:{}};shiftSidewalks([tight],[tight],edges,[{points:road.points,half:6.5}],()=>.9);
  assert.deepEqual(tight.points[0],[10,.6],'no room before the kerb: it stays where OSM drew it');
  const room={points:[[10,.6]],tags:{}};shiftSidewalks([room],[room],edges,[{points:road.points,half:5.5}],()=>.9);
  assert.ok(room.points[0][1]>.6&&8-5.5-room.points[0][1]>=.9+.25-1e-9,`part of the way, short of the kerb (${room.points[0][1]})`);
});

test('revisão 3: the setback is global and leaves every spawn, arrival and metro portal of the map free',async()=>{
  const {data,landmarks}=await load();
  const strips=[];
  for(const s of data.sectors){if(s.status!=='playable'||!s.context||!s.corridor)continue;strips.push(...sectorSetback(s.id,await read('public/'+s.context)).strips);}
  assert.ok(strips.length>10000,`${strips.length} facade strips across the corridor`);
  const near=p=>strips.filter(o=>Math.abs(o.x-p[0])<o.reach+1&&Math.abs(o.z-p[1])<o.reach+1);
  const blocked=p=>near(p).some(o=>touches(p,o));
  for(const a of spawnAnchors(landmarks))assert.ok(!blocked(a.position),`spawn ${a.id} is free`);
  for(const a of torontoArrivals({...data,landmarks}))if(a.destination)assert.ok(!blocked(a.destination),`arrival ${a.id} is free`);
  for(const s of metroRegistry(data))for(const p of stationPortals(s)){
    assert.ok(!blocked(p.destination),`${s.id} exit ${p.osmEntrance} is free`);assert.ok(!blocked(portalAura(p).center),`${s.id} aura ${p.osmEntrance} is reachable`);}
});

test('revisão 3: from St Patrick to Baldwin St with the setback; the spot of the owner\'s screenshot (McCaul St) keeps her off the wall',async()=>{
  const {data,landmarks,sectors}=await load();
  const [x0,z0,x1,z1]=[5740,-480,6220,-170],step=.5,W=Math.round((x1-x0)/step),H=Math.round((z1-z0)/step),blocked=new Uint8Array(W*H);
  const mark=(ring,reach)=>{const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    for(let i=Math.max(0,Math.floor((Math.min(...xs)-reach-x0)/step));i<=Math.min(W-1,Math.ceil((Math.max(...xs)+reach-x0)/step));i++)
      for(let j=Math.max(0,Math.floor((Math.min(...zs)-reach-z0)/step));j<=Math.min(H-1,Math.ceil((Math.max(...zs)+reach-z0)/step));j++){
        const p=[x0+i*step,z0+j*step];if(inPoly(p,ring)||edgeDistance(p,ring)<reach)blocked[j*W+i]=1;}};
  const all=[];
  for(const [id,body] of sectors){const [,c,r]=id.split(':').map(Number);if(c<28||c>31||r<-3||r>-1)continue;
    for(const b of body.buildings??[])mark(b.points.slice(0,-1),PLAYER_RADIUS);const {strips}=sectorSetback(id,body);all.push(...strips);for(const o of strips)mark(o.points,PLAYER_RADIUS);}
  for(const o of landmarkObstacles(landmarks))if(o.points)mark(o.points,PLAYER_RADIUS);
  // The owner's screenshot: McCaul St at 5869 E · 388 N, 2.35 m from the wall of OSM way 109200476; now 1.95 m or more.
  const wall=[...sectors.values()].flatMap(b=>b.buildings??[]).find(b=>b.osmId===109200476).points.slice(0,-1);
  const spot=[5869,-388];assert.ok(all.some(o=>touches(spot,o,2)),'a setback strip runs along that wall');
  for(let a=-8;a<=8;a++)for(let b=-8;b<=8;b++){const p=[spot[0]+a*.5,spot[1]+b*.5],[i,j]=[Math.round((p[0]-x0)/step),Math.round((p[1]-z0)/step)];
    if(!blocked[j*W+i]&&edgeDistance(p,wall)<6)assert.ok(edgeDistance(p,wall)>=SIDEWALK_LINE-step,`free at ${p} only ${edgeDistance(p,wall).toFixed(2)} m from the wall`);}
  const cell=([x,z])=>[Math.round((x-x0)/step),Math.round((z-z0)/step)];
  const [si,sj]=cell(ST_PATRICK_EXIT.destination);assert.ok(!blocked[sj*W+si],'the exit is free');
  const seen=new Uint8Array(W*H),q=[sj*W+si];seen[q[0]]=1;
  while(q.length){const k=q.pop(),i=k%W,j=(k-i)/W;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H)continue;const m=b*W+a;if(!seen[m]&&!blocked[m]){seen[m]=1;q.push(m);}}}
  const station=metroRegistry(data).find(s=>s.id==='st-patrick-station');
  const goals=[...stationPortals(station).map(p=>[`portal ${p.osmEntrance}`,portalAura(p).center]),
    ...chinatownAnchors(landmarks.landmarks).filter(a=>a.position[0]>x0&&a.position[1]<z1).map(a=>[a.id,a.position]),
    ['street-grill-bar:door',streetGrillEntrance(landmarks.landmarks.find(l=>l.id===STREET_GRILL_ID)).point],['screenshot spot',spot]];
  for(const [id,p] of goals){const [i,j]=cell(p);
    let ok=false;for(let a=-3;a<=3&&!ok;a++)for(let b=-3;b<=3&&!ok;b++)ok=Boolean(seen[(j+b)*W+i+a]);
    assert.ok(ok,`${id} is reached on foot from St Patrick's exit`);}
  assert.ok(onV15Walk({chinatown:true})&&onV15Walk({sector:'toronto:30:-2'})&&!onV15Walk({sector:'toronto:10:-2'}));
});
