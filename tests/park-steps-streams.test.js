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
    for(const sector of streamSectors(world)){
      const {root,triangles}=buildStreams(world,sector);
      assert.ok(triangles>0&&triangles<20000,sector.id+' '+triangles);
      for(const mesh of root.children){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count*3;i++)assert.ok(Number.isFinite(p.array[i]));}
      assert.ok(root.children.some(mesh=>mesh.name==='stream-water'));
    }
  }finally{globalThis.OffscreenCanvas=previous;}
});
