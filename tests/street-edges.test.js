import test from 'node:test';
import assert from 'node:assert/strict';
import {conformSidewalk,wallStrips,FLUSH} from '../src/street-edges.js';

// Spec 0196: a street along z = 0 (4.5 m half width) that bends, and a sidewalk of three nodes beside it.
const street=[[0,0],[10,0],[20,1],[30,3],[40,6],[50,10]];
const cars=[{points:street,half:4.5}];
const distance=(p,line)=>Math.min(...line.slice(1).map((b,i)=>{const a=line[i],vx=b[0]-a[0],vz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/(vx*vx+vz*vz)));return Math.hypot(p[0]-a[0]-vx*t,p[1]-a[1]-vz*t);}));

test('spec 0196: a sidewalk drifting from the kerb is brought flush against it', () => {
  // Three nodes 0.2 m beyond the sidewalk's place, on the street's own normals: the chords between them drift from the kerb.
  const node=i=>{const a=street[Math.max(0,i-1)],b=street[Math.min(5,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [street[i][0]-(b[1]-a[1])/l*5.75,street[i][1]+(b[0]-a[0])/l*5.75];};
  const walk=[node(0),node(2),node(4),node(5)];
  const out=conformSidewalk(walk,.9,cars);
  assert.ok(out.length>walk.length,'it gets vertices to follow the curve');
  for(const p of out.slice(2,-2))assert.ok(Math.abs(distance(p,street)-(4.5+FLUSH+.9))<.05,`${p} is ${distance(p,street)} m from the street`);
});

test('spec 0196: a sidewalk under the asphalt is pushed out', () => {
  const out=conformSidewalk([[0,4.3],[10,4.3],[20,5.3],[30,7.3],[40,10.3]],.9,cars);
  for(const p of out.slice(3,-3))assert.ok(distance(p,street)>=4.5+FLUSH+.9-.05);
});

test('spec 0196: a boulevard (a wide strip of grass) and a crossing are left alone', () => {
  const boulevard=[[0,10],[10,10],[20,11]];
  assert.equal(conformSidewalk(boulevard,.9,cars),boulevard);
  const crossing=[[15,-8],[15,8]];
  assert.equal(conformSidewalk(crossing,.9,cars),crossing);
});

test('spec 0196: no street, nothing to move', () => {
  const walk=[[0,0],[10,0]];
  assert.equal(conformSidewalk(walk,.9,[]),walk);
});

test('spec 0196: the strip between a sidewalk and the wall behind it is paved, and a far wall is not', () => {
  const walk=[{points:[[0,6],[50,6]],half:.9}];
  const near=wallStrips([{points:[[0,8.4],[50,8.4]]}],walk);
  assert.ok(near.length>=10);
  for(const quad of near){
    const zs=quad.map(p=>p[1]);
    assert.ok(Math.min(...zs)>=5.8&&Math.max(...zs)<=8.25,'between the walk and the wall face');
  }
  assert.equal(wallStrips([{points:[[0,14],[50,14]]}],walk).length,0);
  assert.equal(wallStrips([{points:[[0,6.5],[50,6.5]]}],walk).length,0,'a wall on the sidewalk leaves no strip');
});
