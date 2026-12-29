import test from 'node:test';
import assert from 'node:assert/strict';
import {PlayerController,WALK_SPEED,RUN_SPEED} from '../src/player-controller.js';
import {createWalkTest} from '../src/movement.js';
import {speedShortcut,bindSpeedPanel} from '../src/speed-panel.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const open=()=>true;
function move(player,running=false,canWalk=open,position=[-4,-4],right=1,forward=0){
  return player.move(position,{right,forward,yaw:0,running,dt:.05,canWalk});
}
for(const multiplier of [1,2,3,5,10,15])test(`${multiplier}x scales walk/run but preserves cadence and heading`,()=>{
  const player=new PlayerController();player.setMultiplier(multiplier);
  const walk=move(player),run=move(player,true);
  close(walk.speed,WALK_SPEED*multiplier);close(run.speed,RUN_SPEED*multiplier);
  close(walk.animationSpeed,WALK_SPEED);close(run.animationSpeed,RUN_SPEED);
  close(walk.heading,-Math.PI/2);assert.ok(run.position.every(Number.isFinite));
});
test('half steps, clamping, immediate reset and fresh-session default',()=>{
  const player=new PlayerController();
  for(let i=1;i<=15;i+=.5)assert.equal(player.setMultiplier(i),i);
  assert.equal(player.setMultiplier(Infinity),15);assert.equal(player.setMultiplier(NaN),15);
  assert.equal(player.setMultiplier(-2),1);assert.equal(player.setMultiplier(20),15);
  player.setMultiplier(1);close(move(player,true).speed,RUN_SPEED);
  player.setMultiplier(5);assert.equal(new PlayerController().multiplier,1);
});
test('15x diagonal substeps stop at thin obstacles, water and bounds',()=>{
  const player=new PlayerController();player.setMultiplier(15);
  for(const kind of ['building','water']){
    const canWalk=createWalkTest([{kind,points:[[0,-10],[.01,-10],[.01,10],[0,10]]}],[-10,-10,10,10]);
    const result=move(player,true,canWalk,[-1,0]);
    assert.ok(result.position[0]<-.35);assert.ok(result.position[0]>-1);
    const diagonal=move(player,true,canWalk,[-1,0],1,1);assert.ok(diagonal.position[0]<-.35);assert.ok(diagonal.position[1]<0);
    const stopped=move(player,true,canWalk,[-.36,0]);assert.equal(stopped.speed,0);assert.equal(stopped.animationSpeed,0);
  }
  const bounded=move(player,true,createWalkTest([],[-5,-5,5,5]),[4,0]);assert.ok(bounded.position[0]<4.65);
});
test('shortcuts do not hijack browser zoom or text/slider editing',()=>{
  assert.equal(speedShortcut({key:'+'}),1);assert.equal(speedShortcut({key:'='}),1);assert.equal(speedShortcut({key:'-'}),-1);
  for(const modifier of ['ctrlKey','metaKey','altKey'])assert.equal(speedShortcut({key:'+',[modifier]:true}),0);
  assert.equal(speedShortcut({key:'-',target:{closest:()=>true}}),0);
  assert.equal(speedShortcut({key:'w'}),0);
});
class Element extends EventTarget {
  attributes={};dataset={};hidden=false;value='';textContent='';disabled=false;
  setAttribute(key,value){this.attributes[key]=value;}
}
test('slider, buttons, minimize and output stay synchronized without persistence',()=>{
  const selectors=['input','[data-multiplier]','[data-configured]','[data-actual]','[data-toggle]','[data-chevron]','[data-body]','[data-minus]','[data-plus]','[data-normal]'];
  const nodes=Object.fromEntries(selectors.map(s=>[s,new Element()]));
  const root=new Element();root.querySelector=s=>nodes[s];
  const player=new PlayerController(),panel=bindSpeedPanel(root,player,{minimized:true});
  assert.equal(nodes['[data-body]'].hidden,true);assert.equal(root.dataset.collapsed,'true');
  nodes['[data-toggle]'].dispatchEvent(new Event('click'));assert.equal(nodes['[data-body]'].hidden,false);
  nodes.input.value='3.5';nodes.input.dispatchEvent(new Event('input'));assert.equal(player.multiplier,3.5);
  nodes['[data-plus]'].dispatchEvent(new Event('click'));assert.equal(player.multiplier,4);
  nodes['[data-minus]'].dispatchEvent(new Event('click'));assert.equal(player.multiplier,3.5);
  panel.update(17.85);assert.equal(nodes['[data-actual]'].textContent,'Current: 17.9 u/s');
  assert.equal(nodes.input.max,'15');
  nodes.input.value='14.5';nodes.input.dispatchEvent(new Event('input'));
  nodes['[data-plus]'].dispatchEvent(new Event('click'));
  assert.equal(nodes['[data-multiplier]'].textContent,'15×');
  assert.equal(nodes['[data-plus]'].disabled,true);
  nodes['[data-normal]'].dispatchEvent(new Event('click'));assert.equal(player.multiplier,1);assert.equal(nodes.input.value,'1');
  assert.equal(nodes['[data-minus]'].disabled,true);assert.match(nodes['[data-configured]'].textContent,new RegExp(`${WALK_SPEED}`.replace('.','\\.')+'.*'+`${RUN_SPEED}`.replace('.','\\.')));
});

test('speed controls and shortcuts require access; leaving admin resets manual speed and keeps gameplay boosts',()=>{
  const selectors=['input','[data-multiplier]','[data-configured]','[data-actual]','[data-toggle]','[data-chevron]','[data-body]','[data-minus]','[data-plus]','[data-normal]'];
  const nodes=Object.fromEntries(selectors.map(s=>[s,new Element()])),root=new Element();root.querySelector=s=>nodes[s];
  let allowed=false;const player=new PlayerController(),panel=bindSpeedPanel(root,player,{enabled:()=>allowed,minimized:true});
  assert.equal(root.hidden,true);assert.equal(nodes.input.disabled,true);
  let prevented=false;const key={key:'+',preventDefault:()=>{prevented=true;}};assert.equal(panel.shortcut(key),false);assert.equal(prevented,false);
  nodes.input.value='8';nodes.input.dispatchEvent(new Event('input'));nodes['[data-plus]'].dispatchEvent(new Event('click'));assert.equal(player.multiplier,1);
  allowed=true;panel.syncAccess();assert.equal(root.hidden,false);assert.equal(nodes.input.disabled,false);
  nodes.input.value='8';nodes.input.dispatchEvent(new Event('input'));assert.equal(player.multiplier,8);assert.equal(panel.shortcut(key),true);assert.equal(player.multiplier,8.5);
  player.setBoost({walk:2,run:2});allowed=false;panel.syncAccess();assert.equal(root.hidden,true);assert.equal(nodes['[data-body]'].hidden,true);assert.equal(player.multiplier,1);assert.equal(player.effectiveMultiplier(),2);
  nodes['[data-plus]'].dispatchEvent(new Event('click'));assert.equal(player.multiplier,1);assert.equal(panel.shortcut(key),false);
  allowed=true;panel.syncAccess();assert.equal(player.multiplier,1);assert.equal(root.hidden,false);
});
