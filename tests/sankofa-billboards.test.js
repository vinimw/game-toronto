import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSankofaBillboards,SQUARE} from '../src/sankofa-billboards.js';

// A no-op 2D context so the panel texture can be painted without a browser.
const noop=new Proxy(function(){},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):noop,apply:()=>noop,set:()=>true});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>noop})};

const wall=(x,z,nx,nz,length=20)=>{const t=[-nz,nx];return {a:[x-t[0]*length/2,z-t[1]*length/2],b:[x+t[0]*length/2,z+t[1]*length/2],mid:[x,z],length,normal:[nx,nz]};};
const plan=(osmId,edge,height=40)=>({osmId,type:'tower',height,base:0,edges:[edge]});

test('only walls that face the square, within range, get a panel',()=>{
  const [sx,sz]=SQUARE;
  const facing=plan(1,wall(sx+40,sz,-1,0)),away=plan(2,wall(sx+40,sz,1,0)),far=plan(3,wall(sx+400,sz,-1,0)),low=plan(4,wall(sx-40,sz,1,0),10);
  assert.equal(buildSankofaBillboards([away,far,low]),null);
  const out=buildSankofaBillboards([facing,away,far,low]);
  assert.equal(out.count,1);
  assert.ok(out.root.children.length===2,'one frame mesh and one lit mesh (two draw calls)');
  out.dispose();
});

test('a sector draws at most the panel limit',()=>{
  const [sx,sz]=SQUARE,plans=Array.from({length:30},(_,i)=>plan(10+i,wall(sx+30+i,sz+((i%5)-2)*4,-1,0)));
  const out=buildSankofaBillboards(plans,{max:14});
  assert.ok(out.count<=14);out.dispose();
  const low=buildSankofaBillboards(plans,{quality:'low'});assert.ok(low.count<=6);low.dispose();
});

test('the Eaton Centre gets a fascia sign and canopy on its longest wall facing the square, and a low wall gets no screen',async()=>{
  const {EATON_CENTRE}=await import('../src/downtown-facades.js');
  const {eatonFrontage,wallHeight}=await import('../src/sankofa-billboards.js');
  const [sx,sz]=SQUARE,long=wall(sx-60,sz,1,0,40),short=wall(sx-60,sz+30,1,0,15);
  const mall={osmId:EATON_CENTRE,type:'tower',height:40,base:0,edges:[short,long]};
  assert.equal(eatonFrontage([mall]).e,long);
  assert.equal(eatonFrontage([{...mall,osmId:1}]),null);
  const out=buildSankofaBillboards([mall]);assert.ok(out.eaton);assert.ok(out.root.children.some(c=>c.name==='toronto:eaton-fascia'));out.dispose();
  const podium={osmId:7,type:'tower',height:60,base:0,edges:[wall(sx+40,sz,-1,0)],parts:[{levels:3,points:[[sx+30,sz-30],[sx+80,sz-30],[sx+80,sz+30],[sx+30,sz+30],[sx+30,sz-30]]}]};
  assert.ok(wallHeight(podium,podium.edges[0])<10,'the wall in front of a three-storey podium is low');
  assert.equal(buildSankofaBillboards([podium]),null);
});
