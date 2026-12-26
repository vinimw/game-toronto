import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {headingDegrees,nearestPoint,angleGap,compassSlots,clockText,COMPASS_SPAN} from '../src/hud.js';
import {gameClock,PERIODS} from '../src/game-clock.js';

test('heading is the bearing of the camera yaw (0 is north, positive yaw turns west)',()=>{
  assert.equal(headingDegrees(0),0);
  assert.equal(Math.round(headingDegrees(Math.PI/2)),270);
  assert.equal(Math.round(headingDegrees(-Math.PI/2)),90);
  assert.equal(Math.round(headingDegrees(Math.PI)),180);
  assert.ok(headingDegrees(-1e-9)<360);
});

test('the nearest compass point and the signed gap wrap around north',()=>{
  assert.equal(nearestPoint(0),'N');assert.equal(nearestPoint(350),'N');assert.equal(nearestPoint(30),'NE');
  assert.equal(nearestPoint(100),'E');assert.equal(nearestPoint(300),'NW');assert.equal(nearestPoint(185),'S');
  assert.equal(angleGap(350,10),-20);assert.equal(angleGap(10,350),20);
});

test('the strip puts the current point in the middle and hides what is out of view',()=>{
  const slots=Object.fromEntries(compassSlots(0).map(s=>[s.label,s.x]));
  assert.equal(slots.N,.5);assert.ok(slots.NE>.5&&slots.NW<.5);
  assert.equal(slots.S,null);
  assert.ok(Object.values(slots).filter(x=>x!==null).every(x=>x>=0&&x<=1));
  const east=Object.fromEntries(compassSlots(90).map(s=>[s.label,s.x]));
  assert.equal(east.E,.5);assert.ok(east.N<.5);assert.ok(COMPASS_SPAN>=180);
});

test('the clock pill text is period, 24 hour time and the English (Canada) date',()=>{
  const text=clockText({hours:9,minutes:5,period:'Morning',date:new Date(2026,11,23,12)});
  assert.deepEqual(text,{period:'Morning',time:'09:05',date:'Wed, Dec 23',icon:'sun'});
  assert.equal(clockText({hours:23,minutes:0,period:'Night',date:new Date(2026,0,2)}).icon,'moon');
});

test('the clock module keeps the shape the HUD reads',()=>{
  const reading=gameClock.read();
  assert.ok(Number.isInteger(reading.hours)&&reading.hours>=0&&reading.hours<24);
  assert.ok(Number.isInteger(reading.minutes)&&reading.minutes>=0&&reading.minutes<60);
  assert.ok(PERIODS.includes(reading.period));assert.ok(reading.date instanceof Date);
});

test('the page has the new HUD and keeps every function reachable',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  for(const id of ['clock-pill','compass','mission-card','btn-map','btn-bag','btn-album','btn-objectives','btn-notifications','btn-config','wallet-chip',
    'minimap-button','street-name','btn-run-mode','speed-panel','osm-attribution','data-status','performance','navigation-hud','btn-recenter'])
    assert.match(html,new RegExp(`id="${id}"`),id);
  assert.match(html,/href="https:\/\/www\.openstreetmap\.org\/copyright"/);
  for(const [id,key] of [['btn-map','M'],['btn-bag','I'],['btn-album','J'],['btn-objectives','O']])
    assert.match(html,new RegExp(`id="${id}"[^>]*aria-keyshortcuts="${key}"`),id);
});

test('keys follow the reference: I inventory, J memories, Esc settings',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/if\(key==='j'\)\{showAlbum\(\)/);assert.match(main,/if\(key==='i'\)\{showBag\(\)/);
  assert.doesNotMatch(main,/key==='b'/);assert.match(main,/showConfig\(\);return;\}/);
});
