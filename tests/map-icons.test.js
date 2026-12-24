import test from 'node:test';
import assert from 'node:assert/strict';
import {placeKind,PLACE_KINDS} from '../src/map-icons.js';

test('places get an icon kind from their id or name',()=>{
  const cases={'high-park-station':'subway','union-station':'subway','sankofa-square':'subway','jack-layton-ferry-terminal':'ferry','centre-island-dock':'ferry',
    'hanlans-point-beach':'beach','centreville-ferris-wheel':'ride','st-monicas-church':'church','bishop-strachan':'school','north-toronto-collegiate':'school',
    'street-grill-bar':'food','parkwood-6':'home','northern-district-library':'civic','the-parker':'building','riverdale-park':'park','franklin-garden':'park',
    'cn-tower':'landmark','casa-loma':'landmark','woodbine-beach':'beach'};
  for(const [id,kind] of Object.entries(cases))assert.equal(placeKind({id}),kind,id);
  assert.equal(placeKind({id:'something-new'}),'place');
  for(const kind of new Set(Object.values(cases)))assert.ok(PLACE_KINDS[kind]);
});
