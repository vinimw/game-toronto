import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PORTAL_VARIANTS,LABEL_FADE,labelOpacity,buildPortal} from '../src/portal-arch.js';
import {insideAura} from '../src/regions.js';

// Spec 0114 (V19.1): the shared travel portal.
test('the label fades in between 24 m and 10 m and never flickers outside', () => {
  assert.equal(labelOpacity(40), 0);
  assert.equal(labelOpacity(LABEL_FADE.show), 0);
  assert.equal(labelOpacity(LABEL_FADE.full), 1);
  assert.equal(labelOpacity(2), 1);
  const mid = labelOpacity(17);
  assert.ok(mid > 0 && mid < 1);
  assert.ok(labelOpacity(14) > labelOpacity(20), 'closer is brighter');
});

test('every kind of entrance has a variant; only subway and ferry draw a frame', () => {
  assert.deepEqual(Object.keys(PORTAL_VARIANTS).sort(), ['ferry', 'metro', 'park', 'ring']);
  assert.equal(PORTAL_VARIANTS.park.frame, null, 'the park gate has its own stone pillars');
  assert.ok(PORTAL_VARIANTS.metro.frame && PORTAL_VARIANTS.ferry.frame);
});

test('the portal tracks touching with the same box the game uses for travel, and hides far away', () => {
  const box = {center: [10, 20], yaw: 0.4, halfAlong: 1.3, halfAcross: .7, height: 2.6};
  const portal = buildPortal({box, variant: 'metro', label: 'Subway · Test'});
  portal.update(.016, box.center);
  assert.equal(portal.touching, insideAura(box.center, box));
  assert.equal(portal.touching, true);
  portal.update(.016, [box.center[0] + 30, box.center[1]]);
  assert.equal(portal.touching, false);
  assert.equal(portal.root.visible, true);
  portal.update(.016, [box.center[0] + 400, box.center[1]]);
  assert.equal(portal.root.visible, false, 'far portals are not drawn');
  portal.update(.016, null);
  assert.equal(portal.touching, false);
  portal.dispose();
});

test('the ring variant follows the interaction circle', () => {
  const box = {center: [0, 0], yaw: 0, halfAlong: 5.3, halfAcross: 5.3, height: .1};
  const portal = buildPortal({box, variant: 'ring', radius: 5.3});
  portal.update(.016, [4, 0]);
  assert.equal(portal.touching, true);
  portal.update(.016, [6, 0]);
  assert.equal(portal.touching, false);
  portal.dispose();
});

test('the portal draws and never travels: no scene-manager or ticket code in it', () => {
  const source = readFileSync(new URL('../src/portal-arch.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /manager|ticket|travel\(|gameState/);
});

test('the ticket counter keeps the gold marker only', () => {
  const source = readFileSync(new URL('../src/ferry-service.js', import.meta.url), 'utf8');
  assert.match(source, /t\.kind!=='counter'/);
});
