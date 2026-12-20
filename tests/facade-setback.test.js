import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FACADE_GAP,AWNING_DEPTH,insetFacades,setbackLawns,facingEdges} from '../src/facade-setback.js';
import {corridorWorld} from '../src/toronto-corridor.js';
import {isCarRoad,roadHalf,walkHalf} from '../src/toronto-street-art.js';

// Spec 0082 (revisão 4): a visible setback between every sidewalk and the street-facing facade behind it.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const seg=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return [Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t),[a[0]+dx*t,a[1]+dz*t]];};
// The gap from each street-facing wall (at its middle) to the outer edge of the sidewalk drawn in front of it.
const wallGaps=(ring,walks,streets)=>facingEdges([ring],streets).map(e=>{
  const m=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2];let best=Infinity;
  for(const w of walks)for(let k=1;k<w.points.length;k++){const [d,q]=seg(m,w.points[k-1],w.points[k]),ahead=(q[0]-m[0])*e.n[0]+(q[1]-m[1])*e.n[1];if(d<12&&ahead>.05&&ahead>=d*.7)best=Math.min(best,ahead-walkHalf(w));}
  return best;}).filter(Number.isFinite);

test('a facade OSM puts against its sidewalk moves back FACADE_GAP, on a lawn; a station door keeps its wall',()=>{
  // A 20 × 16 m shop on z ∈ [-16, 0]; its sidewalk at z = 0.9 (0.9 m half width: it covers the wall); the street at z = 8.
  const shop=()=>({points:[[0,0],[20,0],[20,-16],[0,-16],[0,0]]});
  const walk={points:[[-30,.9],[50,.9]],tags:{footway:'sidewalk'}},street={points:[[-50,8],[70,8]],half:4};
  const half=walkHalf(walk),front=.9-half-FACADE_GAP,f=shop(),walls=insetFacades([f],[walk],[street],walkHalf);
  assert.equal(walls.length,1);assert.deepEqual(f.sourcePoints,shop().points,'the OSM outline is kept for the shops');
  assert.ok(Math.abs(f.points[0][1]-front)<.01&&Math.abs(f.points[1][1]-front)<.01,`front at z = ${f.points[0][1]}`);
  assert.deepEqual(f.points[2],[20,-16],'the back wall stays');
  assert.equal(wallGaps(f.points,[walk],[street])[0].toFixed(2),FACADE_GAP.toFixed(2));
  const [lawn]=setbackLawns(walls);assert.ok(lawn.every(p=>p[1]>=front-.01&&p[1]<=front+FACADE_GAP+.01),'the lawn fills the setback');
  const door=shop();assert.equal(insetFacades([door],[walk],[street],walkHalf,{exempt:[[10,0]]}).length,0);assert.equal(door.sourcePoints,undefined);
  // A shallow building gives at most 45 % of its depth.
  const kiosk={points:[[0,0],[6,0],[6,-4],[0,-4],[0,0]]};insetFacades([kiosk],[walk],[street],walkHalf);assert.ok(Math.abs(kiosk.points[0][1]+1.8)<.01);
  // An alley drawn over a side wall gets a metre of room.
  const corner={points:[[0,0],[20,0],[20,-16],[0,-16],[0,0]]},alley={points:[[-40,-16.5],[60,-16.5]],half:2};
  insetFacades([corner],[],[street],()=>.9,{alleys:[alley]});assert.ok(Math.abs(corner.points[2][1]-(-16+(1-(.5-2))))<.01,`back at ${corner.points[2][1]}`);
});

test('across the whole corridor the walls stand behind their sidewalks, 2 m clear of the awnings (owner\'s screenshots included)',async()=>{
  const city=await read('public/data/toronto-city.osm.json');
  const before=[],after=[];
  for(const s of city.sectors){if(s.status!=='playable'||!s.corridor||!s.context)continue;
    const w=corridorWorld({city},await read('public/'+s.context));
    const walks=w.features.filter(f=>f.kind==='path'&&f.tags?.footway==='sidewalk');
    const streets=w.features.filter(f=>isCarRoad(f)&&f.tags?.highway!=='service').map(r=>({points:r.points,half:roadHalf(r)}));
    for(const f of w.features.filter(f=>f.kind==='building')){before.push(...wallGaps(f.sourcePoints??f.points,walks,streets));after.push(...wallGaps(f.points,walks,streets));}
    // The owner's screenshots on McCaul St (5869 E · 388 N and 5871 E · 383 N): the three shopfronts there.
    if(s.id==='toronto:29:-2')for(const id of [109200476,109200430,109200438]){
      const f=w.features.find(x=>x.osmId===id);assert.ok(f.sourcePoints,`${id} moved back`);
      for(const gap of wallGaps(f.points,walks,streets))assert.ok(gap>=FACADE_GAP-.1,`${id}: ${gap.toFixed(2)} m from the sidewalk`);
    }
  }
  const share=(list,v)=>list.filter(x=>x>=v).length/list.length;
  assert.ok(after.length>10000);
  assert.ok(share(after,FACADE_GAP-.1)>=.95,`${(share(after,FACADE_GAP-.1)*100).toFixed(1)} % of the walls ${FACADE_GAP} m back (was ${(share(before,FACADE_GAP-.1)*100).toFixed(1)} %)`);
  assert.ok(share(after,AWNING_DEPTH+2-.1)>=.95,'the awning edges stand 2 m from the sidewalk');
  assert.ok(share(after,.5)>=.99,'no facade stays on its sidewalk');
});
