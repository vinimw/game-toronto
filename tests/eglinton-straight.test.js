import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roadSection} from '../src/toronto-street-art.js';

// Spec 0095 (revisão 1): Eglinton Ave W is straight between Bathurst St and Yonge St, with the same lanes on every block.
const city=JSON.parse(readFileSync(new URL('../public/data/toronto-city.osm.json',import.meta.url)));
const eglinton=()=>{
  const points=new Map();
  for(const s of city.sectors){
    if(!s.context||s.bounds[2]<3000||s.bounds[0]>5371)continue;
    const c=JSON.parse(readFileSync(new URL('../public/'+s.context,import.meta.url)));
    for(const r of c.roads)if(r.name==='Eglinton Avenue West'&&r.oneway!=='yes')
      for(const p of r.points)if(p[0]>=3000&&p[0]<=5371)points.set(p.join(),p);
  }
  return [...points.values()];
};

test('spec 0095 rev. 1: Eglinton Ave W lies on one straight line from Bathurst St to Yonge St', () => {
  const pts=eglinton();assert.ok(pts.length>60,`${pts.length} points`);
  const mx=pts.reduce((a,p)=>a+p[0],0)/pts.length,mz=pts.reduce((a,p)=>a+p[1],0)/pts.length;
  const slope=pts.reduce((a,p)=>a+(p[0]-mx)*(p[1]-mz),0)/pts.reduce((a,p)=>a+(p[0]-mx)**2,0);
  const worst=Math.max(...pts.map(p=>Math.abs(p[1]-mz-slope*(p[0]-mx))/Math.hypot(1,slope)));
  assert.ok(worst<.15,`a node lies ${worst.toFixed(2)} m off the line`); // sector clipping rounds to 1 cm
});

test('spec 0095 rev. 1: Eglinton Ave W keeps 2 + 2 lanes, so its centre line does not jog', () => {
  const block=tags=>roadSection({kind:'path',tags:{highway:'primary',name:'Eglinton Avenue West',...tags},points:[[0,0],[10,0]]});
  const a=block({lanes:'3','lanes:forward':'1','lanes:backward':'2'}),b=block({lanes:'5','lanes:forward':'2','lanes:backward':'3'});
  assert.equal(a.forward,2);assert.equal(a.backward,2);assert.equal(a.centre,b.centre);assert.equal(a.centre,0);
  // Other streets keep their mapped layout.
  assert.equal(roadSection({kind:'path',tags:{highway:'primary',name:'Bloor Street West',lanes:'3','lanes:forward':'2','lanes:backward':'1'},points:[[0,0],[10,0]]}).forward,2);
});
