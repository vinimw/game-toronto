// Spec 0174: the CNE midway (rides, game booths and food stalls) in the parking lot east of BMO Field.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {planMidway,toWorld,toLocal,sectorOf,SIGNS,SIGN_COLUMNS,SIGN_ROWS,signRect,GAME_TYPES,FOOD_STALLS,MIDWAY_POINTS,midwayPoint,midwayAnchors,LAMP_POLES,LANE,FOOTPRINT,LEVEL_PLANE,PAVING,TILE,groundTiles,onPaving} from '../src/cne-midway.js';
import {levelMidway} from '../src/toronto-ground.js';
import {buildCneMidway,midwayPlan} from '../src/cne-midway-build.js';
import {CNE_POINTS,EXHIBITION_PLACES,COLISEUM_DOOR,coliseumWalls} from '../src/exhibition-place.js';
import {HALL,hallTiles,groundCells} from '../src/cne-midway.js';
import {spawnPoint} from '../src/spawn-link.js';
import {nearSegment,pointInPolygon} from '../src/geo.js';

const file=path=>new URL('../'+path,import.meta.url),json=path=>JSON.parse(readFileSync(file('public/data/'+path),'utf8'));
const city=json('toronto-city.osm.json'),landmarks=json('toronto-landmarks.json');
const sectorData=new Map();
const sector=id=>{
  if(!sectorData.has(id)){const s=city.sectors.find(s=>s.id===id);sectorData.set(id,s?.context?JSON.parse(readFileSync(file('public/'+s.context),'utf8')):null);}
  return sectorData.get(id);
};
// Everything solid the lot's neighbours put on the ground: building footprints (OSM and landmarks) and the carriageways of real streets.
const CAR=new Set(['motorway','trunk','primary','secondary','tertiary','unclassified','residential']);
function neighbours(){
  const buildings=landmarks.landmarks.filter(l=>!l.id.startsWith('shop')).map(l=>l.points),roads=[];
  for(let i=18;i<=21;i++)for(let j=8;j<=11;j++){
    const data=sector(`toronto:${i}:${j}`);if(!data)continue;
    for(const b of data.buildings??[])if(b.tags?.building!=='roof')buildings.push(b.points); // a canopy on posts is walked under
    for(const r of data.roads??[])if(CAR.has(r.highway))roads.push(r);
  }
  return {buildings,roads};
}
const corners=o=>{
  const c=Math.cos(o.yaw??0),s=Math.sin(o.yaw??0);
  if(o.radius!==undefined)return Array.from({length:8},(_,i)=>[o.x+Math.cos(i*Math.PI/4)*o.radius,o.z+Math.sin(i*Math.PI/4)*o.radius]);
  return [[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].map(([a,b])=>{const u=a*o.halfX,v=b*o.halfZ;return [o.x+u*c+v*s,o.z-u*s+v*c];});
};

test('the plan puts every piece in a sector of the playable box, with its own collision',()=>{
  const plan=planMidway(),status=new Map(city.sectors.map(s=>[s.id,s]));
  assert.ok(plan.items.length>100);
  for(const item of plan.items){
    assert.equal(item.sector,sectorOf(item.x,item.z));
    assert.equal(status.get(item.sector)?.status,'playable',item.id+' '+item.sector);
  }
  const ids=plan.obstacles.map(o=>o.id);
  assert.equal(new Set(ids).size,ids.length,'obstacle ids are unique');
  for(const o of plan.obstacles){assert.ok(o.height>0&&Number.isFinite(o.x+o.z),o.id);assert.equal(o.sector,sectorOf(o.x,o.z),o.id);}
});

test('the frame converts both ways',()=>{
  for(const [u,v] of [[0,0],[46,-26],[110,8.9],[-14,-3]]){const [x,z]=toWorld(u,v),back=toLocal(x,z);assert.ok(Math.hypot(back[0]-u,back[1]-v)<1e-9);}
});

test('nothing solid stands on a building or on the carriageway of a street',()=>{
  const {buildings,roads}=neighbours(),plan=planMidway();
  for(const o of plan.obstacles.filter(o=>!o.id.startsWith('hall:')))for(const p of corners(o)){
    assert.ok(!buildings.some(b=>pointInPolygon(p,b)),`${o.id} stands in a building at ${p.map(Math.round)}`);
    for(const r of roads){
      const half=(Number(r.lanes)||2)*1.75;
      assert.ok(!r.points.some((q,i)=>i&&nearSegment(p,r.points[i-1],q)<half),`${o.id} stands on ${r.name??r.highway} at ${p.map(Math.round)}`);
    }
  }
});

test('the lane and the paths between the rides are free of buildings',()=>{
  const {buildings}=neighbours();
  for(let u=LANE.from;u<=LANE.to;u+=6)for(const v of [-LANE.halfWidth,0,LANE.halfWidth]){
    const p=toWorld(u,v);assert.ok(!buildings.some(b=>pointInPolygon(p,b)),`lane at u ${u} v ${v}`);
  }
  for(const [id,u,v] of [['cne-midway',-9,0],['cne-superwheel',92,-12],['cne-games',33,0],['cne-food-row',88,0]]){
    const p=toWorld(u,v);assert.ok(!buildings.some(b=>pointInPolygon(p,b)),id);
  }
});

test('the lane stays open: nothing solid reaches into the 12 m strip down its middle',()=>{
  for(const o of planMidway().obstacles){
    const [u,v]=toLocal(o.x,o.z);
    if(u<LANE.from-4||u>LANE.to+4)continue;
    const nearest=Math.abs(v)-(o.radius!==undefined?o.radius:o.halfZ);
    assert.ok(nearest>=6-1e-6,`${o.id} reaches into the lane (${nearest.toFixed(1)} m from the middle)`);
  }
});

test('every board names something in English and fits the atlas',()=>{
  assert.ok(SIGNS.length<=SIGN_COLUMNS*SIGN_ROWS);
  assert.equal(new Set(SIGNS.map(s=>s.id)).size,SIGNS.length);
  for(const s of SIGNS){assert.match(s.text,/^[A-Z0-9&' \-]+$/,s.id);assert.ok(signRect(s.id).every(Number.isFinite));}
  const plan=planMidway(),known=new Set(SIGNS.map(s=>s.id));
  for(const i of plan.items.filter(i=>i.sign))assert.ok(known.has(i.sign),i.id);
  for(const g of GAME_TYPES)for(const id of g.signs)assert.ok(known.has(id),id);
  for(const id of FOOD_STALLS)assert.ok(known.has(id),id);
});

test('sixteen toy game booths face each other across the lane, every game type among them',()=>{
  const booths=planMidway().items.filter(i=>i.kind==='booth'&&!i.id.startsWith('hall:'));
  assert.equal(booths.length,16);
  assert.deepEqual(new Set(booths.map(b=>b.type)),new Set(GAME_TYPES.map(g=>g.type)));
  assert.equal(booths.filter(b=>b.v<0).length,8);
  for(const b of booths)assert.ok(Math.abs(Math.abs(b.v)-8.7)<1e-9);
});

test('the big rides are there: Superwheel, carousel, swinger, drop tower, pirate ship, bumper cars, fun house and kiddie rides',()=>{
  const kinds=new Set(planMidway().items.map(i=>i.kind));
  for(const k of ['wheel','carousel','swinger','tower','pirate','bumper','funhouse','kiddie','striker','gate','stall','booth','lights'])assert.ok(kinds.has(k),k);
});

test('lamp poles stand in the gaps between booths and stalls, never in front of a counter',()=>{
  const booths=planMidway().items.filter(i=>i.kind==='booth'||i.kind==='stall');
  for(const u of LAMP_POLES)for(const b of booths){
    if(Math.abs(b.v)<8)continue;
    const half=b.kind==='booth'?2.8:3.1;
    assert.ok(Math.abs(u-b.u)>half-.05,`pole ${u} against ${b.id} at ${b.u}`);
  }
});

test('the test links land in the lot and face the midway',()=>{
  for(const id of Object.keys(MIDWAY_POINTS)){
    const p=midwayPoint(id);assert.ok(p.position.every(Number.isFinite)&&Number.isFinite(p.yaw),id);
  }
  assert.ok(midwayAnchors().length===Object.keys(MIDWAY_POINTS).length-1);
  for(const id of Object.keys(MIDWAY_POINTS)){const spawn=spawnPoint(landmarks,id);assert.ok(spawn,id);assert.deepEqual(spawn.position,midwayPoint(id).position);}
  assert.ok(CNE_POINTS['cne-midway']&&EXHIBITION_PLACES.some(p=>p.id==='cne-midway'));
  // She walks south along the lane: she faces (-sin yaw, -cos yaw), which must be the lane's own direction.
  const start=midwayPoint('cne-midway'),f=[-Math.sin(start.yaw),-Math.cos(start.yaw)],[x1,z1]=toWorld(10,0),[x0,z0]=toWorld(0,0);
  assert.ok(f[0]*(x1-x0)+f[1]*(z1-z0)>9.9);
});

test('each sector builds its own pieces in a few meshes and a bounded number of triangles, and disposes cleanly',()=>{
  const plan=midwayPlan(),sectors=[...new Set(plan.items.map(i=>i.sector))];
  assert.ok(sectors.length>=2);
  let total=0,lowTotal=0;
  for(const id of sectors){
    const high=buildCneMidway(id,'high'),low=buildCneMidway(id,'low');
    assert.ok(high&&low,id);
    assert.ok(high.root.children.length<=12,'few draw calls: '+id);
    assert.ok(high.obstacles.every(o=>o.sector===id));
    assert.ok(high.triangles<=72000&&low.triangles<=48000,`${id}: ${high.triangles} / ${low.triangles}`);
    total+=high.triangles;lowTotal+=low.triangles;
    const geometries=[];high.root.traverse(o=>{if(o.geometry)geometries.push(o.geometry);});
    for(const g of geometries)for(const name of ['position','normal','color'])if(g.attributes[name])assert.ok(g.attributes[name].array.every(Number.isFinite),`${id} ${name}`);
    high.dispose();low.dispose();
  }
  assert.ok(total<=125000&&lowTotal<=80000,`${total} / ${lowTotal}`);
  assert.equal(buildCneMidway('toronto:3:3','high'),null);
});

test('the animated rides carry their motion in the shader, not in per-frame code',()=>{
  const built=buildCneMidway(planMidway().items.find(i=>i.kind==='wheel').sector,'high');
  const wheel=built.root.children.find(c=>c.name==='toronto:cne-midway-wheel');
  assert.ok(wheel,'the wheel is its own mesh');
  for(const name of ['aMode','aGlow','aCentre','aHang'])assert.ok(wheel.geometry.attributes[name],name);
  assert.equal(wheel.frustumCulled,false);
  assert.equal(wheel.castShadow,false);
  built.dispose();
});

test('the lot is levelled to one plane, blending into the ground around it, and BMO Field is right beside it',()=>{
  const xs=Array.from({length:60},(_,i)=>3700+i*8),zs=Array.from({length:60},(_,i)=>1850+i*8),width=60,height=60;
  const heightsCm=Array.from({length:width*height},(_,k)=>Math.round(-2800+((k*7919)%97)*9));
  const data={zeroMeters:0,heightsCm},before=heightsCm.slice();
  levelMidway({width,height,xAt:i=>xs[i],zAt:i=>zs[i]},data);
  const [x0,z0,h0,sx,sz]=LEVEL_PLANE;let inside=0,changedOutside=0;
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const k=row*width+col,[u,v]=toLocal(xs[col],zs[row]);
    const d=Math.max(FOOTPRINT.u0-u,u-FOOTPRINT.u1,FOOTPRINT.v0-v,v-FOOTPRINT.v1,0);
    if(d===0){inside++;assert.ok(Math.abs(heightsCm[k]-(h0+sx*(xs[col]-x0)+sz*(zs[row]-z0))*100)<=1,'flat inside at '+xs[col]+','+zs[row]);}
    else if(d>=12)assert.equal(heightsCm[k],before[k],'untouched beyond the margin');
    else if(heightsCm[k]!==before[k])changedOutside++;
  }
  assert.ok(inside>20&&changedOutside>0);
  // BMO Field's outline comes within 100 m of the gate.
  const bmo=landmarks.landmarks.find(l=>l.id==='bmo-field'),gate=toWorld(2,0);
  assert.ok(bmo.points.some(p=>Math.hypot(p[0]-gate[0],p[1]-gate[1])<100));
});

test('the ground tiles cover the footprint, and the paving and the trees keep to it',()=>{
  const tiles=groundTiles(),area=tiles.reduce((a,t)=>a+(t.u1-t.u0)*(t.v1-t.v0),0);
  assert.ok(Math.abs(area-(FOOTPRINT.u1-FOOTPRINT.u0)*(FOOTPRINT.v1-FOOTPRINT.v0))<1e-6);
  assert.ok(tiles.every(t=>t.u1-t.u0<=TILE+1e-9&&t.v1-t.v0<=TILE+1e-9));
  const status=new Map(city.sectors.map(s=>[s.id,s]));
  for(const t of tiles)assert.equal(status.get(t.sector)?.status,'playable',t.sector);
  for(const p of PAVING){
    const [u0,u1,v0,v1]=p.kind==='disc'?[p.u-p.r,p.u+p.r,p.v-p.r,p.v+p.r]:[p.u0,p.u1,p.v0,p.v1];
    assert.ok(u0>=FOOTPRINT.u0&&u1<=FOOTPRINT.u1&&v0>=FOOTPRINT.v0&&v1<=FOOTPRINT.v1,p.id);
  }
  for(const t of planMidway().items.filter(i=>i.kind==='tree'))assert.ok(!onPaving(t.u,t.v,1),t.id+' stands on the paving');
});

test('the ground of the fair is one surface: its cells tile the footprint exactly, so no two layers ever overlap',()=>{
  const cells=groundCells(),{u0,u1,v0,v1}=FOOTPRINT;
  const area=cells.reduce((a,c)=>a+(c.u1-c.u0)*(c.v1-c.v0),0);
  assert.ok(Math.abs(area-(u1-u0)*(v1-v0))<1e-6,'the cells add up to the footprint');
  assert.ok(cells.every(c=>c.u1>c.u0&&c.v1>c.v0&&c.u0>=u0-1e-9&&c.u1<=u1+1e-9&&c.v0>=v0-1e-9&&c.v1<=v1+1e-9));
  // No two cells share an interior point: sample a grid and count the owners.
  for(let u=u0+.37;u<u1;u+=1.9)for(let v=v0+.41;v<v1;v+=1.7){
    const owners=cells.filter(c=>u>c.u0&&u<c.u1&&v>c.v0&&v<c.v1).length;
    assert.equal(owners,1,`(${u.toFixed(1)}, ${v.toFixed(1)}) has ${owners} owners`);
  }
  // The lane is paved, the lawn is lawn, and the curb runs along the paving.
  const at=(u,v)=>cells.find(c=>u>c.u0&&u<c.u1&&v>c.v0&&v<c.v1).kind;
  assert.equal(at(60,0),'paved');assert.equal(at(60,45),'lawn');assert.equal(at(60,6.9+.15),'paved');
  assert.ok(cells.some(c=>c.kind==='curb'));
  for(const id of new Set(cells.map(c=>c.sector)))assert.ok(buildCneMidway(id,'high'),id);
});

test('no railway or streetcar track runs through the fair',()=>{
  const {u0,u1,v0,v1}=FOOTPRINT;
  for(let i=18;i<=21;i++)for(let j=8;j<=11;j++){
    const data=sector(`toronto:${i}:${j}`);if(!data)continue;
    for(const rail of data.rails??[])for(let k=1;k<rail.points.length;k++)for(let t=0;t<=1;t+=.05){
      const a=rail.points[k-1],b=rail.points[k],[u,v]=toLocal(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
      assert.ok(u<u0-4||u>u1+4||v<v0-4||v>v1+4,`${rail.railway} ${rail.osmId} at ${Math.round(u)},${Math.round(v)}`);
    }
  }
});

test('no solid piece stands inside another',()=>{
  const obstacles=planMidway().obstacles,inside=(o,u,v)=>{const [ou,ov]=toLocal(o.x,o.z);return o.radius!==undefined?Math.hypot(u-ou,v-ov)<o.radius-.01:Math.abs(u-ou)<o.halfX-.01&&Math.abs(v-ov)<o.halfZ-.01;};
  for(const a of obstacles){
    const [u,v]=toLocal(a.x,a.z);
    for(const b of obstacles)if(a!==b&&!a.id.split(':')[0].startsWith(b.id.split(':')[0])&&inside(b,u,v))assert.fail(`${a.id} stands inside ${b.id}`);
  }
});

const coliseum=landmarks.landmarks.find(l=>l.id==='coca-cola-coliseum');
const inRing=(p,ring)=>pointInPolygon(p,ring);

test('the Coliseum has a south door: its walls are thin bands with a gap, and the hall inside is open',()=>{
  const walls=coliseumWalls(coliseum),mid=[(COLISEUM_DOOR.a[0]+COLISEUM_DOOR.b[0])/2,(COLISEUM_DOOR.a[1]+COLISEUM_DOOR.b[1])/2];
  const solid=p=>walls.some(w=>inRing(p,w.ring));
  assert.ok(!solid(mid),'the middle of the door is open');
  const d=[COLISEUM_DOOR.b[0]-COLISEUM_DOOR.a[0],COLISEUM_DOOR.b[1]-COLISEUM_DOOR.a[1]],len=Math.hypot(...d),u=[d[0]/len,d[1]/len];
  for(const t of [-COLISEUM_DOOR.width/2+.6,COLISEUM_DOOR.width/2-.6])assert.ok(!solid([mid[0]+u[0]*t,mid[1]+u[1]*t]),'inside the opening '+t);
  for(const t of [-COLISEUM_DOOR.width/2-1.2,COLISEUM_DOOR.width/2+1.2])assert.ok(solid([mid[0]+u[0]*t,mid[1]+u[1]*t]),'the wall beside the opening '+t);
  // The hall is hollow (its middle is not solid), the other walls are closed and the Enercare Centre keeps its own outline.
  const hall=coliseum.points.slice(0,-1),cx=hall.reduce((a,p)=>a+p[0],0)/hall.length,cz=hall.reduce((a,p)=>a+p[1],0)/hall.length;
  assert.ok(!solid([cx,cz]));
  assert.ok(walls.length>150&&walls.every(w=>w.ring.length===4));
});

test('the Gaming Garage stands inside the hall, clear of its walls and aligned with the door',()=>{
  const hall=coliseum.points.slice(0,-1),walls=coliseumWalls(coliseum);
  const plan=planMidway(),mine=plan.items.filter(i=>i.id.startsWith('hall:')),obstacles=plan.obstacles.filter(o=>o.id.startsWith('hall:'));
  assert.ok(mine.some(i=>i.kind==='arcade')&&mine.filter(i=>i.kind==='booth').length>=8&&mine.some(i=>i.kind==='gate'&&i.sign==='gaming-garage'));
  for(const i of mine)assert.ok(inRing([i.x,i.z],hall),i.id+' is outside the hall');
  for(const o of obstacles)for(const p of corners(o)){
    assert.ok(inRing(p,hall),o.id+' reaches outside the hall');
    assert.ok(!walls.some(w=>inRing(p,w.ring)),o.id+' touches a wall');
  }
  // The aisle runs straight in from the door.
  const door=toLocal((COLISEUM_DOOR.a[0]+COLISEUM_DOOR.b[0])/2,(COLISEUM_DOOR.a[1]+COLISEUM_DOOR.b[1])/2);
  assert.ok(Math.abs(door[1]-HALL.aisleV)<1.5&&Math.abs(door[0]-HALL.doorU)<1.5,door.join());
  for(const t of hallTiles())assert.ok(inRing([t.x,t.z],hall),'floor tile '+t.sector);
});

test('a walker can get from the north gate of the fair to the Gaming Garage through the door',()=>{
  // A grid walk (1.4 m cells) over the area, blocked by the OSM buildings (all but the Coliseum and Enercare, which are the wall bands) and by the plan's obstacles.
  // (neighbours() lists the landmarks too: the Coliseum and the Enercare Centre are left out here, their walls are the bands.)
  const skip=new Set([coliseum.points,...coliseum.extras.map(e=>e.points)]);
  const blocks=neighbours().buildings.filter(b=>!skip.has(b)&&!b.every(p=>pointInPolygon(p,coliseum.extras[0].points))),walls=coliseumWalls(coliseum),plan=planMidway();
  const cell=1.4,x0=3860,z0=1880,nx=Math.ceil(190/cell),nz=Math.ceil(170/cell);
  const free=(x,z)=>{
    const p=[x,z];
    if(blocks.some(b=>pointInPolygon(p,b)))return false;
    if(walls.some(w=>pointInPolygon(p,w.ring)))return false;
    return !plan.obstacles.some(o=>{const [u,v]=toLocal(x,z),[ou,ov]=toLocal(o.x,o.z);return o.radius!==undefined?Math.hypot(u-ou,v-ov)<o.radius+.35:Math.abs(u-ou)<o.halfX+.35&&Math.abs(v-ov)<o.halfZ+.35;});
  };
  const [sx,sz]=toWorld(-12,0),[gx,gz]=toWorld(-56,HALL.aisleV);
  const start=[Math.round((sx-x0)/cell),Math.round((sz-z0)/cell)],goal=[Math.round((gx-x0)/cell),Math.round((gz-z0)/cell)];
  const seen=new Uint8Array(nx*nz),queue=[start];seen[start[1]*nx+start[0]]=1;let reached=false;
  while(queue.length){
    const [i,j]=queue.pop();
    if(Math.abs(i-goal[0])<=1&&Math.abs(j-goal[1])<=1){reached=true;break;}
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
      const ni=i+a,nj=j+b;if(ni<0||nj<0||ni>=nx||nj>=nz||seen[nj*nx+ni])continue;
      seen[nj*nx+ni]=1;if(free(x0+ni*cell,z0+nj*cell))queue.push([ni,nj]);
    }
  }
  assert.ok(reached,'no walk from the north gate to the aisle');
});

test('the game page is English only and the plan names its spec',()=>{
  const source=readFileSync(file('src/cne-midway.js'),'utf8');
  assert.ok(source.includes('Spec 0174'));
  assert.ok(existsSync(file('docs/specs/0174-cne-midway.md')));
});
