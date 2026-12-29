import test from 'node:test';import assert from 'node:assert/strict';
import {loadRouteWorld} from '../tools/route-world.mjs';
import {ISLAND_MEMORY} from '../src/island-memory.js';
const world=loadRouteWorld(),target={id:'hint:island',name:'Centre Island memory',destination:ISLAND_MEMORY};
test('buying a ticket changes the next leg from the real counter to the real boarding portal without changing the destination',()=>{
 const nav=world.navigation(),from=world.ferry.counter.destination;
 const before=nav.plan(from,target),after=nav.plan(from,target,{ferryTicket:'valid'});
 assert.deepEqual(before.via.destination,from);assert.match(before.steps.at(-2),/Buy a ticket/);
 const gate=world.ferry.gates.find(g=>g.island==='Centre Island');
 assert.deepEqual(after.via.destination,gate.destination);assert.deepEqual(after.points.at(-1),gate.destination);
 assert(after.points.length>2);assert.match(after.steps[0],/Centre Island boarding gate/);
 assert.match(after.steps.at(-2),/^Board the ferry/);assert(!after.steps.some(s=>/Buy a ticket/.test(s)));
 assert.equal(after.steps.at(-1),before.steps.at(-1));assert.deepEqual(target.destination,ISLAND_MEMORY);
 // Discarding a ticket restores the counter leg instead of leaving a closed gate as the destination.
 assert.deepEqual(nav.plan(from,target,{ferryTicket:'none'}).via,before.via);
});
test('arrival at boarding portal keeps the final island leg; once on the island the route is local on foot',()=>{
 const nav=world.navigation(),gate=world.ferry.gates.find(g=>g.island==='Centre Island');
 const atGate=nav.plan(gate.destination,target,{ferryTicket:'valid'});
 assert(atGate.points);assert.match(atGate.steps.at(-2),/^Board the ferry/);assert.match(atGate.steps.at(-1),/memory/);
 const onIsland=nav.plan([7259,3591],target,{ferryTicket:'outbound'});
 assert(onIsland.points);assert.equal(onIsland.mode,'walk');assert(!onIsland.island);assert(!onIsland.steps.some(s=>/ticket|ferry/.test(s)));
});
test('worker carries ticket state and mapped gate coordinates into route planning',async()=>{
 const old=globalThis.self,responses=[];globalThis.self={postMessage:r=>responses.push(r)};
 try{
  await import('../src/map-navigation.worker.js');
  self.onmessage({data:{type:'initialize',world:world.planWorld,stations:world.stations,ferry:world.ferry,services:world.services}});
  self.onmessage({data:{id:1,type:'plan',position:world.ferry.counter.destination,target,ferryTicket:'valid',money:0}});
  assert.equal(responses[0].id,1);assert(!responses[0].error);assert.match(responses[0].result.steps.at(-2),/^Board the ferry/);
  assert.deepEqual(responses[0].result.via.destination,world.ferry.gates.find(g=>g.island==='Centre Island').destination);
  self.onmessage({data:{id:2,type:'plan',position:world.ferry.counter.destination,target,ferryTicket:'none',money:0}});
  assert.equal(responses[1].id,2);assert.deepEqual(responses[1].result.via.destination,world.ferry.counter.destination);assert.match(responses[1].result.steps.at(-2),/^Buy a ticket/);
 }finally{globalThis.self=old;}
});
