import test from 'node:test';
import assert from 'node:assert/strict';
import {drawLocalMap} from '../src/local-map.js';

// Spec 0137: records the arrow of the character, the target ring and how often the still part of the map is painted.
function harness(){
  globalThis.devicePixelRatio=1;
  const log={arrow:null,ring:null,buildings:0,rotations:[]};
  const context=()=>{
    let path=[],fill='',stroke='',arc=null;
    return new Proxy({}, {
      set(_,key,value){if(key==='fillStyle')fill=value;if(key==='strokeStyle')stroke=value;return true;},
      get(_,key){
        if(key==='beginPath')return ()=>{path=[];arc=null;};
        if(key==='moveTo'||key==='lineTo')return (...p)=>{path.push(p);};
        if(key==='arc')return (x,y)=>{arc=[x,y];};
        if(key==='rotate')return angle=>{log.rotations.push(angle);};
        if(key==='fill')return ()=>{if(fill==='#baaa97')log.buildings++;if(fill==='#274c40'&&path.length===3)log.arrow=path;};
        if(key==='stroke')return ()=>{if(stroke==='#326fa0'&&arc)log.ring=arc;};
        if(key==='measureText')return ()=>({width:20});
        return ()=>{};
      },
    });
  };
  const ctx=context();
  const canvas={getBoundingClientRect:()=>({width:170,height:132}),getContext:()=>ctx,
    ownerDocument:{createElement:()=>({getContext:context})}};
  const world={bbox:[0,0,10,10],features:[],city:{corridor:true,overview:{roads:[]},context:{bbox:[-2000,-2000,2000,2000]},
    sectors:[],station:{entrance:{position:[0,0]}},
    mapDetail:{tiles:[{bounds:[-100,-100,100,100],layers:{building:[[10,10,20,10,20,20,10,20]]}}]}}};
  const draw=(position,heading,up,target)=>drawLocalMap(canvas,world,[],position,[],[],heading,
    {zoom:'minimap',up,navigation:target?{target:{entrance:target},points:[]}:null});
  return {log,draw};
}

test('walking away from the camera, the minimap arrow points up whatever the direction',()=>{
  for(const yaw of [0,.7,Math.PI/2,2.9,Math.PI,-2]){
    const {log,draw}=harness();
    // A target far ahead of her: she faces local (-sin, -cos).
    draw([0,0],yaw,yaw,[-Math.sin(yaw)*900,-Math.cos(yaw)*900]);
    const [tip]=log.arrow;
    assert.ok(Math.abs(tip[0]-85)<1e-6&&tip[1]<66,`yaw ${yaw}: the arrow must point up`);
    assert.ok(Math.abs(log.ring[0]-85)<1e-6&&Math.abs(log.ring[1]-12)<1e-6,`yaw ${yaw}: a target ahead sits at the top`);
    assert.ok(log.rotations.every(angle=>angle===yaw)&&log.rotations.length===2,'the map and the north needle turn together');
  }
});

test('the arrow still shows her direction when the camera looks elsewhere',()=>{
  const {log,draw}=harness();
  draw([0,0],Math.PI,0);
  assert.ok(log.arrow[0][1]>66,'facing the camera, she points down');
});

test('a target off the minimap keeps its true direction on the edge',()=>{
  const {log,draw}=harness();
  draw([0,0],0,0,[300,-900]);
  const [x,y]=log.ring;
  assert.ok(Math.abs((x-85)/(66-y)-300/900)<1e-6);
});

test('turning and short walks reuse the painted map',()=>{
  const {log,draw}=harness();
  for(let i=0;i<20;i++)draw([i*.9,0],i*.3,i*.3);
  assert.equal(log.buildings,1);
  draw([60,0],0,0);
  assert.equal(log.buildings,2);
});

test('the target ring stays clear of the badges in the right corners',()=>{
  for(const target of [[900,700],[900,-700],[900,500],[600,-600]]){
    const {log,draw}=harness();
    draw([0,0],0,0,target);
    const [x,y]=log.ring;
    assert.ok(x<=170-45||Math.abs(y-66)<=31,`target ${target} under a badge`);
  }
});
