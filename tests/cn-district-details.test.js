import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCnDistrictDetails} from '../src/cn-district-details.js';
import {landmarkBaseY} from '../src/landmark-frame.js';

// docs/specs/0043 (revisão de fidelidade): ground detail of the CN Tower district from OSM.
const sector={district:'cn-tower',walks:[
  {osmId:1,highway:'steps',points:[[0,0],[12,0]]},
  {osmId:2,highway:'footway',points:[[20,-5],[20,5]]},
  {osmId:3,highway:'steps',conveying:'yes',points:[[0,10],[10,10]]}],
  barriers:[{osmId:4,barrier:'retaining_wall',points:[[14,0],[26,0]]}],
  greens:[{osmId:5,tags:{leisure:'garden'},points:[[30,0],[34,0],[34,4],[30,4],[30,0]]},
    {osmId:6,tags:{leisure:'park'},points:[[40,0],[90,0],[90,50],[40,50],[40,0]]}],
  points:[{osmId:7,type:'storefront',x:50,z:60,tags:{amenity:'fast_food'}},
    {osmId:8,type:'storefront',x:5,z:30,tags:{amenity:'cafe',level:'-1'}},
    {osmId:9,type:'storefront',x:70,z:70,tags:{amenity:'restaurant'}}]};

test('only sectors marked as the CN Tower district get the detail',()=>{
  const none=buildCnDistrictDetails({...sector,district:undefined},{sectorId:'s'});
  assert.equal(none.obstacles.length,0);assert.equal(none.root.children.length,0);
});

test('steps get cheek walls, escalators do not; walls open where a walk crosses',()=>{
  const {obstacles}=buildCnDistrictDetails(sector,{sectorId:'s'});
  const ids=obstacles.map(o=>o.id);
  assert.ok(ids.some(id=>id.includes(':steps:1:')));
  assert.ok(!ids.some(id=>id.includes(':steps:3:')));
  const wall=obstacles.filter(o=>o.id.includes(':wall:4:'));
  assert.ok(wall.length>0);
  assert.ok(wall.every(o=>Math.abs(o.x-20)>1.5),'no wall piece across the footway at x = 20');
});

test('small gardens are raised beds; parks are not; stands only for ground-level food amenities',()=>{
  const {obstacles}=buildCnDistrictDetails(sector,{sectorId:'s'});
  const ids=obstacles.map(o=>o.id);
  assert.ok(ids.includes('cn:s:bed:5'));assert.ok(!ids.includes('cn:s:bed:6'));
  assert.ok(ids.includes('cn:s:stand:7'));assert.ok(!ids.includes('cn:s:stand:8'));assert.ok(!ids.includes('cn:s:stand:9'));
  const inside=buildCnDistrictDetails(sector,{sectorId:'s',buildings:[{points:[[45,55],[55,55],[55,65],[45,65]]}]});
  assert.ok(!inside.obstacles.some(o=>o.id==='cn:s:stand:7'),'a stand inside a building is that building\'s');
});

test('landmarks stand on the lowest ground under their outline',()=>{
  const l={points:[[0,0],[10,0],[10,10],[0,10],[0,0]]};
  assert.equal(landmarkBaseY(l,(x,z)=>-(x+z)),-20);
});

test('the exact drape follows the ground triangles, creases included',async()=>{
  const THREE=await import('three');
  const {drapeExact}=await import('../src/toronto-ground.js');
  // A 3 × 3 grid of 8 m cells with a steep crease, interpolated like createTerrain().at.
  const h=[[0,0,0,0],[0,-8,-8,0],[0,-8,0,0],[0,0,0,0]],dx=8;
  const get=(c,r)=>h[r][c];
  const ground={xAt:c=>c*dx,zAt:r=>r*dx,at(x,z){const col=x/dx,row=z/dx,i=Math.min(2,Math.floor(col)),j=Math.min(2,Math.floor(row)),u=col-i,v=row-j;
    const a=get(i,j),b=get(i+1,j),c=get(i,j+1),d=get(i+1,j+1);return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}};
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([1,0,1,23,0,2,4,0,22],3));
  const out=drapeExact(g,ground),p=out.attributes.position.array;
  assert.ok(p.length/9>8,'split along the grid');
  for(let t=0;t<p.length;t+=9){
    const cx=(p[t]+p[t+3]+p[t+6])/3,cz=(p[t+2]+p[t+5]+p[t+8])/3,cy=(p[t+1]+p[t+4]+p[t+7])/3;
    assert.ok(Math.abs(cy-ground.at(cx,cz))<1e-4,'each piece lies on its ground triangle');
  }
});

test('the CN Tower skyline copy keeps its angle on screen past the far plane',async()=>{
  const {skylinePlacement,skylineHaze,SKYLINE_RADIUS}=await import('../src/toronto-landmarks.js');
  const near=skylinePlacement([1000,0,0],[0,0,0]);
  assert.deepEqual(near,{position:[1000,0,0],scale:1,distance:1000});
  const far=skylinePlacement([6000,-30,800],[0,2,0]);
  const moved=Math.hypot(far.position[0],far.position[1]-2,far.position[2]);
  assert.ok(Math.abs(moved-SKYLINE_RADIUS)<1e-6,'drawn at the skyline radius');
  assert.ok(Math.abs(far.scale-SKYLINE_RADIUS/far.distance)<1e-9,'scaled by the same ratio: same angle');
  assert.equal(skylineHaze(100),0);assert.ok(skylineHaze(6000)>0&&skylineHaze(60000)<=.5);
});

test('nested OSM volumes are not drawn twice (no coplanar walls)',async()=>{
  const {trimNested,insideShare}=await import('../src/toronto-buildings.js');
  const sq=(x,z,s)=>[[x,z],[x+s,z],[x+s,z+s],[x,z+s]];
  assert.ok(insideShare(sq(1,1,2),sq(0,0,10))>.99);assert.ok(insideShare(sq(-5,0,10),sq(0,0,10))<.6);
  const out=trimNested([{ring:sq(0,0,20),y0:0,y1:30,id:'outline'},{ring:sq(2,2,5),y0:0,y1:12,id:'low'},{ring:sq(10,10,5),y0:0,y1:80,id:'tower'},{ring:sq(0,0,20),y0:0,y1:30,id:'dup'}]);
  assert.deepEqual(out.map(v=>[v.id,v.y0,v.y1]),[['outline',0,30],['tower',30,80]]);
});

test('sign block letters cover every glyph of the Rogers Centre sign',async()=>{
  const {GLYPHS,textBoxes}=await import('../tools/landmarks/letters.mjs');
  for(const ch of 'ROGERS CENTRE')assert.ok(ch in GLYPHS,ch);
  const boxes=textBoxes('ROGERS CENTRE',{height:3});
  assert.ok(boxes.length>40);
  const xs=boxes.map(b=>b.matrix.elements[12]);
  assert.ok(Math.abs(Math.min(...xs)+Math.max(...xs))<3,'centred on the line');
});

test('a retaining wall squares its slope into a vertical cut, with a cap she stands on (revisão 10)', async () => {
  const {cutRuns,cutHeight,trenchCapAt}=await import('../src/trenches.js');
  // A slope from 0 (z ≤ -8) down to -6 (z ≥ 8) along the wall z = 0.
  const at=(x,z)=>-6*Math.min(1,Math.max(0,(z+8)/16));
  const [run]=cutRuns([[0,0],[40,0]],at);
  assert.ok(run&&run.stations.length>10);
  assert.ok(Math.abs(run.stations[5].high-0)<.01&&Math.abs(run.stations[5].low+6)<.01,'levels past the slope');
  assert.ok(Math.abs(cutHeight(run,20,-4,at(20,-4)))<.01,'high side rises to the top');
  assert.ok(Math.abs(cutHeight(run,20,4,at(20,4))+6)<.01,'low side drops to the bottom');
  assert.ok(Math.abs(cutHeight(run,20,-30,at(20,-30)))<.01,'far away: unchanged');
  assert.ok(Math.abs(trenchCapAt([run],20,-3)-0)<.01,'the cap behind the wall');
  assert.equal(trenchCapAt([run],20,3),-Infinity,'no cap on the low side');
});

test('a wall mapped across a street on a bridge leaves the carriageway open (spec 0193)', () => {
  const road={osmId:10,highway:'tertiary',bridge:'yes',layer:'1',name:'Blue Jays Way',points:[[0,-30],[0,0],[0,30]]};
  const deck={district:'cn-tower',roads:[road],barriers:[{osmId:11,barrier:'retaining_wall',points:[[-30,-3],[30,3]]}]};
  const {obstacles}=buildCnDistrictDetails(deck,{sectorId:'s'});
  const wall=obstacles.filter(o=>o.id.includes(':wall:11:'));
  assert.ok(wall.length>0,'the wall still stands away from the street');
  assert.ok(wall.every(o=>Math.abs(o.x)>=9),'no wall piece within 9 m of the bridge street');
});

test('walls of a low volume inside a taller one are cut away (spec 0220)',async()=>{
  const {visibleSpans}=await import('../src/toronto-buildings.js');
  const sq=(x,z,s)=>[[x,z],[x+s,z],[x+s,z+s],[x,z+s]];
  const tower=sq(0,0,10);
  // Edges run with the ring's winding (positive area: outward normal is (dz,-dx)).
  assert.deepEqual(visibleSpans([20,0],[20,10],[tower]),[[[20,0],[20,10]]],'a wall clear of the tower stays');
  assert.deepEqual(visibleSpans([2,2],[8,2],[tower]),[],'a wall inside the tower goes');
  assert.deepEqual(visibleSpans([5,5],[12,5],[tower]).map(([a,b])=>[a[0],b[0]]),[[10,12]],'a wall crossing the tower keeps its outer part');
  // A neighbour sharing the tower's east wall from outside keeps its wall (its inward side is not in the tower).
  assert.equal(visibleSpans([10,10],[10,0],[tower]).length,1);
  // A part inside the tower with its wall on the tower's outer plane: the coplanar wall goes.
  assert.deepEqual(visibleSpans([0,0],[10,0],[tower]),[]);
});
