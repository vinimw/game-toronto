import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSankofaBillboards,panelSpot,SQUARE} from '../src/sankofa-billboards.js';

// A no-op 2D context so the panel texture can be painted without a browser.
const noop=new Proxy(function(){},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):noop,apply:()=>noop,set:()=>true});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>noop})};

const wall=(x,z,nx,nz,length=20)=>{const t=[-nz,nx];return {a:[x-t[0]*length/2,z-t[1]*length/2],b:[x+t[0]*length/2,z+t[1]*length/2],mid:[x,z],length,normal:[nx,nz]};};
const box=(e,from,to)=>{const at=(p,o)=>[p[0]+e.normal[0]*o,p[1]+e.normal[1]*o];return [at(e.a,from),at(e.b,from),at(e.b,to),at(e.a,to),at(e.a,from)];};
const plan=(osmId,edge,height=40)=>({osmId,type:'tower',height,base:0,ring:box(edge,-6,0),edges:[edge]});

test('only walls that face the square, within range, get a panel',()=>{
  const [sx,sz]=SQUARE;
  const facing=plan(1,wall(sx+40,sz,-1,0)),away=plan(2,wall(sx+46,sz,1,0)),far=plan(3,wall(sx+400,sz,-1,0)),low=plan(4,wall(sx-40,sz,1,0),10);
  assert.equal(buildSankofaBillboards([away,far,low]),null);
  const out=buildSankofaBillboards([facing,away,far,low]);
  assert.equal(out.count,1);
  assert.ok(out.root.children.length===2,'one frame mesh and one lit mesh (two draw calls)');
  out.dispose();
});

test('a sector draws at most the panel limit',()=>{
  const [sx,sz]=SQUARE,plans=Array.from({length:30},(_,i)=>{const a=i/30*Math.PI*2;return plan(10+i,wall(sx+Math.cos(a)*70,sz+Math.sin(a)*70,-Math.cos(a),-Math.sin(a),10));});
  const out=buildSankofaBillboards(plans,{max:14});
  assert.equal(out.count,14);out.dispose();
  const low=buildSankofaBillboards(plans,{quality:'low'});assert.equal(low.count,6);low.dispose();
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

test('no block cuts a panel: it goes out to a tall part, up over a low one, and is dropped behind a tall neighbour (spec 0127)',()=>{
  const [sx,sz]=SQUARE,e=wall(sx+40,sz,-1,0),part=(from,to,levels)=>({levels,points:box(e,from,to)}),own=plan(1,e);
  assert.equal(panelSpot([own],own,e).y,7.5);
  const proud={...own,parts:[part(-6,2.6,12)]};
  assert.ok(panelSpot([proud],proud,e).out>=2.5,'hung on the part, not inside it');
  const podium={...own,parts:[part(-6,0,12),part(0,5,3)]},spot=panelSpot([podium],podium,e);
  assert.ok(spot.y>3*2.85,'above the podium roof');
  assert.ok(spot.y+spot.h<12*2.85,'and still on the wall');
  const neighbour={...plan(2,e),ring:box(e,3,12)};
  assert.equal(panelSpot([own,neighbour],own,e),null);
});
