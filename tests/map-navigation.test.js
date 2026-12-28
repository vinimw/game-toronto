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

// Spec 0199: the subway comes first, the whole walk only for places that are close or when the subway does not help.
const stripe=(x0,x1)=>path(Array.from({length:Math.round((x1-x0)/30)+1},(_,i)=>[x0+i*30,0]));
const long={bbox:[-100,-100,12100,100],features:[stripe(0,1200),stripe(9000,12000)]};
const joined={bbox:[-100,-100,12100,100],features:[stripe(0,12000)]};
const line=[
  {id:'high-park-station',name:'High Park',ready:true,destination:[30,0]},
  {id:'eglinton-station',name:'Eglinton',ready:true,destination:[11970,0]},
];
test('a far place on a connected walk is reached through the subway, not along the whole walk',()=>{
  const result=createMapNavigation(joined,line).plan([0,0],{name:'Far place',destination:[11940,0]});
  assert.equal(result.mode,'transit');
  assert.match(result.steps[0],/^Walk \d+ m to High Park station/);
  assert.ok(result.seconds>0&&result.legs.some(l=>l.mode==='metro'));
  assert.ok(result.steps.some(s=>/^Take Line/.test(s)));
  assert.match(result.steps.at(-1),/Far place/);
  assert.ok(result.points.every(p=>p[0]<100),'the drawn walk is the one to the station');
});
test('a close place is walked to, even next to a station',()=>{
  const result=createMapNavigation(joined,line).plan([0,0],{name:'Close',destination:[540,0]});
  assert.equal(result.mode,'walk');assert.equal(result.steps.length,1);
});
test('when the subway does not help, the walk is kept',()=>{
  // From the east station to a place 900 m away: no other station is near, so there is nothing to ride.
  const result=createMapNavigation(joined,line).plan([11970,0],{name:'Nearby',destination:[11070,0]});
  assert.equal(result.mode,'walk');
});
test('walkOnly keeps the route on foot (the way to a station)',()=>{
  const result=createMapNavigation(joined,line).plan([0,0],{name:'Eglinton station',destination:[11970,0],walkOnly:true});
  assert.equal(result.mode,'walk');
});
test('the thresholds are one object, easy to change',async()=>{
  const {ROUTE_TUNING}=await import('../src/route-tuning.js');
  assert.ok(ROUTE_TUNING.walkOnlyMetres>0&&ROUTE_TUNING.transitMustBe<=1&&ROUTE_TUNING.walkSpeed>0);
  const never=createMapNavigation(joined,line,{...ROUTE_TUNING,walkOnlyMetres:99999}).plan([0,0],{name:'Far place',destination:[11940,0]});
  assert.equal(never.mode,'walk','a very high limit sends everything on foot');
});
test('a place on a separate little walk (a garden) is joined through the nearest street, not the nearest dead end',()=>{
  // A 3-node garden path 20 m from the street's end; the door stands on the garden's far side 30 m from a street node.
  const world={bbox:[-100,-100,1100,100],features:[path([[0,0],[40,0],[80,0],[120,0]]),path([[100,-20],[110,-20],[120,-20]])]};
  const result=createMapNavigation(world,[]).plan([0,0],{name:'Gate',destination:[112,-30]});
  assert.ok(result.points,'a route exists');
  assert.ok(result.points.some(p=>p[0]===120&&p[1]===0),'it follows the street');
});
test('the Toronto Islands are reached through the ferry terminal',()=>{
  const ferry={terminal:{name:'Jack Layton Ferry Terminal',destination:[60,0]},islands:{'centre-island-dock':'Centre Island'}};
  const result=createMapNavigation(world,[],undefined,ferry).plan([0,0],{id:'centre-island-dock',name:'Centre Island Dock',destination:[5000,5000]});
  assert.ok(result.points);
  assert.match(result.steps.at(-2),/take the ferry to Centre Island/);
  assert.match(result.steps.at(-1),/Centre Island Dock/);
});

// Spec 0216: the quickest way in time, with the bus and the streetcar next to the subway.
const bus={id:'bus-a',mode:'bus',name:'bus',fare:2,wait:30,stops:[{id:'bus-a:0',name:'West bus stop',destination:[300,0],t:0},{id:'bus-a:1',name:'East bus stop',destination:[8700,0],t:200}]};
const tram={id:'streetcar-9',mode:'streetcar',name:'9 Test streetcar',fare:0,wait:30,stops:[{id:'streetcar-9:0',name:'First',destination:[300,0],t:0},{id:'streetcar-9:1',name:'Second',destination:[4500,0],t:120}]};
test('the bus is taken when it is the quickest, and left out when she cannot pay the fare',()=>{
  const nav=createMapNavigation(joined,[],undefined,null,[bus]);
  const result=nav.plan([0,0],{name:'Far east',destination:[8760,0]});
  assert.equal(result.mode,'transit');
  assert.deepEqual(result.legs.map(l=>l.mode),['walk','bus','walk']);
  assert.match(result.steps[1],/^Take the bus from West to East \(\$2\), about \d+ min\./);
  const broke=nav.plan([0,0],{name:'Far east',destination:[8760,0]},{money:1});
  assert.equal(broke.mode,'walk','a bus she cannot pay is not offered');
});
test('a streetcar stop is a place to board; the ride goes forward along its stops',()=>{
  const nav=createMapNavigation(joined,[],undefined,null,[tram]);
  const result=nav.plan([0,0],{name:'Mid town',destination:[4560,0]});
  assert.deepEqual(result.legs.map(l=>l.mode),['walk','streetcar','walk']);
  assert.match(result.steps[1],/the 9 Test streetcar from First to Second/);
  const back=nav.plan([4560,0],{name:'Start',destination:[0,0]});
  assert.equal(back.mode,'walk','the line only runs forward, so there is nothing to ride back');
});
test('transport is used only when it saves time: a slow service loses to the walk',()=>{
  const slow={...tram,wait:3000};
  const result=createMapNavigation(joined,[],undefined,null,[slow]).plan([0,0],{name:'Mid town',destination:[4560,0]});
  assert.equal(result.mode,'walk');
});
