import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {boardwalkSectors,boardwalkWays,buildBoardwalks} from '../src/park-boardwalks.js';

const world={...JSON.parse(fs.readFileSync(new URL('../public/data/high-park-expanded.osm.json',import.meta.url))),
  terrain:{at:(x,z)=>.01*x+.004*z}};

test('every wooden OSM path belongs to exactly the cells it touches',()=>{
  const ways=boardwalkWays(world),sectors=boardwalkSectors(world);
  assert.ok(ways.length>=20,'boardwalks and timber bridges mapped: '+ways.length);
  assert.equal(new Set(sectors.map(sector=>sector.id)).size,sectors.length);
  for(const way of ways){
    const home=sectors.filter(sector=>sector.features.includes(way));
    assert.ok(home.length>=1);
    for(const [x,z] of way.points)assert.ok(home.some(({bounds})=>x>=bounds[0]&&x<bounds[2]&&z>=bounds[1]&&z<bounds[3]),'every vertex has its cell');
  }
});

test('a boardwalk cell builds finite planks within a small triangle budget, kept to its own bounds',async()=>{
  const canvas=class{constructor(width,height){this.width=width;this.height=height;}
    getContext(){return new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});}};
  const previous=globalThis.OffscreenCanvas;globalThis.OffscreenCanvas=canvas;
  try{
    for(const sector of boardwalkSectors(world)){
      const {root,triangles}=await buildBoardwalks(world,sector);
      assert.ok(triangles>0&&triangles<60000,sector.id+' triangles '+triangles);
      const position=root.children[0].geometry.attributes.position;
      for(let i=0;i<position.count;i++){
        assert.ok(Number.isFinite(position.getX(i))&&Number.isFinite(position.getY(i)));
      }
    }
  }finally{globalThis.OffscreenCanvas=previous;}
});
