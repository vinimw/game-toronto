import test from 'node:test';
import assert from 'node:assert/strict';
import {createMapNavigation} from '../src/map-navigation.js';

const path=(points)=>({kind:'path',tags:{highway:'footway'},points});
const world={bbox:[-100,-100,1100,100],features:[path([[0,0],[30,0],[60,0]]),path([[900,0],[930,0],[960,0]])]};
const stations=[
  {id:'high-park-station',name:'High Park',ready:true,destination:[30,0]},
  {id:'eglinton-station',name:'Eglinton',ready:true,destination:[930,0]},
];
test('connected walking routes take precedence over subway travel',()=>{
  const result=createMapNavigation(world,stations).plan([0,0],{name:'Nearby',destination:[60,0]});
  assert.equal(result.steps.length,1);
  assert.match(result.steps[0],/^Walk/);
  assert.ok(result.points.some(p=>p[0]===30));
});
test('disconnected walks use reachable subway stations and explain the transfer',()=>{
  const result=createMapNavigation(world,stations).plan([0,0],{name:'Destination',destination:[960,0]});
  assert.match(result.steps[0],/High Park station/);
  assert.ok(result.steps.some(s=>s.includes('Line 2')));
  assert.ok(result.steps.some(s=>s.includes('Line 1')));
  assert.match(result.steps.at(-1),/Destination/);
  assert.ok(result.points.every(p=>p[0]<100));
  const after=createMapNavigation(world,stations).plan([930,0],{name:'Destination',destination:[960,0]});
  assert.equal(after.steps.length,1);
});
test('missing station access never draws a straight route over an unbuilt connection',()=>{
  const result=createMapNavigation(world,[]).plan([0,0],{name:'Destination',destination:[960,0]});
  assert.equal(result.points,null);
  assert.match(result.steps[0],/not available/);
});
