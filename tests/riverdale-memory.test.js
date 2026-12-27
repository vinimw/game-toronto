// Spec 0186: memory 16, opened by sitting down at the viewpoint of Riverdale Park East.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SEAT,SIT_OBJECT,OFFER_AT,OFFER_RADIUS,SEATED_HOLD,WALK_SPEED,createRiverdaleSit,riverdaleMemoryAnchors,seatPoint,sitTip} from '../src/riverdale-memory.js';
import {memories,kindOf,resolveMemoryPoints,ALBUM_SLOTS} from '../src/memories.js';
import {MOTION_LAYERS,LOCKED_FILES} from '../src/memory-art.js';
import {spawnPoint} from '../src/spawn-link.js';
import {matches,validateDefinitions} from '../src/progression.js';
import {hasAura} from '../src/memory-aura.js';

const standing=position=>({position,unlocked:false,blocked:false,sitPhase:'standing'});

test('the memory is the sixteenth block, opens on the sit interaction and glows where she interacts',()=>{
  const memory=memories.find(({id})=>id==='riverdale');
  assert.equal(memory.number,16);assert.equal(memory.regionId,'toronto');assert.equal(memory.scene,'riverdale');assert.equal(kindOf(memory),'toronto');
  assert.deepEqual(memory.trigger,{type:'interaction',objectId:SIT_OBJECT});
  assert.ok(matches(memory.trigger,{type:'interaction',objectId:SIT_OBJECT}));
  assert.deepEqual(validateDefinitions({memories}),[]);
  // The owner asked for the proximity highlight here, at the spot where she interacts; pressing E there opens nothing (sitOnly).
  assert.ok(hasAura(memory));assert.ok(memory.sitOnly);assert.deepEqual(memory.at,OFFER_AT);assert.equal(memory.radius,OFFER_RADIUS);
  assert.deepEqual(resolveMemoryPoints('toronto',{mode:'osm',origin:{lat:43.65,lon:-79.4},features:[]},()=>true).filter(({memory})=>memory.id==='riverdale').map(p=>p.position),[OFFER_AT]);
  assert.ok(ALBUM_SLOTS>=16);
  assert.ok(memories.filter(({number})=>number===16).length===1,'only one memory in block 16');
  assert.ok(memories.find(({demo,id})=>demo&&id==='memory-001').number>16,'the demo memory moved past the owner\'s cards');
});

test('its card layers are listed and sealed',()=>{
  assert.deepEqual(MOTION_LAYERS.riverdale,['clouds','lightsa','lightsb','grassl','grassr','tassel','glow','blink']);
  for(const layer of ['illustration','scene',...MOTION_LAYERS.riverdale])assert.ok(LOCKED_FILES.includes(`assets/memories/riverdale-${layer}.webp`),layer);
  assert.ok(LOCKED_FILES.includes('assets/memories/album/riverdale.webp'));
});

test('test links: a few steps up the hill from the spot, and on the spot itself, both looking at the view',()=>{
  const [far,view]=riverdaleMemoryAnchors();
  assert.equal(far.id,'memory-riverdale');assert.equal(view.id,'memory-riverdale-view');
  assert.ok(Math.abs(Math.hypot(far.position[0]-SEAT.at[0],far.position[1]-SEAT.at[1])-10)<.05,'ten metres from the seat');
  assert.ok(Math.hypot(far.position[0]-OFFER_AT[0],far.position[1]-OFFER_AT[1])>OFFER_RADIUS,'outside the offer radius: the glow leads her to it');
  assert.deepEqual(view.position,SEAT.at);
  assert.equal(spawnPoint(null,'memory-riverdale')?.yaw,SEAT.yaw);
  assert.deepEqual(spawnPoint(null,'memory-riverdale-view')?.position,SEAT.at);
  // She looks along (-sin yaw, -cos yaw): from the first link the spot is straight ahead.
  const ahead=[-Math.sin(SEAT.yaw),-Math.cos(SEAT.yaw)],toSpot=[SEAT.at[0]-far.position[0],SEAT.at[1]-far.position[1]];
  assert.ok((ahead[0]*toSpot[0]+ahead[1]*toSpot[1])/Math.hypot(...toSpot)>.999);
  assert.deepEqual(seatPoint(0),SEAT.at);
});

test('the tip is spoken by the other one of the two and works for any player',()=>{
  assert.equal(sitTip('man').who,'her');assert.equal(sitTip('woman').who,'him');
  for(const who of ['man','woman']){const tip=sitTip(who);assert.equal(tip.button,who==='man'?'Take it in':'Sit down');assert.ok(tip.id&&tip.text.length&&tip.side);assert.ok(!/[^\x20-\x7e’']/.test(tip.text.join('')),'English only');}
});

test('the tip is offered near the spot while the memory is locked, and only while she stands about',()=>{
  const sit=createRiverdaleSit(),near=seatPoint(-4),far=seatPoint(-12);
  assert.ok(sit.offering(standing(near)));
  assert.ok(!sit.offering(standing(far)),'too far');
  assert.ok(!sit.offering({...standing(near),unlocked:true}),'the memory is already hers');
  assert.ok(!sit.offering({...standing(near),blocked:true}),'a panel or a ride is open');
  assert.ok(!sit.offering({...standing(near),sitPhase:'seated'}),'she is already sitting');
});

function walk(sit,from,seconds=12,dt=1/30){
  let position=from,yaw=SEAT.yaw+1,last=null;
  for(let t=0;t<seconds&&sit.phase==='approach';t+=dt){const step=sit.approach({position,yaw,dt});if(!step)break;position=step.position;yaw=step.yaw;last=step;}
  return {position,yaw,last};
}

test('"Sit down" walks her to the spot at a gentle pace, turns her to the view, then she sits and the memory opens once',()=>{
  const sit=createRiverdaleSit(),start=[...OFFER_AT];
  assert.equal(sit.approach({position:start,yaw:0,dt:.03}),null,'nothing happens before the button');
  sit.press();assert.equal(sit.phase,'approach');
  const first=sit.approach({position:start,yaw:SEAT.yaw,dt:1/30});
  assert.ok(first.speed<=WALK_SPEED+1e-6&&first.speed>1,'walks, not teleports: '+first.speed);
  const {position,yaw}=walk(sit,start);
  assert.equal(sit.phase,'sitting');
  assert.ok(Math.hypot(position[0]-SEAT.at[0],position[1]-SEAT.at[1])<.2);
  assert.ok(Math.abs(Math.atan2(Math.sin(yaw-SEAT.yaw),Math.cos(yaw-SEAT.yaw)))<.05,'facing the view');
  // The character is asked to sit once; the woman's sit takes a moment to begin, so asking again waits.
  assert.deepEqual(sit.sitting({sitPhase:'standing',dt:1/30}),{sit:true,open:false});
  assert.deepEqual(sit.sitting({sitPhase:'standing',dt:1/30}),{sit:false,open:false});
  assert.deepEqual(sit.sitting({sitPhase:'sitting',dt:1/30}),{sit:false,open:false});
  let opened=0;
  for(let t=0;t<SEATED_HOLD*2;t+=1/30)if(sit.sitting({sitPhase:'seated',dt:1/30}).open)opened++;
  assert.equal(opened,1);assert.equal(sit.phase,'done');
  assert.ok(!sit.offering(standing(seatPoint(-2))),'nothing more to offer once it opened');
});

test('walking off cancels it, and standing up before the memory opens starts over',()=>{
  const sit=createRiverdaleSit();
  sit.press();sit.cancel();assert.equal(sit.phase,'idle');
  assert.ok(sit.offering(standing(seatPoint(-2))),'the tip comes back');
  sit.press();walk(sit,seatPoint(-2));assert.equal(sit.phase,'sitting');
  for(let t=0;t<SEATED_HOLD/2;t+=1/30)sit.sitting({sitPhase:'seated',dt:1/30});
  assert.equal(sit.sitting({sitPhase:'rising',dt:1/30}).open,false);
  assert.equal(sit.phase,'idle','she stood up too soon');
});

// A standing skeleton with the bones the sit moves, as in man-walk.test.js.
test('the light around the viewpoint stays golden until the memory is hers, and fades out with distance',async()=>{
  const {goldenHourWeight,LOCK_FULL,LOCK_EDGE}=await import('../src/riverdale-memory.js');
  assert.equal(goldenHourWeight(SEAT.at,false),1);
  assert.equal(goldenHourWeight(SEAT.at,true),0,'after the memory the normal day and night return');
  assert.equal(goldenHourWeight([SEAT.at[0]+LOCK_FULL,SEAT.at[1]],false),1);
  assert.equal(goldenHourWeight([SEAT.at[0]+LOCK_EDGE,SEAT.at[1]],false),0);
  const mid=goldenHourWeight([SEAT.at[0]+(LOCK_FULL+LOCK_EDGE)/2,SEAT.at[1]],false);assert.ok(mid>0&&mid<1);
});

test('her controls and the camera are locked from "Sit down" until the memory opens, and a sit that cannot happen frees her', async()=>{
  const {MAX_BUSY}=await import('../src/riverdale-memory.js');
  const sit=createRiverdaleSit();
  assert.equal(sit.locked,false);
  sit.press();assert.equal(sit.locked,true,'walking to the seat');
  sit.cancel();assert.equal(sit.locked,false);
  sit.press();
  for(let t=0;t<MAX_BUSY+1;t+=.5)sit.approach({position:[0,0],yaw:0,dt:.5}); // never gets there
  assert.equal(sit.locked,false,'given up after a long while');
});
test('she sits facing the setting sun', async()=>{
  const {SUN_BEARING}=await import('../src/sunset.js'),f=[-Math.sin(SEAT.yaw),-Math.cos(SEAT.yaw)];
  const bearing=(Math.atan2(f[0],-f[1])*180/Math.PI+360)%360;
  assert.ok(Math.abs(bearing-SUN_BEARING)<.01,String(bearing));
});

test('the tip for the man invites him to stand and look; for her, to sit',()=>{
  assert.equal(sitTip('man').button,'Take it in');assert.ok(!/sit/i.test(sitTip('man').text.join(' ')));
  assert.equal(sitTip('woman').button,'Sit down');
});
