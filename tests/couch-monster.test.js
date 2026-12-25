// Spec 0143: the bronze elephant outside the Art Gallery of Ontario.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {BALL,COUCH_MONSTER,buildCouchMonster,couchMonsterGeometry,couchMonsterObstacles,sculpturePoint} from '../src/couch-monster.js';
import {latLonToLocal,nearSegment,pointInPolygon} from '../src/geo.js';
import {roadHalf,walkHalf} from '../src/toronto-street-art.js';
import {createObstacleGrid,polygonObstacle} from '../src/world-obstacles.js';
import {spawnPoint} from '../src/spawn-link.js';

const json=path=>JSON.parse(readFileSync(new URL('../public/data/'+path,import.meta.url),'utf8'));
const city=json('toronto-city.osm.json'),sector=id=>json(`toronto-context/toronto_${id}.json`),here=sector('29_-1'),north=sector('29_-2');

test('it stands where OSM maps it, in the sector that draws it',()=>{
  const [x,z]=latLonToLocal(43.6540783,-79.3915125,city.origin),[px,pz]=COUCH_MONSTER.point,[w,n,e,s]=here.bounds;
  assert.ok(Math.hypot(x-px,z-pz)<.05);assert.equal(here.sector,COUCH_MONSTER.sector);
  assert.ok(px>w&&px<e&&pz>n&&pz<s);
  assert.equal(buildCouchMonster('toronto:0:0'),null);
});

test('it has the real size, rests on the ball and the trunk, and stays cheap',()=>{
  for(const [quality,most] of [['high',30000],['balanced',30000],['low',10000]]){
    const {geometry,triangles}=couchMonsterGeometry(quality),{min,max}=geometry.boundingBox;
    assert.ok(Math.abs(max.y-COUCH_MONSTER.height)<.15,`${quality} height ${max.y}`);
    assert.ok(Math.abs(max.x-min.x-COUCH_MONSTER.length)<.3,`${quality} length ${max.x-min.x}`);
    assert.ok(Math.abs(min.y)<.05,'nothing floats or sinks');assert.ok(triangles<most,`${quality} ${triangles}`);
    // Apart from the ball, only the trunk comes near the ground.
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)<.6)assert.ok(p.getX(i)>4||Math.hypot(p.getX(i)-BALL.x,p.getZ(i))<=BALL.radius+.01,'only the ball and the trunk touch the pavement');
    assert.ok(p.array.every(Number.isFinite)&&geometry.attributes.normal.array.every(Number.isFinite));
  }
});

test('it leaves the sidewalks and streets free and clears the gallery walls',()=>{
  const corners=[[-.2,-1.2],[4.6,-1.2],[4.6,1.2],[-.2,1.2],[3.6,-2],[3.6,2],[5.6,-1]].map(p=>sculpturePoint(...p));
  for(const data of [here,north])for(const [kind,half] of [['roads',roadHalf],['walks',walkHalf]])for(const f of data[kind]){
    const reach=half({kind:'path',tags:f,points:f.points});
    for(const c of corners)f.points.forEach((q,i)=>i&&assert.ok(nearSegment(c,f.points[i-1],q)>reach,`${kind} ${f.osmId}`));
  }
  // The gallery's solid parts; the glass canopy over the sidewalk starts at 4 m, above the elephant.
  const solid=here.parts.filter(p=>!(p.minHeight>=COUCH_MONSTER.height));
  for(const part of solid)for(const c of corners)assert.equal(pointInPolygon(c,part.points),false,`part ${part.osmId}`);
});

test('it is solid, and the test link stands her in front of it on free ground',()=>{
  const grid=createObstacleGrid();
  for(const o of couchMonsterObstacles())grid.add(o);
  for(const data of [here,north])for(const b of data.buildings)grid.add(polygonObstacle('b'+b.osmId+data.sector,b.points));
  assert.match(grid.query(...sculpturePoint(BALL.x),.3).obstacle.id,/^couch-monster/);
  const at=spawnPoint({landmarks:[]},'couch-monster');assert.ok(at);
  assert.equal(grid.query(...at.position,.6),null,'the spawn is free');
  const [fx,fz]=[-Math.sin(at.yaw),-Math.cos(at.yaw)],[x,z]=sculpturePoint(3.2),d=Math.hypot(x-at.position[0],z-at.position[1]);
  assert.ok(d>5&&d<10);assert.ok((fx*(x-at.position[0])+fz*(z-at.position[1]))/d>.99,'facing it');
});
