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
