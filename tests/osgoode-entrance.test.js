import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {doorWalk} from '../src/ttc-entrances.js';
import {nearSegment} from '../src/geo.js';

// Spec 0222: Osgoode's Four Seasons door sits in a notch of the theatre wall. Its portal used to open toward Queen St
// (along the wall), so the doorway ran into the brick and its signs were cut.
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const inside=(p,r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>p[1])!==(bz>p[1])&&p[0]<(bx-ax)*(p[1]-az)/(bz-az)+ax)hit=!hit;}return hit;};

for(const [id,sectorId] of [['osgoode-station','31_0'],['queens-park-station','30_-5'],['sheppard-yonge-station','21_-62']])test(id+': the portal opens along the wall normal and stands clear of every wall',async()=>{
  const city=await read('public/data/toronto-city.osm.json');
  const sector=await read(`public/data/toronto-context/toronto_${sectorId}.json`);
  const station=city.corridorStations.find(s=>s.id===id);
  const main=station.entrances.find(e=>e.main),door=main.door;
  assert.ok(door,'the door is on the wall');
  const shops=id==='sheppard-yonge-station'?(await read('public/data/toronto-landmarks.json')).landmarks.filter(l=>l.id==='shop-111776347'):[];
  const out=main.toRoad,rings=[...sector.buildings,...shops].map(b=>b.points);
  const host=rings.find(r=>r.some((a,i)=>nearSegment(door,a,r[(i+1)%r.length])<.05));
  assert.ok(host,'the door is on a building outline');
  // Outward from the wall: a point a metre out is not inside the host; the wall's edge is perpendicular to `out`.
  assert.equal(inside([door[0]+out[0],door[1]+out[1]],host),false);
  assert.equal(inside([door[0]-out[0],door[1]-out[1]],host),true);
  const probes=[[1.1,'aura'],[2.4,'arrival']].map(([t,name])=>[[main.position[0]+out[0]*t,main.position[1]+out[1]*t],name]);
  for(const [p,name] of probes){
    for(const r of rings){
      assert.equal(inside(p,r),false,name+' is not inside a building');
      for(let i=0;i<r.length-1;i++)assert.ok(nearSegment(p,r[i],r[i+1])>=2.15,name+' is clear of the walls');
    }
  }
  const d=Math.hypot(station.destination[0]-main.position[0],station.destination[1]-main.position[1]);
  assert.ok(Math.abs(d-2.4)<.05);
  assert.ok(Math.abs(station.heading-Math.atan2(out[0],out[1]))<1e-3,'she faces the door on arrival');
});

test('doorWalk: a strip to the nearest drawn walk, none when a walk is already close, none through a wall',()=>{
  const walk=(points)=>({points});
  const far=[walk([[-20,10],[20,10]])];
  const strip=doorWalk([0,0],[0,1],far,[]);
  assert.deepEqual(strip[0],[0,0]);assert.deepEqual(strip.at(-1),[0,10]);
  assert.equal(doorWalk([0,0],[0,1],[walk([[-20,4],[20,4]])],[]),null,'a walk within 6 m already reaches the door');
  assert.equal(doorWalk([0,0],[0,1],[walk([[-20,50],[20,50]])],[]),null,'nothing within 30 m');
  const wall=[[-5,5],[5,5],[5,7],[-5,7]];
  assert.equal(doorWalk([0,0],[0,1],far,[wall]),null,'a building in the way');
});
