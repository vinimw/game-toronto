// Spec 0179: she walks under the Spadina Rd bridge over the Nordheimer Ravine, and over it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround} from '../src/toronto-ground.js';
import {clearUnderDecks} from '../src/toronto-corridor.js';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
let cached;
const load=async()=>cached??=(async()=>{
  const data=await read('public/data/toronto-city.osm.json'),world=prepareTorontoCity(data),terrain=await read('public/data/toronto-terrain.json'),overview=await read('public/data/toronto-overview.json');
  return torontoGround(terrain,world.city.terrainBox??world.city.context,{underpasses:data.underpasses??[],cutWalls:data.cutWalls??[],roads:overview.roads.filter(r=>!r.walk),landSpans:(await read('public/data/toronto-land-spans.json')).spans});
})();

test('under the deck she stands on the land, 12 m below the street; the deck keeps the street level', async()=>{
  const g=await load();
  assert.ok(g.spans.overhead(4416,-3342),'the deck is overhead there');
  assert.ok(g.at(4416,-3342)-g.land(4416,-3342)>10,'the street is far above the ravine floor');
  assert.equal(g.standOn(4416,-3342),g.land(4416,-3342));
  assert.equal(g.standOn(4380,-3348),g.at(4380,-3348),'away from the deck nothing changes');
});

test('the trail walked from the west goes under the bridge with no step; the street on the deck is walked on the deck', async()=>{
  const g=await load(),w=g.spans.walker;
  // Along the trail (4340,-3353) to (4430,-3340): the height follows the land.
  let prev=null;
  for(let x=4340;x<=4430;x+=.5){
    const z=-3353+(x-4340)*(13/90),y=w.stand(x,z,g.standOn(x,z));
    assert.equal(w.on,false,`not on the deck at ${x}`);
    if(prev!==null)assert.ok(Math.abs(y-prev)<.6,`step of ${(y-prev).toFixed(2)} m at ${x}`);
    prev=y;
  }
  // Along the street, from the south end to the north end: she rises onto the deck on the approach and stays on it.
  const d=g.spans.decks.find(k=>k.under),ys=[];
  for(let s=d.s0-3;s<=d.s1+3;s+=.5){const [x,z]=d.point(s,(d.o0+d.o1)/2),y=w.stand(x,z,g.standOn(x,z));ys.push(y);
    if(s>d.s0+d.approach&&s<d.s1-d.approach){assert.ok(w.on,`on the deck at ${s}`);if(Math.abs(s-(d.s0+d.s1)/2)<2)assert.ok(y-g.land(x,z)>10,'high over the ravine at the middle');}}
  for(let i=1;i<ys.length;i++)assert.ok(Math.abs(ys[i]-ys[i-1])<.8,`step of ${(ys[i]-ys[i-1]).toFixed(2)} m along the street`);
});

test('on the deck the parapets hold her; under it nothing of the deck is in her way', async()=>{
  const g=await load(),w=g.spans.walker,d=g.spans.decks.find(k=>k.under),mid=(d.o0+d.o1)/2;
  const at=(s,o)=>d.point(s,o),sm=(d.s0+d.s1)/2;
  const ground=()=>true,inside=()=>true,blocked=()=>false;
  const [cx,cz]=at(sm,mid);w.stand(...at(d.s0-3,mid),0);
  for(let s=d.s0-3;s<=sm;s+=.5)w.stand(...at(s,mid),g.standOn(...at(s,mid)));
  assert.ok(w.on);
  assert.equal(w.walk(cx,cz,.35,blocked,inside),true,'free on the roadway');
  const [ex,ez]=at(sm,d.o1-.2);
  assert.equal(w.walk(ex,ez,.35,ground,inside),false,'held by the parapet');
  // Under the deck (a fresh walker position far away from it, then under).
  w.stand(4340,-3353,g.standOn(4340,-3353));
  assert.equal(w.on,false);
  assert.equal(w.walk(4416,-3342,.35,ground,blocked),true,'under the deck only the ground decides');
  assert.equal(w.walk(4416,-3342,.35,blocked,inside),false);
});

test('the trail under the deck is kept on the land; the street along the deck is not cut', async()=>{
  const g=await load();
  const trail={kind:'path',osmId:-79003,tags:{highway:'path',surface:'fine_gravel'},points:[[4400,-3343],[4412.45,-3340.54],[4419.01,-3339.43],[4438,-3334]]};
  const out=clearUnderDecks([trail],g.spans,g.land);
  assert.ok(out.some(f=>f.ground==='land'),'a stretch lies on the land');
  assert.ok(out.length>=2);
  for(const f of out)if(f.ground==='land')for(const q of f.points)assert.ok(g.spans.contains(q[0],q[1],2.5));
});
