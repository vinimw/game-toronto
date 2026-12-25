// Spec 0147: a building with a collider always has walls: parts with a height but no storeys, and parts that cover little of the outline, are drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const image=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
const context=canvas=>new Proxy({canvas},{get:(t,k)=>k in t?t[k]:k==='createImageData'||k==='getImageData'?(...a)=>image(a[2]??a[0],a[3]??a[1]):k==='measureText'?()=>({width:1}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}});
globalThis.document={createElement:()=>{const c={width:1,height:1,style:{},toDataURL:()=>''};c.getContext=()=>context(c);return c;}};
const THREE=await import('three');
const {buildTorontoBuildings}=await import('../src/toronto-buildings.js');

const sector=name=>JSON.parse(readFileSync(new URL(`../public/data/toronto-context/${name}.json`,import.meta.url),'utf8'));
const footprint=(root)=>new THREE.Box3().setFromObject(root);
function drawn(name,osmId){
  const d=sector(name),b=d.buildings.find(b=>b.osmId===osmId);
  const built=buildTorontoBuildings({features:[],city:{points:[],buildingParts:d.parts}},[{kind:'building',osmId,tags:b.tags,points:b.points}],'balanced');
  const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]),box=footprint(built.root);
  const overlap=Math.max(0,Math.min(box.max.x,Math.max(...xs))-Math.max(box.min.x,Math.min(...xs)))*Math.max(0,Math.min(box.max.z,Math.max(...zs))-Math.max(box.min.z,Math.min(...zs)));
  return {tris:built.stats.triangles,coverage:overlap/((Math.max(...xs)-Math.min(...xs))*(Math.max(...zs)-Math.min(...zs))),top:box.max.y};
}

test('Medical Sciences Building (parts with a height only) is drawn across its whole outline',()=>{
  const r=drawn('toronto_28_-5',23433615);
  assert.ok(r.tris>5000,'the walls exist');assert.ok(r.coverage>.8,`coverage ${r.coverage}`);assert.ok(r.top>10,'the tall parts rise');
});
test('Woodsworth College Residence (parts cover a quarter of the outline) is drawn across its footprint',()=>{
  const r=drawn('toronto_26_-9',10336057);
  assert.ok(r.coverage>.6,`coverage ${r.coverage}`);
});
