// V9 Centre Island expansion (docs/specs/0075): the plan of Centreville, the gardens and the beach, the land south of
// the lagoon, the footbridges, and a walk from the ferry dock to every part of it (pedestrian connectivity).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createWater,createSurfaces} from '../src/waterfront-geo.js';
import {createWaterfront} from '../src/toronto-waterfront.js';
import {torontoGround} from '../src/toronto-ground.js';
import {createObstacleGrid,polygonObstacle} from '../src/world-obstacles.js';
import {planCentreville,islandLandmarks,planBeachFurniture,RIDE_TYPES} from '../src/centreville.js';
import {ferryRegistry} from '../src/ferry.js';
import {pointInPolygon} from '../src/geo.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const data=json('toronto-waterfront.json'),city=json('toronto-city.osm.json'),terrain=json('toronto-terrain.json');
const island=data.island,plan=planCentreville(island);
const water=createWater(data,terrain.zeroMeters);

test('the plan: Centreville rides, gardens, beach, fences and the footbridges, all from OSM inside the box',()=>{
  const [w,n,e,s]=island.box;assert.deepEqual([w,n,e,s],[6650,3150,7700,4260]);
  const names=plan.rides.map(r=>r.name);
  for(const must of ['Ferris Wheel','Antique Carousel','Toronto Island Mine Coaster','Log Flume Ride','William Meany Maze','Far Enough Farm',"Aunt Hilda's Twirling Tea Cups",'Scrambler'])
    assert.ok(names.includes(must),'ride: '+must);
  assert.ok(plan.rides.length>=24&&plan.gardens.length>=40&&plan.fences.length>=50&&plan.bridges.length>=8);
  for(const r of plan.rides){assert.ok(RIDE_TYPES[r.kind],r.kind);assert.ok(r.centre[0]>w&&r.centre[0]<e&&r.centre[1]>n&&r.centre[1]<s,r.id+' inside the box');}
  assert.ok(plan.beaches.some(b=>b.name==='Manitou Beach'),'the beach of OSM relation 1463388');
  assert.ok(plan.gardens.every(g=>g.flowers.length>0),'every bed has flowers');
  assert.deepEqual(planCentreville(island).gardens[3].flowers[0],plan.gardens[3].flowers[0],'seeded: the same park every visit');
});

test('landmarks: the map lists the wheel, the carousel, the coaster, the flume, the maze, the farm and the beach',()=>{
  const marks=islandLandmarks(island);
  for(const name of ['Ferris Wheel','Antique Carousel','Toronto Island Mine Coaster','Log Flume Ride','William Meany Maze','Far Enough Farm','Centre Island Beach',"Franklin Children's Garden"])
    assert.ok(marks.some(m=>m.name===name),name);
  assert.equal(new Set(marks.map(m=>m.id)).size,marks.length,'unique ids');
});

test('the land south of the lagoon is dry, the lagoon and the open lake are water, the beach reaches the shore',()=>{
  assert.ok(data.islands.length>=2,'Middle Island and the long land south of the lagoon, with the islets');
  for(const [name,p] of Object.entries({garden:[7121,3968],franklin:[7191,3936],beach:[7139,4118],maze:[7262,3850]}))assert.equal(water.contains(...p),false,name);
  for(const [name,p] of Object.entries({lagoon:[7150,3700],lake:[7139,4240]}))assert.equal(water.contains(...p),true,name);
  const manitou=plan.beaches.find(b=>b.name==='Manitou Beach');
  assert.ok(planBeachFurniture(manitou,(x,z)=>water.contains(x,z)).length>40,'umbrellas and lifeguard stands on the sand');
  assert.ok(planBeachFurniture(manitou,(x,z)=>water.contains(x,z)).every(i=>!water.contains(i.x,i.z)),'none in the water');
});

// ---- A walk from the dock: a flood fill over the world's own collision (water, bridges, fences, rides, buildings). ----
const ground=torontoGround(terrain,city.terrainBox,{water:data});
const surfaces=createSurfaces(data,ground.at,water);
const wf=createWaterfront(data,{ground,water,surfaces,quality:'balanced'});
const grid=createObstacleGrid();
for(const o of wf.obstacles)grid.add(o);
const sectorDir=new URL('../public/data/toronto-context/',import.meta.url);
for(const file of readdirSync(sectorDir)){
  const m=/toronto_(\d+)_(\d+)\.json/.exec(file);if(!m)continue;
  const col=+m[1],row=+m[2];if(col<33||col>38||row<15||row>21)continue;
  const body=JSON.parse(readFileSync(new URL(file,sectorDir),'utf8'));
  for(const b of body.buildings??[]){const ring=b.points.slice(0,-1);if(ring.length>2)grid.add(polygonObstacle('b:'+b.osmId,ring,{kind:'building'}));}
}
const land=(x,z)=>!water.contains(x,z)||(()=>{const s=surfaces.at(x,z);return Boolean(s)&&s.kind!=='knoll';})();
const free=(x,z)=>land(x,z)&&!grid.query(x,z,.5); // the avatar's radius is about .35; a finer step than the thinnest wall (.28 + 1.0 m)
test('a walk from the ferry dock reaches Centreville, the gardens, the maze, the beach and the east end',()=>{
  const carrier=ferryRegistry({...city,waterfront:data,ground:{water}}).find(t=>t.kind==='carrier');
  const start=carrier.routes.find(r=>r.id==='centre-island').arrival.spawn;
  const step=1,[w,n,e,s]=island.box,cols=Math.ceil((e-w)/step),rows=Math.ceil((s-n)/step);
  const seen=new Uint8Array(cols*rows),idx=(x,z)=>Math.round((z-n)/step)*cols+Math.round((x-w)/step);
  const stack=[[Math.round((start[0]-w)/step),Math.round((start[1]-n)/step)]];seen[stack[0][1]*cols+stack[0][0]]=1;
  while(stack.length){
    const [i,j]=stack.pop();
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=i+di,b=j+dj;if(a<0||b<0||a>=cols||b>=rows||seen[b*cols+a])continue;
      if(free(w+a*step,n+b*step)){seen[b*cols+a]=1;stack.push([a,b]);}
    }
  }
  const reach=(x,z)=>{for(let d=0;d<=3;d++)for(let di=-d;di<=d;di++)for(let dj=-d;dj<=d;dj++){const k=idx(x,z)+dj*cols+di;if(seen[k])return true;}return false;};
  const targets={ferrisWheel:[7288,3568],carousel:[7261,3545],coaster:[7440,3600],flume:[7450,3520],maze:[7262,3882],franklinGarden:[7121,3994],beach:[7190,4120],beachEast:[7400,3990],beachHouse:[7480,3935],lagoonBridge:[7304,3680]};
  const missed=Object.entries(targets).filter(([,p])=>!reach(...p)).map(([k])=>k);
  assert.deepEqual(missed,[],'not reachable on foot from the dock');
  const farm=plan.rides.find(r=>r.name==='Far Enough Farm'),inFarm=[];
  for(let x=farm.box[0];x<farm.box[2];x+=3)for(let z=farm.box[1];z<farm.box[3];z+=3)if(pointInPolygon([x,z],farm.points.slice(0,-1))&&seen[idx(x,z)])inFarm.push([x,z]);
  assert.ok(inFarm.length>100,'the farm is open ground she can walk on: '+inFarm.length);
  const sealed={carouselPlatform:[7261,3521],lagoonWater:[7150,3700],lake:[7139,4240],insideCoasterFence:[7468,3578]};
  const leaks=Object.entries(sealed).filter(([,p])=>seen[idx(...p)]).map(([k])=>k);
  assert.deepEqual(leaks,[],'solid or water: never reached');
  assert.ok(seen.reduce((a,v)=>a+v,0)>400000,'a continuous park, not an island of a few cells');
});

test('fences and rides are solid; the spawn is free; the pier and the lagoon bridge are walkable',()=>{
  const carrier=ferryRegistry({...city,waterfront:data,ground:{water}}).find(t=>t.kind==='carrier');
  const spawn=carrier.routes.find(r=>r.id==='centre-island').arrival.spawn;
  assert.ok(free(...spawn));
  const solid=wf.obstacles.filter(o=>o.id.startsWith('waterfront:centreville:'));
  assert.ok(solid.length>400,'fences, hedges, rides and umbrellas have collision: '+solid.length);
  assert.ok(solid.some(o=>o.id.includes('ride:828032619')),'the wheel');
  const bridge=data.island.bridges.find(b=>b.osmId===10427151);
  const mid=bridge.points.reduce((a,p)=>[a[0]+p[0]/bridge.points.length,a[1]+p[1]/bridge.points.length],[0,0]);
  assert.ok(water.contains(...mid)&&land(...mid),'the Avenue of the Islands footbridge carries her over the water');
});
