// Spec 0114: Riverdale Park, its lookout and its sunset.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import * as THREE from 'three';
import {atSunset,createSunset,domeGeometry,nearSunset,skyDirection,SKY_ASSET,SUN_BEARING,SUN_ELEVATION,SUNSET_AREA,SUNSET_LOOK,SUNSET_RAMP,sunsetAmount} from '../src/sunset.js';
import {createCharacterShadow} from '../src/world-shadows.js';
import {buildRiverdalePark,fenceBays,LOOKOUT,outset} from '../src/riverdale-park.js';
import {roofGeometry} from '../src/riverdale-view.js';
import {setActiveGround,torontoGround} from '../src/toronto-ground.js';
import {createObstacleGrid} from '../src/world-obstacles.js';
import {spawnPoint} from '../src/spawn-link.js';
import {torontoArrivals} from '../src/toronto-objectives.js';
import {metroRegistry,REMOTE_STATIONS} from '../src/metro.js';
import {ttcRoute} from '../src/ttc-network.js';
import {ALL_SHOPS} from '../src/village-shops.js';

const file=path=>new URL('../'+path,import.meta.url),json=path=>JSON.parse(readFileSync(file('public/data/'+path),'utf8'));
const city=json('toronto-city.osm.json'),data=json('toronto-riverdale.json'),landmarks=json('toronto-landmarks.json'),overview=json('toronto-overview.json');
const ground=torontoGround(json('toronto-terrain.json'),city.terrainBox,{roads:overview.roads.filter(r=>!r.walk)});
const BOX=[8200,-3000,9200,-1600],CN_TOWER=landmarks.landmarks.find(l=>l.id==='cn-tower').points[0];
const bearingTo=(x,z)=>(Math.atan2(x-LOOKOUT.x,-(z-LOOKOUT.z))*180/Math.PI+360)%360;
const inRing=([x,z],ring)=>ring.reduce((hit,[ax,az],i)=>{const [bx,bz]=ring[(i+ring.length-1)%ring.length];return (az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax?!hit:hit;},false);

test('the whole area plays and is joined to downtown on foot',()=>{
  const status=new Map(city.sectors.map(s=>[s.id,s]));
  for(let col=BOX[0]/200;col<BOX[2]/200;col++)for(let row=BOX[1]/200;row<BOX[3]/200;row++){
    const s=status.get(`toronto:${col}:${row}`);
    assert.equal(s?.status,'playable',`${col}:${row}`);assert.ok(existsSync(file('public/'+s.context)),s.context);
  }
  // Spec 0119: the area is joined to downtown on foot now, along Bloor St E and the Prince Edward Viaduct: every square from Yonge St to the valley plays.
  for(let col=29;col<BOX[0]/200;col++)for(let row=-14;row<=-10;row++)assert.equal(status.get(`toronto:${col}:${row}`)?.status,'playable',`${col}:${row}`);
});

test('the sunset fades in over 500 m, from either side, and is the whole sunset inside',()=>{
  const [west,north,east,south]=SUNSET_AREA,mid=(north+south)/2;
  assert.equal(sunsetAmount(west-1,mid),0);assert.equal(sunsetAmount(0,0),0);
  assert.equal(sunsetAmount(west+SUNSET_RAMP,mid),1);assert.equal(sunsetAmount(LOOKOUT.x,LOOKOUT.z),1);
  let last=0;for(let x=west;x<=west+SUNSET_RAMP;x+=25){const a=sunsetAmount(x,-2200);assert.ok(a>=last,'it only grows going east');assert.ok(a-last<.12,'and never jumps');last=a;}
  assert.ok(sunsetAmount(west+SUNSET_RAMP/2,-2200)>.4&&sunsetAmount(west+SUNSET_RAMP/2,-2200)<.6);
  assert.equal(sunsetAmount(east+1,mid),0);assert.equal(sunsetAmount(8800,north-1),0);assert.equal(sunsetAmount(8800,south+1),0);
  assert.ok(nearSunset(west-300,mid)&&!nearSunset(west-500,mid),'the park and the view are built a little before');
  // Bloor St E at the viaduct (x 7860) lies in the ramp: neither day nor sunset.
  assert.ok(sunsetAmount(7860,-2290)>0&&sunsetAmount(7860,-2290)<1);
});

test('Broadview Station is on Line 2 and brings her here',()=>{
  const station=metroRegistry(city).find(s=>s.id==='broadview-station');
  assert.ok(station?.ready);assert.ok(REMOTE_STATIONS.has('broadview-station'));
  assert.ok(atSunset(...station.destination));
  assert.equal(ttcRoute('union-station','broadview-station').at(-1).line,2);
  assert.ok(ttcRoute('high-park-station','broadview-station'));
});

test('the test link and the discovery stand at the lookout, facing the CN Tower and the sun',()=>{
  const spawn=spawnPoint(landmarks,'riverdale-park');
  assert.deepEqual(spawn.position,[LOOKOUT.x,LOOKOUT.z]);
  const facing=(-spawn.yaw*180/Math.PI+720)%360;
  assert.ok(Math.abs(facing-bearingTo(...CN_TOWER))<12,`faces ${facing}, tower at ${bearingTo(...CN_TOWER)}`);
  assert.ok(Math.abs(facing-SUN_BEARING)<14);
  const arrival=torontoArrivals({...city,landmarks,riverdale:data}).find(a=>a.id==='riverdale-park');
  assert.ok(arrival.discovery);assert.deepEqual(arrival.destination,[LOOKOUT.x,LOOKOUT.z]);
  assert.ok(!torontoArrivals({...city,landmarks}).some(a=>a.id==='riverdale-park'));
});

test('nothing of the land, the trees or the roofs hides downtown from the lookout',()=>{
  const eye=ground.at(LOOKOUT.x,LOOKOUT.z)+1.6,top=ground.at(...CN_TOWER)+342,reach=Math.hypot(CN_TOWER[0]-LOOKOUT.x,CN_TOWER[1]-LOOKOUT.z);
  const pod=(top-eye)/reach;
  for(let i=0;i<data.trees.length;i+=3){
    const [x,z,h]=data.trees.slice(i,i+3),d=Math.hypot(x-LOOKOUT.x,z-LOOKOUT.z);
    if(Math.abs(bearingTo(x,z)-bearingTo(...CN_TOWER))<2)assert.ok((ground.at(x,z)+h-eye)/d<pod*.5,`tree at ${x},${z}`);
  }
  // The open slope: no tree of the built squares within 60 m ahead, 15 degrees either side of the tower.
  for(const id of ['44_-11','44_-10','43_-11','43_-10'])for(const t of json(`toronto-context/toronto_${id}.json`).trees)
    if(Math.hypot(t.x-LOOKOUT.x,t.z-LOOKOUT.z)<60)assert.ok(Math.abs(bearingTo(t.x,t.z)-bearingTo(...CN_TOWER))>15,`tree at ${t.x},${t.z}`);
  // The slope goes down to the valley.
  assert.ok(ground.at(LOOKOUT.x,LOOKOUT.z)-ground.at(8640,-1900)>15);
});

test('the sunset dresses the lights and gives the day back',()=>{
  const scene=new THREE.Scene(),hemi=new THREE.HemisphereLight(0xf4f1ea,0x6f7a66,1.18),sun=new THREE.DirectionalLight(0xfff0dd,2);
  sun.position.set(-44,63,-32);scene.background=new THREE.Color(0xdfe4e3);scene.fog=new THREE.Fog(0xdfe4e3,360,3600);
  const shadow=createCharacterShadow(scene,sun),sunset=createSunset(scene,{hemi,sun,shadow},{load:()=>new THREE.Texture()});
  const glow=[],evening=[];sunset.attach({skyline:{setGlow:v=>glow.push(v)},landmarks:{setEvening:v=>evening.push(v)}});
  const before=[scene.background,scene.fog,sun.color.getHex(),sun.intensity,hemi.intensity],camera=new THREE.PerspectiveCamera(53,1,.3,4200);
  sunset.update([0,0],camera);assert.equal(sunset.active,false);assert.equal(camera.far,4200);assert.equal(scene.children.some(o=>o.name==='toronto:sunset-sky'),false,'no sky is loaded elsewhere');
  sunset.update([LOOKOUT.x,LOOKOUT.z],camera);assert.equal(sunset.active,true);
  assert.equal(camera.far,SUNSET_LOOK.far);assert.notEqual(scene.fog,before[1]);assert.ok(scene.getObjectByName('toronto:sunset-sky').visible);
  shadow(new THREE.Vector3(10,0,10),'high');
  const toward=sun.position.clone().sub(sun.target.position).normalize();
  assert.ok(toward.y>.1&&toward.y<.3,'a low sun');assert.ok(toward.angleTo(skyDirection(SUN_BEARING,SUN_ELEVATION))<.2,'the light comes from the disc');
  // Spec 0119: half way along the ramp the lights stand between the day's and the sunset's.
  sunset.update([SUNSET_AREA[0]+SUNSET_RAMP/2,-2200],camera);assert.ok(sunset.active&&sunset.amount>.4&&sunset.amount<.6);
  assert.ok(sun.intensity>2&&sun.intensity<SUNSET_LOOK.sun.strength,'the sun is between the two');assert.ok(camera.far>4200&&camera.far<SUNSET_LOOK.far);
  assert.ok(scene.getObjectByName('toronto:sunset-sky').material.opacity>.4&&scene.getObjectByName('toronto:sunset-sky').material.opacity<.6);
  sunset.update([0,0],camera);
  assert.deepEqual([scene.background,scene.fog,sun.color.getHex(),sun.intensity,hemi.intensity],before);
  assert.equal(camera.far,4200);assert.equal(scene.getObjectByName('toronto:sunset-sky').visible,false);
  assert.equal(glow.at(-1),0);assert.equal(glow.at(0)>0,true);assert.equal(evening.at(-1),false);assert.equal(evening.includes(true),true);
  shadow(new THREE.Vector3(10,0,10),'high');
  assert.ok(sun.position.clone().sub(sun.target.position).normalize().angleTo(new THREE.Vector3(-44,63,-32).normalize())<.01,'the day sun is back');
});

test('the sky is one light file laid out by compass bearing',()=>{
  assert.ok(statSync(file('public/'+SKY_ASSET)).size<220*1024);
  const g=domeGeometry(),p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i+=37){
    if(p.getY(i)<0||p.getY(i)>.99)continue;
    const bearing=(Math.atan2(p.getX(i),-p.getZ(i))*180/Math.PI+360)%360,u=uv.getX(i)*360%360;
    assert.ok(Math.min(Math.abs(bearing-u),360-Math.abs(bearing-u))<.01);
  }
});

test('the park keeps its track, its fields and its fences, and the footbridge is open',()=>{
  setActiveGround(ground);
  try{
    const park=buildRiverdalePark(data,{spans:ground.spans,roads:[]});
    assert.ok(park.root.getObjectByName('toronto:riverdale-fields').geometry.attributes.position.count>1000);
    const grid=createObstacleGrid();for(const o of park.obstacles)grid.add(o);
    // Down the slope to the parkway: the fence stops her.
    const line=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.3);for(let i=0;i<=n;i++){const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];if(grid.query(...p,.35))return p;}return null;};
    assert.ok(line([8760,-1900],[8600,-1950]),'the fence of the parkway');
    // Across the valley on the bridge: nothing in the way, and the deck stays high over the parkway.
    assert.equal(line([8752,-1724.3],[8600.4,-1690.8]),null);
    assert.ok(ground.at(8690,-1710.7)-ground.land(8690,-1710.7)>6);
    park.dispose();
  }finally{setActiveGround(null);}
  assert.equal(data.sports.filter(s=>s.kind==='tennis').length,7);
  const [outer,inner]=data.track;assert.ok(inner.every(p=>inRing(p,outer)));
  assert.ok(outset(inner,3).every(p=>!inRing(p,inner)));
});

test('a fence is not drawn across a street, but still closes it',()=>{
  const bays=fenceBays([[0,0],[30,0]],{roads:[{points:[[15,-20],[15,20]]}]});
  assert.equal(bays.length,10);assert.ok(bays.some(b=>b.street)&&bays.some(b=>!b.street));
});

test('a fence stops at the edge of a bridge deck',()=>{
  const bays=fenceBays([[0,0],[30,0]],{deck:x=>x>13&&x<17.4}).filter(b=>!b.deck);
  assert.ok(bays.every(b=>b.b[0]<=13.02||b.a[0]>=17.38));
  assert.ok(Math.max(...bays.filter(b=>b.b[0]<15).map(b=>b.b[0]))>12.9&&Math.min(...bays.filter(b=>b.a[0]>15).map(b=>b.a[0]))<17.5);
});

test('the distant roofs face outwards and know their square',()=>{
  setActiveGround(null);
  const {geometry,ranges}=roofGeometry([[8,100,100,110,100,110,120,100,120],[8,300,100,300,120,310,120,310,100]]),p=geometry.attributes.position,n=geometry.attributes.normal;
  assert.deepEqual(ranges.map(r=>r.sector),['toronto:0:0','toronto:1:0']);
  const v=i=>new THREE.Vector3().fromBufferAttribute(p,i);
  for(let i=0;i<p.count;i+=3){
    const face=v(i+1).sub(v(i)).cross(v(i+2).sub(v(i))).normalize();
    assert.ok(face.dot(new THREE.Vector3().fromBufferAttribute(n,i))>.99,'winding of triangle '+i/3);
  }
});

test('the benches on the edge of the park look at the city',()=>{
  const bench=data.benches.find(([id])=>id===9813356361);
  assert.ok(bench&&Math.abs(bench[1]-bearingTo(...CN_TOWER))<35);
});

test('the shops of Broadview and Danforth have the Forest Hill Village fronts',()=>{
  const here=landmarks.landmarks.filter(l=>/^shop-/.test(l.id)&&l.points[0][0]>BOX[0]&&l.points[0][0]<BOX[2]+40&&l.points[0][1]>BOX[1]-40&&l.points[0][1]<BOX[3]);
  assert.ok(here.length>=100,String(here.length));
  const ids=new Set(ALL_SHOPS.map(s=>s.id));
  for(const l of here){
    assert.ok(ids.has(l.id),l.id);
    for(const lod of ['near','far'])assert.ok(statSync(file(`public/assets/landmarks/${l.id}-${lod}.glb`)).size<900*1024,l.id+'-'+lod);
  }
});
