import test from 'node:test';
import assert from 'node:assert/strict';
import {drawLocalMap} from '../src/local-map.js';

test('first zoom step preserves projection and moves inward even for tiny wheel deltas',()=>{
  globalThis.devicePixelRatio=1;
  const context=new Proxy({}, {get:()=>()=>{}});
  const world={bbox:[0,0,100,100],features:[],city:{
    corridor:true,overview:{roads:[]},context:{bbox:[0,0,12000,16000]},
    sectors:[],station:{entrance:{position:[0,0]}}
  }};
  for(const [width,height] of [[1280,680],[1800,390],[390,660]]){
    const canvas={getBoundingClientRect:()=>({width,height}),getContext:()=>context};
    const overview=drawLocalMap(canvas,world,[],[50,50],[],[],0,{zoom:'corridor'});
    const px=width*.53,py=height*.47;
    const point=overview.pointAt(px,py);
    const centre=overview.pointAt(width/2,height/2);
    const factor=.999;
    const zoomCentre=point.map((v,i)=>v+(centre[i]-v)*factor);
    const local=drawLocalMap(canvas,world,[],[50,50],[],[],0,{
      zoom:'local',radius:overview.radius*factor,center:zoomCentre
    });
    assert.ok(local.scale>overview.scale,'first step must zoom inward');
    assert.ok(Math.abs(local.scale-overview.scale/factor)<1e-10);
    const anchored=local.pointAt(px,py);
    assert.ok(Math.hypot(anchored[0]-point[0],anchored[1]-point[1])<1e-8);
  }
});
