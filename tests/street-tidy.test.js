import test from 'node:test';
import assert from 'node:assert/strict';
import {tidyContext,tidyItems,widenSidewalks,blocked,SIDEWALK_WIDTH} from '../src/street-tidy.js';

// Spec 0095 (revisão 2): an east-west avenue (carriageway 10 m each side of z = 0), sidewalks at z = ±12 (1.8 m wide) and a crosswalk at x = 20.
const path=(tags,points)=>({kind:'path',tags,points});
const avenue=path({highway:'primary',name:'Eglinton Avenue West'},[[-50,0],[50,0]]);
const north=path({highway:'footway',footway:'sidewalk'},[[-50,-12],[50,-12]]);
const south=path({highway:'footway',footway:'sidewalk'},[[-50,12],[50,12]]);
const crossing=path({highway:'footway',footway:'crossing'},[[20,-12],[20,12]]);
const isCar=f=>f.tags.highway==='primary',carHalf=()=>10,walkHalf=f=>Math.max(.9,(Number.parseFloat(f.tags.width)||1.6)/2);

test('spec 0095 rev. 2: the avenue\'s sidewalks are widened, others are not', () => {
  const other=path({highway:'footway',footway:'sidewalk'},[[0,200],[10,200]]);
  const out=widenSidewalks([north,other],[avenue]);
  assert.equal(out[0].tags.width,String(SIDEWALK_WIDTH));assert.equal(out[1].tags.width,undefined);
});

test('spec 0095 rev. 2: nothing stays on the carriageway, a crosswalk or the walking band', () => {
  const [n,s]=widenSidewalks([north,south],[avenue]);
  const context=tidyContext([avenue,n,s,crossing],{isCar,carHalf,walkHalf});
  const items=[{id:'in-road',x:0,z:9.5},{id:'on-crossing',x:20.5,z:11.6},{id:'mid-walk',x:-10,z:-12},{id:'fine',x:-30,z:-10.8},{id:'far',x:0,z:200}];
  const {kept,dropped}=tidyItems(items,context);
  assert.equal(dropped.length,0);
  for(const item of kept){
    if(item.id==='far'){assert.equal(item.z,200);continue;}
    assert.equal(blocked([item.x,item.z],context),null,`${item.id} at ${item.x.toFixed(2)},${item.z.toFixed(2)}`);
  }
  assert.deepEqual(kept.find(i=>i.id==='fine'),items[3]); // already in the furniture band: not moved
  const road=kept.find(i=>i.id==='in-road');assert.ok(Math.abs(road.z)>10.45&&Math.abs(road.z)<12,`${road.z}`); // street side of the sidewalk
  assert.ok(Math.abs(kept.find(i=>i.id==='on-crossing').x-20)>=1.7);
});
