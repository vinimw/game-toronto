// Spec 0193 (revisão 4): the Gate 14 forecourt must stay between Blue Jays Way and the tower. Its first versions covered the bike lane and the roadway.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {landmarkOrigin} from '../src/landmark-frame.js';

const segmentDistance=([x,z],[ax,az],[bx,bz])=>{const vx=bx-ax,vz=bz-az,L2=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/L2));return Math.hypot(ax+vx*t-x,az+vz*t-z);};

test('the Gate 14 pieces on the ground keep clear of Blue Jays Way (roadway and bike lane)',async()=>{
  const landmarks=JSON.parse(await readFile('public/data/toronto-landmarks.json','utf8')).landmarks;
  const rc=landmarks.find(l=>l.id==='rogers-centre'),[ox,oz]=landmarkOrigin(rc);
  const roads=JSON.parse(await readFile('public/data/toronto-overview.json','utf8')).roads.filter(r=>r.name==='Blue Jays Way'&&!r.elevated&&!r.walk);
  const glb=await readFile('public/assets/landmarks/rogers-centre-near.glb');
  const gltf=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'');
  let checked=0,nearest=Infinity;
  gltf.scene.traverse(o=>{
    if(!o.isMesh||!/gate-(paving|planter|grass|flowers|barrier)/.test(o.name))return;
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      const p=[a.getX(i)+ox,a.getZ(i)+oz];checked++;
      for(const r of roads)for(let k=1;k<r.points.length;k++)nearest=Math.min(nearest,segmentDistance(p,r.points[k-1],r.points[k]));
    }
  });
  assert.ok(checked>100,'the forecourt exists');
  // Half the roadway (3.5) plus the bike lane (2) plus a small margin.
  assert.ok(nearest>=7,`the forecourt reaches ${nearest.toFixed(1)} m from the street's centreline`);
});
