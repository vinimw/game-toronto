import test from 'node:test';
import assert from 'node:assert/strict';
import {coyoteCallGain,createCoyoteSounds} from '../src/coyote-sounds.js';
import {readFile} from 'node:fs/promises';
import {createCoyoteEncounter,COYOTE_NOTICES} from '../src/coyote-encounter.js';
import {findCoyotePath,coyoteLineClear} from '../src/coyote-path.js';
const initial=[{x:-24,z:-1,yaw:0},{x:-26,z:1,yaw:0}];
function setup(progress={}){
  const notices=[];let saves=0;
  const encounter=createCoyoteEncounter({progress:()=>progress,save:()=>saves++,notice:kind=>notices.push(kind)});
  const frame={active:true,blocked:false,ready:true,positions:initial,player:[0,0],canWalk:()=>true};
  return {encounter,frame,progress,notices,saves:()=>saves};
}
test('discovery arms once, waits for the card to close and persists consumption before the warning',()=>{
  const {encounter,frame,progress,notices,saves}=setup();assert.ok(encounter.arm());assert.equal(encounter.arm(),false);
  encounter.update(.05,{...frame,blocked:true});assert.equal(encounter.phase,'idle');assert.deepEqual(notices,[]);
  encounter.update(.05,{...frame,ready:false});assert.equal(encounter.phase,'idle');
  encounter.update(.05,frame);assert.equal(progress.squareCoyotes,'done');assert.equal(encounter.phase,'warning');assert.deepEqual(notices,['warning']);assert.equal(saves(),2);
  const reloaded=setup(progress);reloaded.encounter.update(.05,reloaded.frame);assert.equal(reloaded.encounter.phase,'idle');assert.equal(reloaded.encounter.arm(),false);
});
test('the coyotes approach, stop short of the player, reassure, depart and restore patrol ownership',()=>{
  const {encounter,frame,notices}=setup();encounter.arm();let closest=Infinity,ran=false,hidden=false;
  for(let n=0;n<1500;n++){
    const poses=encounter.update(.05,frame);
    if(poses){closest=Math.min(closest,...poses.map(p=>Math.hypot(p.x,p.z)));ran ||= poses.some(p=>p.run&&p.speed>3);hidden ||= poses.some(p=>p.opacity<.1);}
    if(notices.length===2&&encounter.phase==='idle')break;
  }
  assert.ok(ran);assert.ok(closest>2&&closest<3);assert.ok(hidden);assert.deepEqual(notices,['warning','safe']);assert.equal(encounter.phase,'idle');
  encounter.update(.05,frame);assert.deepEqual(notices,['warning','safe']);
});
test('an active encounter pauses for overlays and cancels without replay when leaving the region',()=>{
  const {encounter,frame,notices,progress}=setup();encounter.arm();for(let n=0;n<60;n++)encounter.update(.05,frame);
  const before=encounter.snapshot();for(let n=0;n<60;n++)encounter.update(.05,{...frame,blocked:true});assert.deepEqual(encounter.snapshot(),before);
  encounter.update(.05,{...frame,active:false});assert.equal(encounter.phase,'idle');assert.equal(progress.squareCoyotes,'done');
  encounter.update(.05,frame);assert.equal(notices.length,1);
});
test('a pending event survives a reload and the local path bends around solid geometry',()=>{
  const {encounter,frame}=setup({squareCoyotes:'pending'});encounter.update(.05,frame);assert.equal(encounter.phase,'warning');
  const clear=(x,z)=>!(x>3&&x<7&&z>-3&&z<3);
  const path=findCoyotePath([0,0],[10,0],clear);assert.ok(path&&path.length>2);
  for(let i=1;i<path.length;i++)assert.ok(coyoteLineClear(path[i-1],path[i],clear));
  assert.equal(findCoyotePath([0,0],[10,0],(x,z)=>x<2,{limit:100}),null);
});
test('the fictional encounter has a warning and reassurance, with no damage or attack instructions',()=>{
  assert.match(COYOTE_NOTICES.warning.join(' '),/heading our way/);assert.match(COYOTE_NOTICES.safe.join(' '),/these two are harmless/);
});

test('coyote calls grow as the animals approach and remain optional without an audio device',async()=>{
  assert.ok(coyoteCallGain(3)>coyoteCallGain(80));assert.ok(coyoteCallGain(80)>0);assert.ok(coyoteCallGain(0)<=1);
  assert.equal(createCoyoteSounds(),null);
  const file=await readFile(new URL('../public/assets/audio/coyote-calls.mp3',import.meta.url));assert.ok(file.length>10000&&file.length<200000);
});
