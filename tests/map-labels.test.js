import test from 'node:test';
import assert from 'node:assert/strict';
import {drawLocalMap} from '../src/local-map.js';

// Spec 0108: shopfront strips are never labelled, and a name is written once, never over another label.
test('map labels skip shopfront strips, repeats and overlaps',()=>{
  globalThis.devicePixelRatio=1;
  const texts=[];
  const ctx=new Proxy({}, {set(){return true;},get(_,key){
    if(key==='fillText')return text=>texts.push(text);
    if(key==='measureText')return text=>({width:text.length*6});
    return ()=>{};
  }});
  const ring=(x,z)=>[[x,z],[x+10,z],[x+10,z+10],[x,z+10],[x,z]];
  const landmarks=[
    {id:'a',name:'Shopfronts, Eglinton Avenue West',points:ring(100,100)},
    {id:'b',name:'Forest Hill Village shopfronts',points:ring(120,100)},
    {id:'c',name:'Library',points:ring(300,300)},
    {id:'d',name:'Library',points:ring(310,300)},
    {id:'e',name:'Library Annex',points:ring(301,301)},
  ];
  const world={bbox:[0,0,500,500],features:[],city:{corridor:true,overview:{roads:[]},context:{bbox:[0,0,500,500]},
    sectors:[],station:{entrance:{position:[0,0]}},landmarks:{landmarks}}};
  const canvas={getBoundingClientRect:()=>({width:900,height:500}),getContext:()=>ctx,ownerDocument:{createElement:()=>({getContext:()=>({drawImage(){}})})}};
  drawLocalMap(canvas,world,[],[10,10],[],[],0,{zoom:'local',center:[250,250],radius:300});
  assert.equal(texts.filter(t=>/shopfronts/i.test(t)).length,0);
  assert.equal(texts.filter(t=>t==='Library').length,1);
  assert.equal(texts.includes('Library Annex'),false,'an overlapping label is dropped');
});

test('a visited place is not written twice (arrival and landmark outline) nor under the player',()=>{
  globalThis.devicePixelRatio=1;
  const texts=[];
  const ctx=new Proxy({}, {set(){return true;},get(_,key){
    if(key==='fillText')return text=>texts.push(text);
    if(key==='measureText')return text=>({width:text.length*6});
    return ()=>{};
  }});
  const ring=[[250,240],[260,240],[260,250],[250,250],[250,240]];
  const world={bbox:[0,0,500,500],features:[],city:{corridor:true,overview:{roads:[]},context:{bbox:[0,0,500,500]},
    sectors:[],station:{entrance:{position:[0,0]}},landmarks:{landmarks:[{id:'x',name:'Casa Loma',points:ring}]}}};
  const arrivals=[{id:'casa-loma',name:'Casa Loma',full:'Casa Loma',landmark:'casa-loma',reached:true,entrance:[255,245],destination:[255,245]}];
  const canvas={getBoundingClientRect:()=>({width:900,height:500}),getContext:()=>ctx,ownerDocument:{createElement:()=>({getContext:()=>({drawImage(){}})})}};
  drawLocalMap(canvas,world,[],[255,245],[],arrivals,0,{zoom:'local',center:[255,245],radius:300});
  assert.equal(texts.filter(t=>/^(✓ )?Casa Loma$/.test(t)).length,1,texts.join('|'));
});
