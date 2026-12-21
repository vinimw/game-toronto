// Spec 0087: the streetcar line between St Clair West Station and St Clair Station (Yonge St) is one continuous surface
// track (a streetcar will run on it), broken only by the underground stretch at St Clair West, which ends in two portals.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tramWays,portals} from '../src/streetcar.js';

const DIR=path.resolve('public/data/toronto-context');
const WEST=3609,EAST=5780;                    // St Clair West terminal loop → the St Clair Station end of the right of way
const TUNNEL=[3932,4044];                      // OSM `tunnel=yes`: the streetcar station under St Clair West, not drawn
const files=fs.readdirSync(DIR).filter(f=>/^toronto_-?\d+_-?\d+\.json$/.test(f));
const sectors=files.map(f=>JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8')));
const line=sectors.flatMap(s=>tramWays(s.rails??[]).map(t=>({...t,sector:s.sector})))
  .filter(t=>t.points.every(p=>p[0]>WEST-1&&p[0]<EAST+1&&p[1]<-3300&&p[1]>-4100));

function gaps(from,to,step=1){
  const out=[];let open=null;
  for(let x=from;x<=to;x+=step){
    const covered=line.some(t=>t.points.some((p,i)=>{
      if(!i)return false;const q=t.points[i-1];
      return (Math.min(p[0],q[0])<=x&&x<=Math.max(p[0],q[0]));
    }));
    if(!covered&&open===null)open=x;
    if(covered&&open!==null){out.push([open,x]);open=null;}
  }
  if(open!==null)out.push([open,to]);
  return out;
}

test('the surface line runs without a gap from St Clair West to the St Clair Station end', () => {
  assert.ok(line.length>10,'the St Clair tram ways are in the sector files');
  const holes=gaps(WEST+1,EAST-1).filter(([a,b])=>!(a>=TUNNEL[0]-2&&b<=TUNNEL[1]+2));
  assert.deepEqual(holes,[],'only the underground stretch may be missing');
});

test('every surface track end that leaves the data is the portal of the underground stretch', () => {
  const ends=gaps(WEST+1,EAST-1).map(([a,b])=>[a,b]);
  assert.equal(ends.length,1,'one underground stretch');
  assert.ok(Math.abs(ends[0][0]-TUNNEL[0])<3&&Math.abs(ends[0][1]-TUNNEL[1])<3);
});

test('the line is playable all the way east: every sector it crosses is a playable corridor sector', () => {
  const playable=new Set(sectors.filter(s=>s.playable===true).map(s=>s.sector));
  const crossed=new Set(line.map(t=>t.sector));
  const missing=[...crossed].filter(id=>!playable.has(id));
  assert.deepEqual(missing,[]);
});

test('both ends of the underground stretch get a portal', () => {
  let found=[];
  for(const s of sectors){
    const trams=tramWays(s.rails??[]);if(!trams.length||!s.bounds)continue;
    found.push(...portals(trams,s.bounds));
  }
  const near=x=>found.filter(p=>Math.abs(p.x-x)<4&&p.z<-3400&&p.z>-3600);
  assert.ok(near(TUNNEL[0]).length>=1,'portal at the west mouth');
  assert.ok(near(TUNNEL[1]).length>=1,'portal at the east mouth');
});
