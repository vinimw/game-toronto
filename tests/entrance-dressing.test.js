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
    getContext(){return new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});}};
  const previous=globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas=canvas;
  try{
    const {buildEntranceDressing}=await import('../src/entrance-dressing.js');
    const terrain={at:(x,z)=>.002*x+.001*z};
    const {group,triangles,drawCalls}=buildEntranceDressing(plan,terrain);
    assert.ok(triangles>2000&&triangles<20000,'triangles '+triangles);
    assert.ok(drawCalls<=5,'draw calls '+drawCalls);
    for(const mesh of group.children){
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count*3;i++)assert.ok(Number.isFinite(position.array[i]));
    }
    assert.ok(group.children.some(mesh=>mesh.name==='entrance-contact-shade'),'contact shade decals');
  }finally{globalThis.OffscreenCanvas=previous;}
});

test('Devongreen shrubs replace every other shrub with one shared instanced draw, and fall back without the model',async()=>{
  const canvas=class{constructor(width,height){this.width=width;this.height=height;}
    getContext(){return new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});}};
  const previous=globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas=canvas;
  try{
    const THREE=await import('three');
    const {buildEntranceDressing,devongreenShrub}=await import('../src/entrance-dressing.js');
    const terrain={at:(x,z)=>.002*x+.001*z};
    const shrubs={geometry:new THREE.BoxGeometry(1,1,1),material:new THREE.MeshBasicMaterial()};
    const expected=plan.bushes.filter(devongreenShrub).length;
    assert.ok(expected>=5&&expected<plan.bushes.length,'some, not all, shrubs are replaced: '+expected);
    const plain=buildEntranceDressing(plan,terrain),swapped=buildEntranceDressing(plan,terrain,{shrubs});
    const batch=swapped.group.children.filter(mesh=>mesh.name==='entrance-devongreen');
    assert.equal(batch.length,1);
    assert.equal(batch[0].count,expected);
    assert.equal(batch[0].geometry,shrubs.geometry);assert.equal(batch[0].material,shrubs.material);
    assert.equal(swapped.drawCalls,plain.drawCalls+1);
    assert.ok(!plain.group.children.some(mesh=>mesh.name==='entrance-devongreen'),'no model, no instances');
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3();
    plan.bushes.filter(devongreenShrub).forEach((bush,index)=>{
      batch[0].getMatrixAt(index,matrix);position.setFromMatrixPosition(matrix);
      assert.ok(Math.abs(position.x-bush.x)<1e-4&&Math.abs(position.z-bush.z)<1e-4,'planted where the old shrub stood');
    });
  }finally{globalThis.OffscreenCanvas=previous;}
});

// ---- Streamed dressing along every walkable path ----
const {dressingCells,planParkDressing,walkableForDressing}=await import('../src/park-dressing-plan.js');
const {zooBounds}=await import('../src/high-park-zoo.js');
const {cherryHill}=await import('../src/cherry-hill-manifest.js');
const {pondBounds}=await import('../src/grenadier-pond.js');
const exclusions=[[-80,-170,50,-20],zooBounds,pondBounds,cherryHill.bounds];
const cells=dressingCells(data,exclusions);
const inBox=([x,z],[w,n,e,s])=>x>w&&x<e&&z>n&&z<s;
const cellPlan=(cell,options={})=>planParkDressing(data,cell,{exclusions,...options});

test('walkable paths are split into streamable cells that skip areas with their own art',()=>{
  assert.ok(cells.length>40,'cells '+cells.length);
  assert.equal(new Set(cells.map(cell=>cell.id)).size,cells.length);
  for(const cell of cells){
    const [w,n,e,s]=cell.bounds;
    assert.equal(e-w,128);assert.equal(s-n,128);
  }
});

test('every cell plan is deterministic',()=>{
  const sample=cells.filter((_,i)=>i%11===0).slice(0,8);
  for(const cell of sample)assert.deepEqual(cellPlan(cell),cellPlan(cell));
});

test('cell plans never touch a path, a building or an excluded area',()=>{
  const sample=cells.filter((_,i)=>i%9===0).slice(0,10);
  for(const cell of sample){
    const plan=cellPlan(cell);
    const paths=data.features.filter(feature=>feature.kind==='path'&&feature.points.some(point=>inBox(point,[cell.bounds[0]-20,cell.bounds[1]-20,cell.bounds[2]+20,cell.bounds[3]+20])));
    const things=[...plan.furniture,...plan.bushes,...plan.rocks,...plan.tufts,...plan.flowers,...plan.beds];
    for(const item of things){
      assert.ok(!exclusions.some(box=>inBox([item.x,item.z],box)),'item inside an excluded area');
      for(const path of paths){
        const half=realPathAppearance(path).width/2,radius=item.radius??.12;
        for(let i=1;i<path.points.length;i++)
          assert.ok(nearSegment([item.x,item.z],path.points[i-1],path.points[i])>half+radius-1e-6,`item touches path ${path.osmId}`);
      }
    }
    assert.equal(new Set(plan.obstacles.map(obstacle=>obstacle.id)).size,plan.obstacles.length);
    assert.ok(plan.obstacles.every(obstacle=>obstacle.sector===cell.id));
  }
});

test('things that are already there, and the area around blossoms, stay clear',()=>{
  const cell=cells.find(candidate=>cellPlan(candidate).bushes.length>3);
  const base=cellPlan(cell);
  const target=base.bushes[0];
  const blocked=([x,z],radius)=>Math.hypot(x-target.x,z-target.z)<target.radius+radius+2;
  const plan=cellPlan(cell,{blocked});
  assert.ok(!plan.bushes.some(bush=>Math.hypot(bush.x-target.x,bush.z-target.z)<2));
  const blossom=cellPlan(cell,{nearBlossom:()=>true});
  assert.ok(blossom.bushes.every(bush=>bush.flowering));
  assert.ok(blossom.flowers.some(flower=>flower.tint),'flowers lean pink near blossoms');
});

test('furniture sits mostly on paved paths, and a typical cell stays within budget',async()=>{
  const canvas=class{constructor(width,height){this.width=width;this.height=height;}
    getContext(){return new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});}};
  const previous=globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas=canvas;
  try{
    const {buildEntranceDressing,createDressingResources}=await import('../src/entrance-dressing.js');
    const resources=createDressingResources();
    let worst=0,lamps=0;
    for(const cell of cells.filter((_,i)=>i%7===0)){
      const plan=cellPlan(cell);
      lamps+=plan.furniture.filter(item=>item.type==='lamp').length;
      const {triangles,drawCalls}=buildEntranceDressing(plan,{at:()=>0},{resources});
      worst=Math.max(worst,triangles);
      assert.ok(drawCalls<=3,'draw calls '+drawCalls);
    }
    assert.ok(worst<30000,'worst cell '+worst);
    assert.ok(lamps>0,'paved paths get lamps');
    assert.ok(data.features.some(walkableForDressing));
  }finally{globalThis.OffscreenCanvas=previous;}
});

test('the walk to Cherry Hill gets beds, trail markers, tables and logs; other paths do not',async()=>{
  const {cherryRouteWays}=await import('../src/scenic-route.js');
  const ids=new Set(data.features.map(feature=>feature.osmId));
  for(const id of cherryRouteWays)assert.ok(ids.has(id),'scenic way '+id+' exists in the data');
  const scenicCells=cells.filter(cell=>cellPlan(cell).beds.length>0);
  assert.ok(scenicCells.length>=6,'cells with beds '+scenicCells.length);
  const kinds=new Set(cells.flatMap(cell=>cellPlan(cell).furniture.map(item=>item.type)));
  for(const kind of ['signpost','table','log'])assert.ok(kinds.has(kind),kind+' appears along the route');
  const plain=cellPlan(scenicCells[0],{scenic:new Set()});
  assert.equal(plain.beds.length,0);
  assert.ok(!plain.furniture.some(item=>['signpost','table','log'].includes(item.type)));
  assert.deepEqual(cellPlan(scenicCells[0]),cellPlan(scenicCells[0]));
});
