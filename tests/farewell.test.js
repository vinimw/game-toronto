// Spec 0129: the farewell ride to the airport.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGameState} from '../src/game-state.js';
import {PRODUCTS,createEconomy} from '../src/economy.js';
import {memories} from '../src/memories.js';
import {spawnPoint} from '../src/spawn-link.js';
import {regionManifest} from '../src/regions.js';
import {ANCHORS,HOME_BBOX,HOME_RADIUS,HOME_SPAWN,PHONE_SPAWN,homeSolids,nearestAnchor} from '../src/home/home-layout.js';
import {createWalkTest} from '../src/movement.js';
import {createHomeActions} from '../src/home/home-actions.js';
import {FAREWELL_LINES,RIDE_SECONDS,ROUTE} from '../src/farewell/farewell-lines.js';
import {ARRIVAL,arrivalIn,createTrip,farewellFlag,farewellOpen,lineAt,placeAt} from '../src/farewell/farewell-trip.js';

const ids=memories.map(m=>m.id);

test('the ride opens when all memories but the allowed ones are found, and never before',()=>{
  assert.equal(farewellOpen([],memories),false);
  assert.equal(farewellOpen(ids.slice(0,1),memories),false);
  assert.equal(farewellOpen(ids.slice(0,ids.length-1),memories),true,'one missing is allowed');
  assert.equal(farewellOpen(ids,memories),true);
  assert.equal(farewellOpen(ids.slice(0,2),memories,{rule:{missingAllowed:0}}),false);
  assert.equal(farewellOpen(ids,memories,{rule:{missingAllowed:0}}),true);
  assert.equal(farewellOpen([],memories,{override:true}),true,'test links open it without the memories');
  // A final memory (the airport\'s) is not counted: it is the one she finds at the end.
  const withFinal=[...memories,{id:'airport',final:true}];
  assert.equal(farewellOpen(ids,withFinal,{rule:{missingAllowed:0}}),true);
});

test('only the two known test flags are accepted',()=>{
  assert.equal(farewellFlag('open'),'open');assert.equal(farewellFlag('ride'),'ride');
  assert.equal(farewellFlag('yes'),null);assert.equal(farewellFlag(null),null);
});

test('the words are in order, never overlap, stay inside the ride and are marked as drafts until the owner writes them',()=>{
  let end=-1;
  for(const line of FAREWELL_LINES){
    assert.ok(line.from>=end&&line.to>line.from&&line.to<=RIDE_SECONDS,line.id);
    assert.ok(line.text.trim().length>0);
    end=line.to;
  }
  assert.ok(FAREWELL_LINES.some(l=>l.draft),'the first-person lines are drafts');
  assert.ok(FAREWELL_LINES.filter(l=>!l.draft).every(l=>l.system),'a line that is not a draft is plain narration');
  assert.equal(lineAt(FAREWELL_LINES[2].from,FAREWELL_LINES)?.id,FAREWELL_LINES[2].id);
  assert.equal(lineAt(RIDE_SECONDS-.01,FAREWELL_LINES),null,'the last moments have no words');
  assert.equal(placeAt(0),ROUTE[0].place);assert.equal(placeAt(1),ROUTE.at(-1).place);
});

test('pausing stops the whole ride and it goes on from the same moment',()=>{
  const trip=createTrip({duration:10,lines:[{id:'a',from:2,to:4,text:'a'}]});
  trip.step(3);assert.equal(trip.seconds,3);assert.equal(trip.line.id,'a');
  trip.pause();trip.step(5);trip.step(100);
  assert.equal(trip.seconds,3,'nothing advances while paused');assert.equal(trip.line.id,'a','the words stay for rereading');assert.equal(trip.done,false);
  trip.resume();trip.step(1.5);assert.equal(trip.seconds,4.5);assert.equal(trip.line,null);
  assert.equal(trip.toggle().paused,true);assert.equal(trip.toggle().paused,false);
  trip.step(-1);trip.step(NaN);assert.equal(trip.seconds,4.5);
  trip.step(100);assert.equal(trip.done,true);assert.equal(trip.share,1);
});

test('the phone is offered only when the ride is open, and it takes no money',()=>{
  const data=new Map(),gs=createGameState({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}),eco=createEconomy(gs,{now:()=>1e6});
  let open=false;const actions=createHomeActions(eco,gs,{farewellOpen:()=>open}),before=eco.balance();
  assert.equal(actions.at('phone'),null);
  open=true;assert.equal(actions.at('phone').label,ANCHORS.phone.label);
  assert.equal(eco.balance(),before);
  assert.equal(createHomeActions(eco,gs).at('phone'),null,'without the rule it is never offered');
});

test('the phone can be reached on foot, and she does not arrive on top of it',()=>{
  const canWalk=createWalkTest(homeSolids(),HOME_BBOX);
  assert.ok(canWalk(...PHONE_SPAWN.position,HOME_RADIUS));
  assert.equal(nearestAnchor(PHONE_SPAWN.position)?.id,'phone');
  assert.equal(nearestAnchor(HOME_SPAWN.position),null);
  assert.ok(PRODUCTS);
});

test('`?spawn=home-phone` starts at the phone inside the apartment',()=>{
  const landmarks={landmarks:[]};
  const spawn=spawnPoint(landmarks,'home-phone');
  if(spawn)assert.equal(spawn.interiorSpot,'phone');
  else assert.equal(spawnPoint(landmarks,'home'),null,'the same as the plain home link when the building is absent');
});

test('the ride ends at the airport only when its map exists; until then she stays home and nothing is recorded',()=>{
  assert.equal(arrivalIn(regionManifest),null,'the airport map belongs to another change');
  const manifest={[ARRIVAL.region]:{entries:{[ARRIVAL.entry]:{}}}};
  assert.deepEqual(arrivalIn(manifest),ARRIVAL);
  assert.equal(arrivalIn({[ARRIVAL.region]:{entries:{}}}),null);
});

test('the ride does not save a place, so closing the game halfway brings her back home',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/function currentPlace\(\)\{[^]*?metroBusy[^]*?return undefined/,'a busy screen is not a place to return to');
  assert.match(main,/async function startFarewell\(\)\{[^]*?metroBusy=true/);
});
