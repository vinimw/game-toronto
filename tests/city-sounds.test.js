// Spec 0197: the sounds of the city: cars passing, the wash of traffic and the building sites.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BED_RADIUS,CONSTRUCTION_SITES,HEARD,SITE_EVENTS,SITE_HEARD,VOICES,carDrive,carLoudness,createCitySounds,createSiteClock,nearestCars,nearestSite,panOf,trafficWash} from '../src/city-sounds.js';
import {siteLayout} from '../src/redpath-roehampton.js';

const car=(key,x,z,v=10,dx=1,dz=0)=>({key,x,z,v,dx,dz});

test('a car is loud beside her, soft at a distance, and silent past HEARD',()=>{
  assert.ok(carLoudness(1)>.95);assert.ok(carLoudness(12)>.4&&carLoudness(12)<.6);assert.ok(carLoudness(40)<.1);
  assert.equal(carLoudness(HEARD),0);assert.equal(carLoudness(HEARD+50),0);
  for(let d=1;d<HEARD;d+=3)assert.ok(carLoudness(d+3)<=carLoudness(d),'never louder further away');
  assert.ok(carDrive(0)<.25,'a car that stands only idles');assert.equal(carDrive(30),1);
});

test('a sound on her right is panned right and one on her left left, whichever way she looks',()=>{
  assert.ok(panOf([20,0],[0,0],0)>.5,'east is right when looking north');assert.ok(panOf([-20,0],[0,0],0)<-.5);
  assert.ok(panOf([0,-20],[0,0],0)===0,'straight ahead');
  assert.ok(panOf([0,-20],[0,0],Math.PI/2)>.5,'looking west, north is on her right');assert.ok(panOf([20,0],[0,0],Math.PI/2)<.01&&Math.abs(panOf([20,0],[0,0],Math.PI/2))<.01,'and east is behind her');
  assert.equal(panOf([0,0],[0,0],1),0);
  for(const yaw of [0,1,2,3,4,5])assert.ok(Math.abs(panOf([30,-12],[0,0],yaw))<=.85+1e-9);
});

test('only the nearest cars are voiced, with their side and the speed along the line to her',()=>{
  const cars=[car('far',300,0),car('a',10,0,8,-1,0),car('b',0,30,5,0,1),car('c',-20,0,12,-1,0),car('d',45,5),car('e',60,0),car('f',0,-50)];
  const heard=nearestCars(cars,[0,0],0);
  assert.equal(heard.length,VOICES);assert.deepEqual(heard.map(c=>c.key),['a','c','b','d']);
  assert.ok(heard[0].away<0,'car a drives towards her');assert.ok(heard[1].away>0,'car c drives away from her');
  assert.ok(heard[0].pan>0&&heard[1].pan<0);assert.ok(nearestCars([car('x',HEARD+1,0)],[0,0],0).length===0);
});

test('an empty street is quiet, an avenue of cars is a wash, and a stopped car adds less',()=>{
  const here=[0,0],line=n=>Array.from({length:n},(_,i)=>car('c'+i,-60+i*12,10));
  assert.equal(trafficWash([],here),0);
  const some=trafficWash(line(4),here),many=trafficWash(line(10),here);
  assert.ok(some>0&&many>some&&many<=1);
  assert.ok(trafficWash(line(10).map(c=>({...c,v:0})),here)<many);
  assert.equal(trafficWash([car('far',BED_RADIUS+10,0)],here),0);
});

test('a building site is heard from its edge, louder as she nears it, and the nearest one wins',()=>{
  const site=CONSTRUCTION_SITES[0],at=[site.x,site.z];
  const inside=nearestSite(at,0),close=nearestSite([site.x+site.r+10,site.z],0),far=nearestSite([site.x+site.r+120,site.z],0);
  assert.equal(inside.site.id,site.id);assert.equal(inside.distance,0);assert.ok(inside.level>.95);
  assert.ok(close.level<inside.level&&far.level<close.level&&far.level>0);
  assert.equal(nearestSite([site.x+site.r+SITE_HEARD+5,site.z],0),null);
  assert.equal(nearestSite([0,0],0),null,'the middle of the map has no site');
  assert.equal(nearestSite([site.x,site.z],0,[]),null);
  const two=[{id:'a',x:0,z:0,r:10},{id:'b',x:50,z:0,r:10}];
  assert.equal(nearestSite([40,0],0,two).site.id,'b');
});

test('the building sites are where the map has them',async()=>{
  const data=JSON.parse(await readFile(new URL('../public/data/toronto-landmarks.json',import.meta.url))),l=data.landmarks.find(x=>x.id==='redpath-roehampton');
  const tower=siteLayout(l).at(23,16),site=CONSTRUCTION_SITES.find(s=>s.id==='redpath-tower');
  assert.ok(Math.hypot(tower[0]-site.x,tower[1]-site.z)<site.r,'the tower stands inside its site');
  assert.ok(site.crane);assert.equal(new Set(CONSTRUCTION_SITES.map(s=>s.id)).size,CONSTRUCTION_SITES.length);
  for(const s of CONSTRUCTION_SITES)assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.z)&&s.r>0);
});

test('the workers make a different noise every few seconds, never all at once, and the same seed makes the same day',()=>{
  const run=seed=>{let n=seed;const random=()=>(n=(n*1664525+1013904223)>>>0)/4294967296,clock=createSiteClock(random),log=[];for(let t=0;t<600;t+=.05)for(const e of clock(.05))log.push([Math.round(t),e.name]);return log;};
  const a=run(5),names=new Set(a.map(([,name])=>name));
  assert.deepEqual(a,run(5));assert.deepEqual([...names].sort(),Object.keys(SITE_EVENTS).sort());
  const count=name=>a.filter(([,n])=>n===name).length;
  assert.ok(count('hammer')>=600/SITE_EVENTS.hammer.every[1]*.8&&count('hammer')<=600/SITE_EVENTS.hammer.every[0]+2);
  assert.ok(count('beeper')<count('hammer'),'the reversing lorry is the rarest');
  const crane=(()=>{let n=1;const random=()=>(n=(n*1664525+1013904223)>>>0)/4294967296,clock=createSiteClock(random);let k=0;for(let t=0;t<600;t+=.05)k+=clock(.05,true).length;return k;})();
  assert.ok(crane>=a.length,'a crane adds the odd clank');
});

test('without Web Audio there is no city sound and no error',()=>{
  assert.equal(createCitySounds({output:null}),null);
});

test('with a context that is not running, nothing is built and nothing fails',()=>{
  const sounds=createCitySounds({output:{running:false,context:null,latency:0}});
  sounds.setVolume(1);sounds.update(.016,{cars:[car('a',5,0)],position:[0,0]});
  assert.equal(sounds.state.context,'none');assert.deepEqual(sounds.state.heard,[]);
});
