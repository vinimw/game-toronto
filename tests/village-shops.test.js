import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync,existsSync} from 'node:fs';
import {ALL_SHOPS,villageShopAnchors,villageShopLayout} from '../src/village-shops.js';
import {corridorWorld} from '../src/toronto-corridor.js';
import {planBuilding} from '../src/toronto-buildings.js';
import {libraryAnchors,libraryObstacles} from '../src/wychwood-library.js';
import {PLAZA_ID,plazaAnchors,plazaObstacles} from '../src/tower-hill-plaza.js';
import {LANDMARK_MODELS} from '../src/toronto-landmarks.js';
import {TORONTO_ARRIVALS} from '../src/toronto-objectives.js';

const landmarks=JSON.parse(readFileSync(new URL('../public/data/toronto-landmarks.json',import.meta.url),'utf8'));
const list=Array.isArray(landmarks)?landmarks:landmarks.landmarks;

test('every Forest Hill Village shop is an imported landmark with a model', () => {
  for(const {id} of ALL_SHOPS){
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
  for(const id of ['fhv:bmo','fhv:td','fhv:starbucks','fhv:rexall','fhv:scotiabank','fhv:cibc','fhv:kitchen-table','shop:joe-fresh','shop:harvey-s','shop:wychwood-pub','shop:club-pilates','shop:dutch-dreams','shop:vaughan-road-dental','shop:booyah','shop:blue-paisley-fine-rugs','wychwood-library:entrance','tower-hill-plaza:entrance'])assert.ok(ids.has(id),id);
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

// Spec 0098: no shop building on Eglinton Ave keeps the old flat shopfront (only the Mount Pleasant station building and Canada
// Square, which have their own fronts, draw one).
test('every shop on Eglinton Ave has the Forest Hill Village shopfront, on the avenue', () => {
  const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
  const city={...read('public/data/toronto-city.osm.json'),landmarks:{landmarks:list}},world={city,bbox:city.bbox,features:[]};
  const old=new Set();
  for(const s of city.sectors){
    if(!s.context||s.status!=='playable'||s.bounds[3]<-6900||s.bounds[1]>-4900||s.bounds[2]<1990||s.bounds[0]>7330)continue;
    const data=read('public/'+s.context);if(!data.roads.some(r=>/^Eglinton Avenue/.test(r.name??'')))continue;
    const sector=corridorWorld(world,data);
    for(const f of sector.features.filter(f=>f.kind==='building')){
      const plan=planBuilding(f,sector);
      if(plan&&[...plan.shopEdges.keys()].some(i=>/^Eglinton Avenue/.test(plan.edges[i].road?.tags?.name??'')))old.add(f.osmId);
    }
  }
  // 89636166: the building of a Tim Hortons on Eglinton Ave (spec 0198) now has its shop edge there.
  assert.deepEqual([...old].sort((a,b)=>a-b),[836633805,89636166,1395034222].sort((a,b)=>a-b));
  // Hi Class Cannabis, House of Chan and 7 Numbers, at Heddington Ave: on the avenue, not on the cross street.
  for(const [osmId,names] of [[104944060,['Hi Class Cannabis','7 Numbers']],[662379830,['House of Chan']]]){
    const {fronts}=villageShopLayout(list.find(l=>l.osmId===osmId));
    assert.equal(fronts.length,1);assert.ok(fronts[0].normal[1]>.9,'faces the avenue');
    assert.deepEqual(fronts[0].units.map(u=>u.name).sort(),names.sort());
  }
  // Shops OSM does not name get plain units with a blank fascia, never an invented name.
  const blank=villageShopLayout(list.find(l=>l.osmId===661895833));
  assert.ok(blank.fronts[0].units.length>=4&&blank.fronts[0].units.every(u=>u.name===''&&u.sign===''));
});
