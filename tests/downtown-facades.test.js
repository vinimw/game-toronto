import test from 'node:test';
import assert from 'node:assert/strict';
import {downtownStyle,inDowntown,EATON_CENTRE,DOWNTOWN_AREA} from '../src/downtown-facades.js';

const ring=(x,z)=>[[x,z],[x+30,z],[x+30,z+30],[x,z+30]];
const plan=(osmId,building,x=6900,z=-1500)=>({osmId,ring:ring(x,z),feature:{tags:{building}}});

test('the Eaton Centre is precast concrete and a tower elsewhere keeps the generic style',()=>{
  assert.equal(downtownStyle(plan(EATON_CENTRE,'retail',6700,-300)).style,'concrete');
  assert.equal(downtownStyle(plan(1,'office',100,100)),null,'outside the area nothing changes');
  assert.ok(inDowntown([DOWNTOWN_AREA[0]+1,DOWNTOWN_AREA[1]+1]));
});

test('downtown towers vary: office towers mix curtain wall in several tints, condos, precast and slabs; apartments mix condos and slabs',()=>{
  const offices=Array.from({length:60},(_,i)=>downtownStyle(plan(1000+i*7919,'office')));
  assert.ok(offices.filter(d=>d.style==='glass').length>10&&offices.filter(d=>d.style!=='glass').length>20,'glass is not the only look');
  assert.ok(new Set(offices.map(d=>d.glass.getHexString())).size>=4,'several glass tints');
  const homes=new Set(Array.from({length:40},(_,i)=>downtownStyle(plan(5000+i*104729,'apartments')).style));
  assert.ok(homes.has('condo')&&homes.has('tower'));
  const other=new Set(Array.from({length:80},(_,i)=>downtownStyle(plan(9000+i*7717,'yes')).style));
  assert.ok(other.size>=3,'unmapped towers vary too');
  assert.equal(downtownStyle(plan(77,'office')).style,downtownStyle(plan(77,'office')).style,'stable per building');
});
