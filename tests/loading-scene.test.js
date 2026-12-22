import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {loadingTips} from '../src/loading-scene.js';
import {planRide,restAt,rideScale,rideSway,stateAt} from '../src/loading-ride.js';

const file=path=>new URL('../'+path,import.meta.url);
const read=path=>readFileSync(file(path),'utf8');

test('the loading page keeps the elements that the game and the review tools use',()=>{
  const html=read('index.html');
  for(const id of ['loading-scene','transition-bar','transition-fill','transition-label','transition-stage',
    'transition-percent','transition-bytes','transition-hint','transition-tip','transition-retry','transition-alt'])
    assert.equal(html.split(`id="${id}"`).length,2,id);
  assert.match(html,/id="loading-scene" aria-hidden="true"/);
});

test('the pictures are requested by the page itself, stay light and are approved for the site',()=>{
  const html=read('index.html'),approved=read('tools/check-pages-dist.mjs');
  let bytes=0;
  for(const name of ['street','streetcar']){
    const path=`assets/loading/${name}.webp`;
    assert.ok(html.includes(`src="/${path}"`),path);
    assert.ok(approved.includes(`'${path}'`),path);
    bytes+=statSync(file('public/'+path)).size;
  }
  assert.ok(bytes<450*1024,'loading pictures: '+bytes+' bytes');
});

test('loops only touch transform and opacity, and the bar shows the measured progress',()=>{
  const css=read('src/loading-screen.css');
  assert.match(css,/\.load-knob \{[^}]*var\(--p, 0\)/);
  for(const [,body] of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)/g))
    for(const [,property] of body.matchAll(/([\w-]+):/g))assert.ok(['transform','opacity'].includes(property),property);
  for(const path of ['src/main.js','src/characters/selection-screen.js'])
    assert.match(read(path),/paintLoadingScene\(snapshot\.fraction\)/,path);
});

// Seconds and progress of a real load, with its jumps and its long stop while the world is built.
const REAL=[[0,0],[.8,.46],[13.2,.6],[13.6,.615],[14,.66],[16.2,.8],[17.4,.94],[18.3,.96],[19,.98],[19.8,.995],[20.2,1]];
function follow(steps,seconds){
  let states=planRide({...restAt(0),v:.03},0),started=0,next=0;
  const track=[];
  for(let t=0;t<seconds;t+=1/60){
    while(next<steps.length&&steps[next][0]<=t){
      states=planRide(stateAt(states,t-started),steps[next][1]);started=t;next++;
    }
    track.push({t,p:steps[next-1]?.[1]??0,...stateAt(states,t-started)});
  }
  return track;
}

test('the streetcar rolls smoothly through the jumps of a real load',()=>{
  const track=follow(REAL,26);
  for(let i=1;i<track.length;i++){
    const before=track[i-1],now=track[i];
    assert.ok(now.x>=before.x-1e-9,'never backwards at '+now.t);
    assert.ok(now.x-before.x<.008,'no jump at '+now.t+': '+(now.x-before.x));
    assert.ok(Math.abs(now.v-before.v)<.012,'no jerk at '+now.t+': '+(now.v-before.v));
    assert.ok(now.x<=now.p+.0501,'at most a little ahead of the progress at '+now.t);
  }
  assert.ok(track.at(-1).x>.995,'it arrives');
  // It is still rolling some seconds into the long stop, and then rests.
  const at=t=>track.find(item=>item.t>=t);
  assert.ok(at(5).v>.001);
  assert.ok(at(13).v<.004);
});

test('the streetcar grows by perspective and only rocks while it rolls',()=>{
  assert.ok(Math.abs(rideScale(0,.2,1.28)-.2)<1e-9);
  assert.ok(Math.abs(rideScale(1,.2,1.28)-1.28)<1e-9);
  assert.ok(rideScale(.2,.2,1.28)-rideScale(0,.2,1.28)<(rideScale(1,.2,1.28)-rideScale(.8,.2,1.28))/3);
  const still=rideSway({v:0,odometer:.4});
  assert.equal(Math.abs(still.lift)+Math.abs(still.roll),0);
});

test('tips match the controls of the device',()=>{
  assert.equal(loadingTips(true).length,loadingTips(false).length);
  assert.doesNotMatch(loadingTips(true).join(' '),/Shift|mouse|Press/i);
  for(const tip of [...loadingTips(true),...loadingTips(false)])assert.equal(tip.split('*').length%2,1,tip);
});
