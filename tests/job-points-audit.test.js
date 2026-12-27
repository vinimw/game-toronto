// Spec 0183: every delivery point stands on walkable pavement (tools/audit-job-points.mjs): not in a building or against one, not on a subway
// entrance or a bus stop, not on the streetcar's right of way, not in the roadway. A new point in a bad place fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {auditJobPoints,problems,loadWorld,nearestValid} from '../tools/audit-job-points.mjs';
import {JOB_POINTS} from '../src/job-points.js';

test('no delivery point is inside a building, at a stop or entrance, or in the roadway',()=>{
  const bad=auditJobPoints().filter(r=>r.why.length).map(r=>`${r.point.id} ${JSON.stringify(r.at)}: ${r.why.join(', ')}`);
  assert.deepEqual(bad,[],'run node tools/audit-job-points.mjs --suggest for a nearby valid spot');
});

test('the audit does catch the bad spots it was written for',()=>{
  const world=loadWorld();
  assert.ok(problems(world,[6549.55,-1427.14]).includes('on a station entrance'),'Wellesley Station\'s door');
  assert.ok(problems(world,[6524,-1385]).includes('inside a building'),'a point in a Yonge Street building');
  const fix=nearestValid(world,[6524,-1385]);assert.ok(fix&&problems(world,fix.at).length===0,'and it finds a valid spot nearby');
  assert.ok(JOB_POINTS.length>=40);
});
