// Spec 0127, review round: Yonge St downtown as the player walks it. Cars, ground, storefronts at the sidewalk and Sankofa Square.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {yongeTrafficPlan,YONGE_SPACING,SOUTHBOUND_END} from '../src/toronto-traffic.js';
import {corridorWorld} from '../src/toronto-corridor.js';
import {fillPits} from '../src/toronto-ground.js';

const json=name=>JSON.parse(readFileSync(new URL(`../public/data/${name}`,import.meta.url),'utf8'));
const drives=json('toronto-overview.json').yongeDrives;

test('cars drive Yonge St from Bloor St to Front St, two lanes each way, on the right', () => {
  const plan=yongeTrafficPlan(drives);
  assert.equal(plan.routes.length,4);
  for(const s of plan.sources)assert.equal(s.spacing,YONGE_SPACING);
  for(const r of plan.routes){
    const zs=r.points.map(p=>p[1]),south=zs.at(-1)>zs[0];
    assert.ok(Math.min(...zs)<-1700&&Math.max(...zs)>-80,`${r.id} covers the street (${Math.min(...zs)}..${Math.max(...zs)})`);
    if(south)assert.ok(Math.max(...zs)<=SOUTHBOUND_END,'Front St cars take over from there');
    for(let i=1;i<r.points.length;i++)assert.ok(Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1])<30,`${r.id} has no jump`);
  }
  // Keep right: at the same z, southbound cars are west of northbound ones.
  const at=(r,z)=>r.points.reduce((b,p)=>Math.abs(p[1]-z)<Math.abs(b[1]-z)?p:b)[0];
  const south=plan.routes.filter(r=>r.points.at(-1)[1]>r.points[0][1]),north=plan.routes.filter(r=>!south.includes(r));
  assert.equal(south.length,2);assert.equal(north.length,2);
  for(const s of south)for(const n of north)assert.ok(at(s,-1150)<at(n,-1150));
  assert.equal(yongeTrafficPlan([]).routes.length,0);
});

test('the stage canopy at Sankofa Square puts up no invisible wall', () => {
  const d=json('toronto-context/toronto_34_-3.json'),world=corridorWorld({city:{},bbox:d.bounds},d);
  const canopy=world.features.find(f=>Number(f.osmId)===61014138);
  assert.equal(canopy?.tags?.building,'roof');
  const corners=new Set(canopy.points.map(p=>p.map(v=>v.toFixed(1)).join()));
  assert.ok(world.facing.length>0);
  assert.ok(!world.facing.some(e=>corners.has(e.a.map(v=>v.toFixed(1)).join())&&corners.has(e.b.map(v=>v.toFixed(1)).join())));
});

test('the excavation at Yonge and Gerrard is filled up to the street', () => {
  // A flat street at -17.5 m with a 20 m hole where the lidar saw the building site.
  const width=30,height=40,xAt=c=>6640+c*8,zAt=r=>-840+r*8,inPit=(x,z)=>x>6712&&x<6776&&z>-752&&z<-640;
  const heightsCm=Array.from({length:width*height},(_,k)=>inPit(xAt(k%width),zAt(Math.floor(k/width)))?-3750:-1750),before=[...heightsCm];
  fillPits({width,height,xAt,zAt},{heightsCm,zeroMeters:0});
  let steepest=0;
  heightsCm.forEach((h,k)=>{
    if(!inPit(xAt(k%width),zAt(Math.floor(k/width)))&&Math.abs(h-before[k])>150)assert.fail('the good ground around it stays');
    if(k%width)steepest=Math.max(steepest,Math.abs(h-heightsCm[k-1]));
  });
  assert.ok(Math.min(...heightsCm)>-1950,`${Math.min(...heightsCm)} cm`);
  assert.ok(steepest<80,`no rim left (${steepest} cm in 8 m)`);
});
