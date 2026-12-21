import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync,existsSync} from 'node:fs';
import {VILLAGE_SHOPS,villageShopAnchors} from '../src/village-shops.js';
import {libraryAnchors,libraryObstacles} from '../src/wychwood-library.js';
import {PLAZA_ID,plazaAnchors,plazaObstacles} from '../src/tower-hill-plaza.js';
import {LANDMARK_MODELS} from '../src/toronto-landmarks.js';
import {TORONTO_ARRIVALS} from '../src/toronto-objectives.js';

const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8'));
const list=Array.isArray(landmarks)?landmarks:landmarks.landmarks;

test('every Forest Hill Village shop is an imported landmark with a model', () => {
  for(const {id} of VILLAGE_SHOPS){
    assert.ok(list.some(l=>l.id===id),`${id} imported`);
    assert.ok(LANDMARK_MODELS[id],`${id} registered`);
    for(const lod of ['near','far']){
      const f=new URL(`../public/assets/landmarks/${id}-${lod}.glb`,import.meta.url);
      assert.ok(existsSync(f),`${id} ${lod} exists`);
      assert.ok(statSync(f).size<900e3,`${id} ${lod} stays within budget`);
    }
  }
});

test('shop and plaza spawn anchors resolve', () => {
  const ids=new Set([...villageShopAnchors(list),...plazaAnchors(list),...libraryAnchors(list)].map(a=>a.id));
  for(const id of ['fhv:bmo','fhv:td','fhv:starbucks','fhv:rexall','fhv:scotiabank','fhv:cibc','fhv:kitchen-table','fhv:joe-fresh','fhv:harvey-s','fhv:wychwood-pub','fhv:club-pilates','fhv:dutch-dreams','fhv:vaughan-road-dental','fhv:booyah','fhv:blue-paisley-fine-rugs','wychwood-library:entrance','tower-hill-plaza:entrance'])assert.ok(ids.has(id),id);
});

test('Tower Hill Plaza is a discovery landmark with solid props', () => {
  const a=TORONTO_ARRIVALS.find(x=>x.id===PLAZA_ID);
  assert.ok(a?.discovery&&a.landmark===PLAZA_ID);
  assert.ok(list.some(l=>l.id===PLAZA_ID));
  assert.ok(plazaObstacles().length>10);
});

test('the Wychwood library is a landmark with its model and a solid planter', () => {
  assert.ok(list.some(l=>l.id==='wychwood-library'));
  assert.ok(LANDMARK_MODELS['wychwood-library']?.near);
  assert.ok(existsSync(new URL('../public/assets/landmarks/wychwood-library-near.glb',import.meta.url)));
  assert.equal(libraryObstacles().length,1);
});
