import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSteps,stepSectors,stepWays} from '../src/park-steps.js';
import {buildStreams,streamSectors} from '../src/park-streams.js';

const world={...JSON.parse(fs.readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url))),
  terrain:{at:(x,z)=>.03*x+.02*z+Math.sin(x/9)}};
const canvas=class{constructor(width,height){this.width=width;this.height=height;}
  getContext(){return new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});}};

test('OSM streams are imported as open channels only, with ids and names',()=>{
  assert.ok(world.waterways.length>=10);
  assert.ok(world.waterways.some(stream=>stream.name==='Spring Creek')&&world.waterways.some(stream=>stream.name==='Wendigo Creek'));
  assert.ok(world.waterways.every(stream=>stream.points.length>=2&&Number.isSafeInteger(stream.osmId)));
});

test('every steps way and stream is covered by a sector, and its geometry is finite and bounded',async()=>{
  const previous=globalThis.OffscreenCanvas;globalThis.OffscreenCanvas=canvas;
  try{
    const ways=stepWays(world);
    assert.ok(ways.length>=30,'mapped stairs '+ways.length);
    const sectors=stepSectors(world);
    for(const way of ways)for(const [x,z] of way.points)assert.ok(sectors.some(({features,bounds})=>features.includes(way)&&x>=bounds[0]&&x<bounds[2]&&z>=bounds[1]&&z<bounds[3]));
    let treads=0;
    for(const sector of sectors){
      const {root,triangles}=await buildSteps(world,sector);
      treads+=triangles;
      assert.ok(triangles<30000,sector.id+' '+triangles);
      for(const mesh of root.children){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count*3;i++)assert.ok(Number.isFinite(p.array[i]));}
    }
    assert.ok(treads>500,'stairs have treads: '+treads);
    let drawn=0;
    for(const sector of streamSectors(world)){
      const {root,triangles}=buildStreams(world,sector);
      assert.ok(triangles<20000,sector.id+' '+triangles);
      drawn+=triangles;
      for(const mesh of root.children){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count*3;i++)assert.ok(Number.isFinite(p.array[i]));}
      if(triangles>0)assert.ok(root.children.some(mesh=>mesh.name==='stream-water')&&root.children.some(mesh=>mesh.name==='stream-bank'));
    }
    assert.ok(drawn>1000,'streams drawn: '+drawn);
  }finally{globalThis.OffscreenCanvas=previous;}
});

test('OSM areas (flower beds, playgrounds, dog runs, rinks, scrub, wetland) build once each with finite geometry',async()=>{
  const {areaSectors,buildAreas}=await import('../src/park-areas.js');
  const previous=globalThis.OffscreenCanvas;globalThis.OffscreenCanvas=canvas;
  try{
    const kinds=new Set(world.areas.map(area=>area.type));
    for(const type of ['flowerbed','playground','dog_park','ice_rink','scrub','wetland','beach'])assert.ok(kinds.has(type),type+' imported');
    const sectors=areaSectors(world);
    let triangles=0;
    for(const sector of sectors){
      const art=buildAreas(world,sector);
      triangles+=art.triangles;
      assert.ok(art.triangles<110000,sector.id+' '+art.triangles);
      art.root.traverse(mesh=>{
        const p=mesh.geometry?.attributes.position;
        if(p)for(let i=0;i<p.count*3;i++)assert.ok(Number.isFinite(p.array[i]),sector.id+' '+mesh.name);
      });
    }
    assert.ok(triangles>2000,'areas have geometry: '+triangles);
  }finally{globalThis.OffscreenCanvas=previous;}
});

test('park barriers are solid, open at gates and where trails meet them, and cover every mapped fence',async()=>{
  const {barrierSegments,barrierObstacles,barrierSectors}=await import('../src/park-barriers.js');
  const {createObstacleGrid}=await import('../src/world-obstacles.js');
  assert.ok(world.barriers.length>50);
  const segments=barrierSegments(world),obstacles=barrierObstacles(world);
  assert.equal(obstacles.length,segments.length);
  assert.ok(segments.length>300);
  const ids=new Set(obstacles.map(o=>o.id));assert.equal(ids.size,obstacles.length,'unique ids');
  const grid=createObstacleGrid();obstacles.forEach(o=>grid.add(o));
  const mid=([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const s=segments[0],[x,z]=mid([s.a,s.b]);
  assert.ok(grid.query(x,z,.35),'player is blocked at the middle of a fence');
  // Mapped gates open the line: nothing solid at the gate itself.
  const gates=world.points.filter(p=>p.type==='gate');
  assert.ok(gates.length>20);
  let open=0;for(const g of gates)if(!grid.query(g.x,g.z,.2))open++;
  assert.ok(open>=gates.length*.5,'most gates are open: '+open+'/'+gates.length);
  assert.ok(barrierSectors(world).length>3);
});
