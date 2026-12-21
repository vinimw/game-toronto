import test from 'node:test';
import assert from 'node:assert/strict';
import {tramWays,trackRoadIds,trackIndex,offsetLine,buildTracks,carriagewayHalf,portals,RAIL_OFFSET,BED_HALF} from '../src/streetcar.js';

const tram=(osmId,points,extra={})=>({osmId,railway:'tram',points,...extra});
const service=(osmId,points,extra={})=>({osmId,highway:'service',access:'private',points,...extra});

test('only surface tram ways are streetcar tracks', () => {
  const rails=[tram(1,[[0,0],[10,0]]),tram(2,[[0,0],[10,0]],{bridge:'yes'}),tram(3,[[0,0],[10,0]],{tunnel:'yes'}),{osmId:4,railway:'rail',points:[[0,0],[10,0]]}];
  assert.deepEqual(tramWays(rails).map(t=>t.osmId),[1]);
});

test('a service way lying on a tram way is a track, not a street', () => {
  const trams=[tram(1,[[0,0],[40,0]])];
  const roads=[service(10,[[0,.6],[20,.5],[40,.4]]),service(11,[[0,6],[40,6]]),service(12,[[0,0],[40,0]],{service:'parking_aisle'}),
    {osmId:13,highway:'secondary',points:[[0,0],[40,0]]}];
  assert.deepEqual([...trackRoadIds(roads,trams)],[10]);
});

test('a service way that only crosses a track stays a street', () => {
  assert.equal(trackRoadIds([service(20,[[20,-10],[20,10]])],[tram(1,[[0,0],[40,0]])]).size,0);
});

test('trackIndex measures the distance to the nearest track centre line', () => {
  const index=trackIndex([tram(1,[[0,0],[40,0]]),tram(2,[[0,4],[40,4]])]);
  assert.ok(Math.abs(index.distance([10,1])-1)<1e-9);
  assert.ok(index.near([10,3],1.5)&&!index.near([10,2],.9));
  assert.ok(index.near({x:10,z:-1},1.2));
});

test('an offset line keeps its distance at a bend (mitre) and stays the same length when straight', () => {
  const bent=offsetLine([[0,0],[10,0],[10,10]],1);
  assert.equal(bent.length,3);
  assert.ok(Math.abs(bent[0][1]-1)<1e-9&&Math.abs(bent[2][0]-9)<1e-9);
  const corner=bent[1];
  assert.ok(Math.abs(corner[0]-9)<1e-9&&Math.abs(corner[1]-1)<1e-9);
  assert.deepEqual(offsetLine([[0,0],[10,0]],-2),[[0,-2],[10,-2]]);
});

test('rails sit at gauge either side of the track; the bed is one ribbon, only off the carriageways', () => {
  const quads=[];
  const batch={quad:(a,b,c,d,color)=>quads.push({a,b,c,d,color})};
  buildTracks(batch,[tram(1,[[0,0],[20,0]])],{freeSpace:()=>0,rail:'rail',bed:'bed'});
  assert.ok(quads.length>0&&quads.every(q=>q.color==='rail'),'on a street: rails only');
  const zs=new Set(quads.flatMap(q=>[q.a[2],q.d[2]]).map(z=>Math.round(Math.abs(z)*100)/100));
  assert.ok([...zs].some(z=>Math.abs(z-RAIL_OFFSET)<.06));
  quads.length=0;
  buildTracks(batch,[tram(1,[[0,0],[20,0]])],{freeSpace:()=>5,rail:'rail',bed:'bed'});
  const bed=quads.filter(q=>q.color==='bed');
  assert.ok(bed.length>0&&bed.every(q=>[q.a,q.b,q.c,q.d].every(v=>Math.abs(Math.abs(v[2])-BED_HALF)<1e-9||Math.abs(v[2])<1e-9&&false)),'constant width, no steps');
  quads.length=0;
  buildTracks(batch,[tram(1,[[0,0],[40,0]])],{freeSpace:([x])=>x>15&&x<25?0:5,rail:'rail',bed:'bed'});
  const xs=quads.filter(q=>q.color==='bed').flatMap(q=>[q.a[0],q.b[0],q.c[0],q.d[0]]);
  assert.ok(xs.some(x=>x<15)&&xs.some(x=>x>25)&&!xs.some(x=>x>16&&x<24),'the bed stops at the cross street');
});

test('a one-way carriageway beside a right of way is narrowed to leave the tracks free; others keep their width', () => {
  const trams=[tram(1,[[0,0],[100,0]]),tram(2,[[0,3.8],[100,3.8]])];
  const north={osmId:1,oneway:'yes',highway:'secondary',points:[[0,-5.3],[100,-5.3]]};
  const next=carriagewayHalf(north,5,trams);
  assert.ok(Math.abs(next-3.9)<1e-9,`half ${next}`);
  assert.equal(carriagewayHalf({...north,oneway:undefined},5,trams),null,'two-way streets keep their width');
  assert.equal(carriagewayHalf({osmId:2,oneway:'yes',highway:'secondary',points:[[50,-30],[50,30]]},5,trams),null,'a street that crosses the tracks is not narrowed');
  assert.equal(carriagewayHalf({osmId:3,oneway:'yes',highway:'secondary',points:[[0,.5],[100,.5]]},5,trams),null,'a track in the lane is not a right of way');
  assert.equal(carriagewayHalf(north,3.5,trams),null,'a road that already fits is untouched');
});

test('a surface track that stops inside a sector gets a portal; edges and junctions do not', () => {
  const box=[0,0,200,200];
  // two tracks 3.8 m apart that end together at x=100 (going east into the ground)
  const trams=[tram(1,[[0,50],[100,50]]),tram(2,[[100,53.8],[0,53.8]])];
  const found=portals(trams,box);
  assert.equal(found.length,1);
  assert.ok(Math.abs(found[0].x-100)<1e-9&&Math.abs(found[0].z-51.9)<1e-9);
  assert.ok(Math.abs(Math.cos(found[0].yaw)-1)<1e-9,'faces east');
  assert.ok(Math.abs(found[0].width-(3.8+3.6))<1e-9);
  assert.equal(portals([tram(3,[[0,50],[200,50]])],box).length,0,'a track that runs to the sector edge goes on in the next file');
  assert.equal(portals([tram(4,[[0,50],[100,50]]),tram(5,[[100,50],[100,150]])],box).filter(p=>Math.abs(p.z-50)<1).length,0,'a junction is not a portal');
});
