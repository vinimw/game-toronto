import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {planEntranceDressing} from '../src/entrance-dressing-plan.js';
import {entranceTreeObstacles} from '../src/north-entrance-art.js';
import {realPathAppearance} from '../src/visual-settings.js';
import {nearSegment} from '../src/geo.js';

const data=JSON.parse(fs.readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url)));
const plan=planEntranceDressing(data,entranceTreeObstacles);
const everyPoint=()=>[
  ...plan.furniture,...plan.bushes,...plan.rocks,...plan.tufts,...plan.flowers,
].map(item=>[item.x,item.z,item.radius??.12]);

test('the arrival gets furniture, shrubs, rocks and ground cover from the real paths',()=>{
  const count=type=>plan.furniture.filter(item=>item.type===type).length;
  assert.ok(count('bench')>=3&&count('lamp')>=3&&count('bin')>=1&&count('sign')===1);
  assert.ok(plan.fences.length>=4&&plan.bushes.length>=20&&plan.rocks.length>=4);
  assert.ok(plan.tufts.length>=40&&plan.flowers.length>=30);
  assert.ok(plan.bushes.some(bush=>bush.flowering)&&plan.bushes.some(bush=>!bush.flowering));
});

test('the plan is deterministic',()=>{
  assert.deepEqual(planEntranceDressing(data,entranceTreeObstacles),plan);
});

test('nothing sits on a path, a building or a mapped trunk',()=>{
  const paths=data.features.filter(feature=>feature.kind==='path'&&feature.points.some(([x,z])=>x>-92&&x<62&&z>-182&&z<-8));
  for(const [x,z,radius] of everyPoint()){
    for(const path of paths){
      const half=realPathAppearance(path).width/2;
      for(let i=1;i<path.points.length;i++)
        assert.ok(nearSegment([x,z],path.points[i-1],path.points[i])>half+radius-1e-6,
          `item at ${x.toFixed(1)},${z.toFixed(1)} touches path ${path.osmId}`);
    }
    for(const trunk of entranceTreeObstacles)
      assert.ok(Math.hypot(trunk.x-x,trunk.z-z)>trunk.radius+radius,`item at ${x.toFixed(1)},${z.toFixed(1)} sits in a trunk`);
  }
});

test('solid pieces become unique physical obstacles away from the walking line',()=>{
  const ids=plan.obstacles.map(obstacle=>obstacle.id);
  assert.equal(new Set(ids).size,ids.length);
  for(const obstacle of plan.obstacles){
    assert.ok([obstacle.x,obstacle.z,obstacle.height].every(Number.isFinite));
    assert.ok(obstacle.radius!==undefined||(obstacle.halfX>0&&obstacle.halfZ>0));
  }
  const main=data.features.find(feature=>feature.osmId===174188399);
  for(const obstacle of plan.obstacles){
    const reach=obstacle.radius??Math.max(obstacle.halfX,obstacle.halfZ);
    const distance=Math.min(...main.points.slice(1).map((point,i)=>nearSegment([obstacle.x,obstacle.z],main.points[i],point)));
    assert.ok(distance>.75+Math.min(reach,.5)-1e-6,'an obstacle blocks the main footway');
  }
});

test('without the mapped arrival paths the plan stays empty',()=>{
  const bare=planEntranceDressing({features:data.features.filter(feature=>feature.osmId!==174188399)},entranceTreeObstacles);
  assert.equal(bare.furniture.length+bare.bushes.length+bare.tufts.length,0);
});

test('the geometry stays within a small triangle and draw-call budget',async()=>{
  const canvas=class{constructor(width,height){this.width=width;this.height=height;}
    getContext(){return new Proxy({},{get:(_,name)=>name==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});}};
  const previous=globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas=canvas;
  try{
    const {buildEntranceDressing}=await import('../src/entrance-dressing.js');
    const terrain={at:(x,z)=>.002*x+.001*z};
    const {group,triangles,drawCalls}=buildEntranceDressing(plan,terrain);
    assert.ok(triangles>2000&&triangles<14000,'triangles '+triangles);
    assert.ok(drawCalls<=4,'draw calls '+drawCalls);
    for(const mesh of group.children){
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count*3;i++)assert.ok(Number.isFinite(position.array[i]));
    }
    assert.equal(group.children.filter(mesh=>mesh.material.map).length,group.children.length-1,'only the props use vertex colours alone');
  }finally{globalThis.OffscreenCanvas=previous;}
});
