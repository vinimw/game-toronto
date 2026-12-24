import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {STREET_SHOPS} from '../src/street-shops.js';
import {villageShopLayout,villageShopAnchors,shopCameraVolumes,frontedWalls,shopPatioObstacles,unitDoor,PODIUM} from '../src/village-shops.js';
import {torontoGround,groundTile,patchApron} from '../src/toronto-ground.js';
import {ttcRoute} from '../src/ttc-network.js';
import {landmarkOrigin,landmarkBaseY} from '../src/landmark-frame.js';
import {SHOP_LOOKS} from '../src/shop-looks.js';
import {buildVillageShop} from '../tools/landmarks/village-shops.mjs';
import {crossingTrafficPlan,createTraffic} from '../src/toronto-traffic.js';
import {createStreetFooting,LIFT} from '../src/street-footing.js';
import {corridorWorld} from '../src/toronto-corridor.js';
import {streetPlan} from '../src/city-streets.js';
import {streetFootprint} from '../src/toronto-street-art.js';
import {CROSSING,crossingLights} from '../src/crossing-signals.js';

// Spec 0109: North York Centre, Yonge St and Sheppard Ave, Highway 401 to Church Ave.
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const city=read('public/data/toronto-city.osm.json'),terrain=read('public/data/toronto-terrain.json');
const landmarks=read('public/data/toronto-landmarks.json').landmarks,places=read('tools/data/yonge-sheppard-places.json');
const BOX=[3600,-13600,5400,-11600],inBox=s=>s.bounds[0]>=BOX[0]&&s.bounds[2]<=BOX[2]&&s.bounds[1]>=BOX[1]&&s.bounds[3]<=BOX[3];
const sectors=city.sectors.filter(s=>s.status==='playable'&&inBox(s)),bodies=sectors.map(s=>read('public/'+s.context));
const shops=STREET_SHOPS.filter(s=>s.area.startsWith('Yonge St and Sheppard Ave')),records=new Map(landmarks.map(l=>[l.osmId,l]));
const ground=torontoGround(terrain,city.terrainBox);

test('spec 0109: every sector from Highway 401 to Church Ave is playable, with its streets', () => {
  assert.equal(sectors.length,90);
  const names=new Set(bodies.flatMap(b=>b.roads.map(r=>r.name)));
  for(const n of ['Yonge Street','Sheppard Avenue East','Sheppard Avenue West','Beecroft Road','Doris Avenue','Spring Garden Avenue','Willowdale Avenue','Church Avenue'])assert.ok(names.has(n),n);
});

test('spec 0109: the ground there is a patch on the same lattice, continuous and at its real height', () => {
  const [patch]=ground.patches;
  assert.equal(patch.name,'yonge-sheppard');
  for(const s of sectors)for(const [x,z] of [[s.bounds[0],s.bounds[1]],[s.bounds[2],s.bounds[3]]])assert.equal(ground.patchAt(x,z),patch);
  const heights=sectors.map(s=>ground.at(s.bounds[0]+100,s.bounds[1]+100)+terrain.zeroMeters);
  assert.ok(Math.min(...heights)>130&&Math.max(...heights)<195,'North York stands 130 to 195 m above sea level');
  assert.equal(ground.at(4328,-12262),patch.at(4328,-12262));
  const main=torontoGround({...terrain,patches:[]},city.terrainBox);
  for(const [x,z] of [[5200,-6000],[0,0],[6500,900]])assert.equal(ground.at(x,z),main.at(x,z),'the rest of the city does not move');
  const tile=groundTile(ground,[4200,-12400,4400,-12200]),p=tile.attributes.position;
  for(let i=0;i<p.count;i+=37)assert.ok(Math.abs(p.getY(i)-patch.at(p.getX(i),p.getZ(i)))<.01,'the tile is the patch');
  const n=patchApron(patch).attributes.normal;let up=0;for(let i=0;i<n.count;i++)up+=n.getY(i)>.5;
  assert.ok(up>n.count*.98,'the apron faces the sky');
});

test('spec 0109: the restaurants are the ones open today', () => {
  assert.ok(places.add.length>90&&places.remove.length>30&&places.latestInspection>='2026-12');
  const shown=new Set(shops.flatMap(s=>s.nodes));
  const names=new Set(shops.flatMap(s=>(records.get(s.osmId)?.features??[]).map(f=>f.tags.name)));
  for(const n of ['Kinton Ramen','Han Ba Tang','Nome Izakaya','The Frog','H Mart','Sushi Moto','Panpan Noodle Bar',"Dave's Hot Chicken",'Souper Hot Pot','The Keg','Pho 88 Restaurant'])
    assert.ok([...names].some(x=>x.toLowerCase().startsWith(n.toLowerCase())),n);
  for(const id of places.remove)assert.ok(!shown.has(id),`closed place ${id}`);
  const points=new Set(bodies.flatMap(b=>b.points.map(p=>p.osmId)));
  for(const id of places.remove)assert.ok(!points.has(id));
  assert.ok(shown.size>=350,`${shown.size} shops`);
});

test('spec 0109: every storefront building has its model, and each shop fits its wall', () => {
  assert.ok(shops.length>=155,`${shops.length} buildings`);
  let total=0;
  for(const s of shops){
    const l=records.get(s.osmId);assert.ok(l,`landmark ${s.osmId}`);
    const layout=villageShopLayout(l),width=[],auto=[];
    assert.equal(layout.fronts.flatMap(f=>f.units).filter(u=>u.name).length+layout.upper.length,s.nodes.length,`${s.osmId}`);
    for(const f of layout.fronts)f.units.forEach((u,i)=>{width.push(u.t1-u.t0);if(!s.cuts?.[u.front])auto.push(u.t1-u.t0);assert.ok(u.t0>=.39&&u.t1<=f.length-.39&&(!i||u.t0>=f.units[i-1].t1-1e-6),`${s.osmId} ${u.name}`);});
    assert.ok(Math.min(...width,9)>2.7&&(!s.podium||Math.max(0,...auto)<=PODIUM.maxUnit+1e-6),`${s.osmId}: ${width.map(w=>w.toFixed(1))}`);
    for(const d of ['near','far']){const size=statSync(new URL(`../public/assets/landmarks/shop-${s.osmId}-${d}.glb`,import.meta.url)).size;total+=size;assert.ok(size<=900*1024,`shop-${s.osmId}-${d}`);}
  }
  assert.ok(total<20*1024*1024,`${(total/1048576).toFixed(1)} MB`);
});

test('spec 0109: the complexes keep their towers, standing on the podium', () => {
  const podiums=shops.filter(s=>s.podium);
  assert.ok(podiums.length>=25);
  const towers=bodies.flatMap(b=>b.buildings).filter(b=>Number(b.tags.min_height)>4&&Number(b.tags['building:levels'])>=6);
  assert.ok(towers.length>=60,`${towers.length} towers`);
  const inside=([x,z],r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])hit=!hit;return hit;};
  for(const id of [111776347,30826663,79418485,34976916,31443988]){
    const l=records.get(id);assert.ok(towers.some(t=>inside(t.points[0],l.points)),`${id} has a tower`);
    assert.ok(!bodies.some(b=>b.buildings.some(x=>x.osmId===id)),'its outline is not drawn twice');
  }
});

test('spec 0109: both stations are on Line 1 and the shops have spawn links', () => {
  for(const id of ['sheppard-yonge-station','north-york-centre-station']){
    const s=city.corridorStations.find(x=>x.id===id);assert.ok(s?.destination,id);
    assert.ok(ground.patchAt(...s.destination));assert.ok(ttcRoute('union-station',id));
  }
  const anchors=villageShopAnchors(landmarks);
  for(const id of ['shop:kinton-ramen','shop:nome-izakaya'])assert.ok(anchors.some(a=>a.id.startsWith(id)),id);
});

test('spec 0109: the storefront buildings stop the camera', () => {
  const volumes=shopCameraVolumes(landmarks,(x,z)=>ground.at(x,z)).filter(v=>shops.some(s=>s.osmId===v.id)); // spec 0127 fronts a block downtown too
  assert.equal(volumes.length,shops.length);
  for(const v of volumes)assert.ok(v.height-v.minHeight>5&&v.height-v.minHeight<30,`${v.id}: ${v.height-v.minHeight}`);
});

test('spec 0109: each street wall faces out of its building, so the paving in front of it is outside', () => {
  const walls=frontedWalls([3400,-13800,5600,-11400]);
  assert.equal(walls.length,shops.reduce((n,s)=>n+s.fronts.length,0));
  const inside=([x,z],r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])hit=!hit;return hit;};
  for(const w of walls){const [ax,az,bx,bz]=w.line,p=[(ax+bx)/2+w.normal[0],(az+bz)/2+w.normal[1]];assert.ok(!inside(p,records.get(w.osmId).points),`${w.osmId}`);}
});

test('spec 0109 (revisão 1): on a sloping street every shop stands on its own sidewalk', () => {
  const at=(x,z)=>ground.at(x,z);let steep=0;
  for(const id of [30826663,32333513,111776347,79418485]){
    const l=records.get(id),[ox,oz]=landmarkOrigin(l),y0=landmarkBaseY(l,at),layout=villageShopLayout(l);
    const glass=[];buildVillageShop(l,'near',{ground:(x,z)=>at(x+ox,z+oz)-y0}).traverse(o=>{if(o.isMesh&&o.name.endsWith(':shop-glass')){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)glass.push([p.getX(i)+ox,p.getY(i)+y0,p.getZ(i)+oz]);}});
    for(const f of layout.fronts)for(const u of f.units){
      const t=unitDoor(u),x=f.a[0]+f.d[0]*t,z=f.a[1]+f.d[1]*t,g=at(x+f.normal[0]*1.2,z+f.normal[1]*1.2);
      const foot=Math.min(...glass.filter(p=>Math.hypot(p[0]-x,p[2]-z)<1.3).map(p=>p[1]))-g;
      assert.ok(foot>-.6&&foot<.35,`${u.name}: its door is ${foot.toFixed(2)} m over the sidewalk`);steep++;
    }
  }
  assert.ok(steep>=40,`${steep} shops`);
});

test('spec 0109 (revisão 1): the Mapo Gamjatang and Mujae blocks have their own look, in the order of their numbers', () => {
  const row=id=>villageShopLayout(records.get(id)).fronts[0].units.map(u=>u.name);
  assert.deepEqual(row(661193593),['3rd Mom Spicy Hot Pot','Mujae Korean Bistro','','Spring Garden Convenience','Pat Spring Garden Mart']);
  assert.deepEqual(row(661193601),['Pizzaiolo','Barburrito']);assert.deepEqual(row(665169298),['Pita Lite','Bake Code']);
  for(const id of Object.keys(SHOP_LOOKS).filter(k=>SHOP_LOOKS[k].wall))for(const u of villageShopLayout(records.get(Number(id))).fronts[0].units)assert.ok(u.look,`${id} ${u.name}`);
  // The patios are solid, but the way to each door is open and nobody spawns inside one.
  const solid=shopPatioObstacles(landmarks),hit=(x,z,r)=>solid.some(o=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z;return Math.abs(dx*c-dz*s)<o.halfX+r&&Math.abs(dx*s+dz*c)<o.halfZ+r;});
  assert.ok(solid.length>=20);
  for(const id of ['shop:mapo-gamjatang','shop:mujae-korean-bistro','shop:pizzaiolo']){
    const a=villageShopAnchors(landmarks).find(x=>x.id===id);assert.ok(a,id);
    for(let d=0;d<=4;d+=.25)assert.ok(!hit(a.position[0]-Math.sin(a.yaw)*Math.min(d,2.6),a.position[1]-Math.cos(a.yaw)*Math.min(d,2.6),.35),`${id} at ${d} m`);
  }
});

test('spec 0109 (revisão 2): every storefront model has a body, also the complex with no shop', () => {
  for(const shop of shops)for(const detail of ['near','far']){
    const bytes=readFileSync(new URL(`../public/assets/landmarks/shop-${shop.osmId}-${detail}.glb`,import.meta.url));
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
    assert.ok(json.meshes?.length,`${shop.osmId} ${detail}`);
    for(const mesh of json.meshes)for(const p of mesh.primitives){const {min,max}=json.accessors[p.attributes.POSITION];
      assert.ok(max.some((v,i)=>v>min[i]),`${shop.osmId} ${detail}: an empty model`);}
  }
});

test('spec 0109 (revisão 2): cars drive both ways on Yonge and Sheppard, stop for the light and never meet in the crossing', () => {
  const {crossDrives}=read('public/data/toronto-overview.json'),plan=crossingTrafficPlan(crossDrives);
  assert.equal(plan.routes.length,8);
  for(const r of plan.routes){assert.ok(r.length>1700,`${r.id} ${r.length}`);assert.ok(r.stop>300&&r.stop<r.length-300,`${r.id} stops at ${r.stop}`);}
  const ahead=(id,axis)=>{const p=plan.routes.find(r=>r.id===id).points;return Math.sign(p.at(-1)[axis]-p[0][axis]);};
  assert.equal(ahead('yonge-up-0',1),1);assert.equal(ahead('yonge-down-0',1),-1);assert.equal(ahead('sheppard-up-0',0),1);assert.equal(ahead('sheppard-down-0',0),-1);
  const traffic=createTraffic(plan,{maxCars:112,scatter:true}),phase=new Map(plan.routes.map(r=>[r.id,r.phase]));let waited=0;
  for(let i=0;i<3000;i++){
    traffic.step(.1);waited+=traffic.cars.some(c=>c.v===0)?1:0;
    if(i>100&&i%5===0){const here=traffic.cars.filter(c=>Math.hypot(c.x-CROSSING.x,c.z-CROSSING.z)<40);
      for(const a of here)for(const b of here)if(phase.get(a.route)<phase.get(b.route))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2.4,`${a.route} and ${b.route} at step ${i}`);}
  }
  assert.ok(waited>300,'cars wait at the light');assert.ok(traffic.cars.length>80,'the streets stay busy');
  for(let t=0;t<60;t+=.5){const [a,b]=crossingLights(t);assert.ok(a==='red'||b==='red');}
});

test('spec 0109 (revisão 3): her feet stand on the kerbs, the sidewalks and the asphalt, not under them', () => {
  const world={city,bbox:city.bbox},footing=createStreetFooting();let kerbs=0,most=0;
  for(const [k,body] of bodies.entries()){
    if(k%3&&!body.roads.some(r=>r.name==='Spring Garden Avenue'))continue; // every third square, and the street of the report
    const sector=corridorWorld({...world,features:[]},body),plan=streetPlan(sector,body.bounds),started=performance.now();
    const drop=footing.add('square',body.bounds,streetFootprint(sector,plan.kerbs));
    most=Math.max(most,performance.now()-started);
    for(const run of plan.kerbs)for(let i=0;i<run.points.length;i+=5){const p=run.points[i];
      const on=[p.x+p.nx*.085,p.z+p.nz*.085];kerbs++;
      assert.ok(Math.abs(footing.foot(...on)-LIFT.kerb)<1e-9,`a foot on the kerb of ${run.osmId}`);
      assert.ok(footing.body(...on)>.08&&footing.body(...on)<=LIFT.kerb);}
    // No jolt: her root moves less than 3 cm for a 5 cm step across a kerb.
    const p=plan.kerbs.find(r=>r.points.length>8)?.points[4];
    if(p)for(let d=-1;d<1.2;d+=.05)assert.ok(Math.abs(footing.body(p.x+p.nx*(d+.05),p.z+p.nz*(d+.05))-footing.body(p.x+p.nx*d,p.z+p.nz*d))<.03);
    drop();
  }
  assert.ok(kerbs>1000);assert.ok(most<120,`${most} ms`);
  assert.equal(footing.foot(4389,-12487),0,'nothing is left behind once a square goes');
});

test('spec 0109 (revisão 4): Five Guys stands beside Omni Palace on Yonge St, with a wide front', () => {
  const l=records.get(111776347),names=new Map(l.features.map(f=>[f.osmId,f.tags.name])),layout=villageShopLayout(l);
  assert.ok(!places.remove.includes(6680640252)&&!places.remove.includes(6680696883),'two open places under one unit number are neighbours');
  assert.equal(names.get(6680696883),'Jimmy the Greek');
  const front=layout.fronts.find(f=>f.units.some(u=>u.name==='Five Guys')),u=front.units.find(k=>k.name==='Five Guys');
  assert.ok(u.t1-u.t0>9);assert.ok(front.normal[0]<-.9,'it faces Yonge St');assert.equal(u.sign,'FIVE GUYS');
  const [node]=l.features.filter(f=>f.osmId===6680640252),at=[front.a[0]+front.d[0]*u.at,front.a[1]+front.d[1]*u.at];
  assert.ok(Math.hypot(at[0]-node.point[0],at[1]-node.point[1])<6,'where it is mapped');
  const other=layout.fronts.find(f=>f.units.some(k=>k.name==='Omni Palace'));
  assert.ok(Math.hypot(other.b[0]-front.a[0],other.b[1]-front.a[1])<6,'next door to Omni Palace');
  assert.equal(layout.upper.find(k=>k.osmId===6680701488).sign,'THAI EXPRESS','an accent never eats its letter');
  // The patio is solid, with a way in, and stands on the sidewalk.
  const bars=shopPatioObstacles([l]);assert.ok(bars.length>=3);
  const d=unitDoor(u),door=[front.a[0]+front.d[0]*d,front.a[1]+front.d[1]*d];
  for(let out=.4;out<4;out+=.2){const p=[door[0]+front.normal[0]*out,door[1]+front.normal[1]*out];for(const b of bars)assert.ok(Math.hypot(b.x-p[0],b.z-p[1])>.3);}
});
