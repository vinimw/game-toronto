import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {skylineSvg,streetSvg,curbSvg,loadingTips} from '../src/loading-scene.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('night and day pictures share the same shapes, so they can crossfade',()=>{
  const heights=markup=>markup.match(/viewBox="[^"]+"/)[0];
  for(const draw of [skylineSvg,streetSvg,curbSvg]){
    assert.equal(draw('day'),draw('day'),'the drawing is the same on every visit');
    assert.equal(heights(draw('day')),heights(draw('night')));
    assert.doesNotMatch(draw('day')+draw('night'),/NaN|undefined/);
  }
  const bricks=mode=>[...streetSvg(mode).matchAll(/<rect x="([\d.-]+)" y="([\d.-]+)"/g)].map(match=>match[1]+','+match[2]).join();
  assert.equal(bricks('day'),bricks('night'));
});

test('the loading page keeps the elements that the game and the review tools use',()=>{
  const html=read('index.html');
  for(const id of ['loading-scene','transition-bar','transition-fill','transition-stops','transition-label','transition-stage',
    'transition-percent','transition-bytes','transition-hint','transition-tip','transition-retry','transition-alt'])
    assert.equal(html.split(`id="${id}"`).length,2,id);
  assert.match(html,/id="loading-scene" aria-hidden="true"/);
});

test('the streetcar and the bar move with the measured progress, not with a timer',()=>{
  const css=read('src/loading-screen.css');
  assert.match(css,/\.ls-run \{[^}]*translateX\(calc\(var\(--p, 0\) \* 100%\)\)/);
  assert.doesNotMatch(css.match(/\.ls-run \{[^}]*\}/)[0],/animation/);
  // Looping animations only touch transform and opacity: they run while the main thread is busy.
  for(const [,body] of css.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})+)/g))
    for(const [,property] of body.matchAll(/([\w-]+):/g))assert.ok(['transform','opacity'].includes(property),property);
  for(const file of ['src/main.js','src/characters/selection-screen.js'])
    assert.match(read(file),/paintLoadingScene\(snapshot\.fraction\)/,file);
});

test('tips match the controls of the device',()=>{
  assert.equal(loadingTips(true).length,loadingTips(false).length);
  assert.doesNotMatch(loadingTips(true).join(' '),/Shift|mouse|Press/i);
});
