import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {loadingTips} from '../src/loading-scene.js';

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

test('the streetcar and the bar move with the measured progress, not with a timer',()=>{
  const css=read('src/loading-screen.css');
  const car=css.match(/\.ls-car \{[^}]*\}/)[0];
  assert.match(car,/transform: scale\(calc\([^;]*var\(--p, 0\)\)\)/);
  assert.doesNotMatch(car,/animation/);
  assert.match(css,/\.load-knob \{[^}]*var\(--p, 0\)/);
  // Looping animations only touch transform and opacity: they run while the main thread is busy.
  for(const [,body] of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)/g))
    for(const [,property] of body.matchAll(/([\w-]+):/g))assert.ok(['transform','opacity'].includes(property),property);
  for(const path of ['src/main.js','src/characters/selection-screen.js'])
    assert.match(read(path),/paintLoadingScene\(snapshot\.fraction\)/,path);
});

test('tips match the controls of the device',()=>{
  assert.equal(loadingTips(true).length,loadingTips(false).length);
  assert.doesNotMatch(loadingTips(true).join(' '),/Shift|mouse|Press/i);
  for(const tip of [...loadingTips(true),...loadingTips(false)])assert.equal(tip.split('*').length%2,1,tip);
});
