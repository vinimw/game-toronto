import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {
  HIPS,MAN_HEIGHT,RUN_CLIP,clipTravelSpeed,closeLoop,dampenSwing,loopGap,manActions,runPlaybackRate,stripRootMotion,symmetrizeGait,
} from '../src/man-character/man-animation.js';
import {bindShirtSeam,boundaryLoops,capGeometry,isArmhole,liningGeometry,loopCentroid} from '../src/man-character/armpit-caps.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const bytes=readFileSync(new URL('../public/assets/characters/man.glb',import.meta.url));
const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));

test('shipped man GLB keeps the Tripo rig and all seven clips',()=>{
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(gltf.skins[0].joints.length,65);
  const names=new Set(gltf.skins[0].joints.map(index=>gltf.nodes[index].name));
  for (const name of ['mixamorig:Hips','mixamorig:Head','mixamorig:LeftHandIndex1','mixamorig:RightToeBase']) assert.ok(names.has(name),name);
  const clips=new Set(gltf.animations.map(clip=>clip.name));
  assert.ok(clips.has(RUN_CLIP));
  for (const {clip} of manActions) assert.ok(clips.has(clip),clip);
  assert.equal(clips.size,manActions.length+1);
  const triangles=gltf.meshes.flatMap(mesh=>mesh.primitives).reduce((count,part)=>count+gltf.accessors[part.indices].count/3,0);
  assert.ok(triangles<45000,String(triangles));
});

test('action ids are unique and every action has a label',()=>{
  assert.equal(new Set(manActions.map(action=>action.id)).size,manActions.length);
  for (const action of manActions) assert.ok(action.label&&action.description);
  assert.ok(MAN_HEIGHT>1.5&&MAN_HEIGHT<2.1);
});

test('root motion is pinned horizontally and the hips height is preserved',()=>{
  const track=new THREE.VectorKeyframeTrack(HIPS+'.position',[0,1],[0,.4,.5, .1,.45,3.3]);
  const clip=new THREE.AnimationClip('run',1,[track]);
  assert.ok(Math.abs(clipTravelSpeed(clip)-Math.hypot(.1,2.8))<1e-6);
  const result=stripRootMotion(clip,new THREE.Vector3(.01,.5,-.02));
  assert.deepEqual([...result.tracks[0].values],[.01,.4,-.02,.01,.45,-.02].map(x=>Math.fround(x)));
  assert.equal(clipTravelSpeed(result),0);
  assert.equal(clip.tracks[0].values[2],.5,'the source clip is untouched');
});

test('run playback follows the executed speed within limits',()=>{
  assert.equal(runPlaybackRate(0,4),.35);
  assert.equal(runPlaybackRate(2,4),.5);
  assert.equal(runPlaybackRate(40,4),1.8);
  assert.equal(runPlaybackRate(3,0),1);
});

test('closing the run loop makes the last pose equal the first without touching the start',()=>{
  const times=[0,.25,.5,.75,1];
  const rotation=angle=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle*Math.PI/180).toArray();
  const track=new THREE.QuaternionKeyframeTrack('arm.quaternion',times,[0,20,40,60,80,100].slice(0,5).flatMap(rotation).concat([]));
  const clip=new THREE.AnimationClip('run',1,[track]);
  assert.ok(loopGap(clip)>70);
  const closed=closeLoop(clip);
  assert.ok(loopGap(closed)<1e-3,String(loopGap(closed)));
  assert.deepEqual([...closed.tracks[0].values.slice(0,8)],[...clip.tracks[0].values.slice(0,8)],'the early keys are unchanged');
  assert.ok(loopGap(clip)>70,'the source clip is untouched');
});

test('open rings of a mesh are found once and closed with one fan each',()=>{
  // An open tube of 12 sides and 2 rings: two boundary loops of 12 vertices.
  const sides=12,points=[],index=[],ids=[],weights=[];
  for (let ring=0;ring<2;ring++) for (let k=0;k<sides;k++) {
    const a=k/sides*Math.PI*2;
    points.push(.08+Math.cos(a)*.02,.65+ring*.13,Math.sin(a)*.02);
    ids.push(3,0,0,0);weights.push(1,0,0,0);
  }
  for (let k=0;k<sides;k++) {
    const a=k,b=(k+1)%sides;
    index.push(a,b,sides+a,b,sides+b,sides+a);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geometry.setIndex(index);
  const loops=boundaryLoops(geometry);
  assert.equal(loops.length,2);
  for (const loop of loops) assert.equal(loop.length,sides);
  assert.ok(isArmhole(new THREE.Vector3(.08,.72,0),45));
  assert.ok(!isArmhole(new THREE.Vector3(0,.72,0),45),'the neck and waist are not armholes');
  assert.ok(!isArmhole(new THREE.Vector3(.07,.06,0),45),'the feet are not armholes');
  assert.ok(Math.abs(loopCentroid(geometry,loops[0]).x-.08)<1e-4);
  const caps=capGeometry(geometry,loops);
  assert.equal(caps.index.count/3,sides*2);
  assert.equal(caps.attributes.position.count,(sides+1)*2);
  assert.equal(caps.attributes.skinIndex.getX(0),3);
  assert.ok(Math.abs(caps.attributes.skinWeight.getX(0)-1)<1e-6);
});

test('dampenSwing shrinks arm swing toward the mean and leaves other bones alone',()=>{
  const axis=new THREE.Vector3(1,0,0);
  const keys=[0,.5,1].map(a=>new THREE.Quaternion().setFromAxisAngle(axis,a).toArray()).flat();
  const clip=new THREE.AnimationClip('c',1,[
    new THREE.QuaternionKeyframeTrack('mixamorigLeftArm.quaternion',[0,.5,1],keys),
    new THREE.QuaternionKeyframeTrack('mixamorigSpine.quaternion',[0,.5,1],keys),
  ]);
  const out=dampenSwing(clip,.5);
  const range=track=>{const a=new THREE.Quaternion().fromArray(track.values,0),b=new THREE.Quaternion().fromArray(track.values,8);return a.angleTo(b);};
  assert.ok(Math.abs(range(out.tracks[0])-range(clip.tracks[0])*.5)<1e-3);
  assert.deepEqual(Array.from(out.tracks[1].values),Array.from(clip.tracks[1].values));
  assert.equal(clip.tracks[0].values[0],keys[0]);
});

test('the shirt lining copies only the shirt piece, above the belly, pulled toward the torso axis',()=>{
  const tube=(radius,bottom,top,z)=>{
    const g=new THREE.CylinderGeometry(radius,radius,top-bottom,16,4,true).translate(0,(top+bottom)/2,z);
    g.deleteAttribute('uv');g.deleteAttribute('normal');
    const n=g.attributes.position.count;
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(n*4),4));
    g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(new Float32Array(n*4).fill(.25),4));
    return g;
  };
  // Shirt: open tube from the hem (.45) to .8. Body/head: a taller open tube reaching 1.0.
  const geometry=mergeGeometries([tube(.1,.45,.8,.02),tube(.04,.6,1,.3)]);
  const loops=boundaryLoops(geometry);
  const lining=liningGeometry(geometry,loops,{inset:.012,bottom:.55});
  assert.ok(lining);
  const p=lining.attributes.position;
  let minY=Infinity,maxY=-Infinity,maxR=0;
  for (let i=0;i<p.count;i++) {
    minY=Math.min(minY,p.getY(i));maxY=Math.max(maxY,p.getY(i));
    maxR=Math.max(maxR,Math.hypot(p.getX(i),p.getZ(i)-.02));
  }
  assert.ok(minY>=.55-1e-6,String(minY));
  assert.ok(maxY<=.8+1e-6,String(maxY));
  assert.ok(maxR<=.1-.011,String(maxR));
  assert.equal(lining.attributes.skinIndex.count,p.count);
});

test('symmetrizeGait makes each stride the mirror of the next and gives every stride the same bob',()=>{
  const root=new THREE.Group();
  const hips=new THREE.Bone();hips.name=HIPS;hips.position.set(0,1,0);root.add(hips);
  const left=new THREE.Bone();left.name='mixamorigLeftUpLeg';left.position.set(.1,0,0);hips.add(left);
  const right=new THREE.Bone();right.name='mixamorigRightUpLeg';right.position.set(-.1,0,0);hips.add(right);
  root.updateMatrixWorld(true);
  const times=Array.from({length:17},(_,i)=>i/4);
  const swing=(amp,shift)=>times.flatMap(t=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),amp*Math.sin(Math.PI*(t+shift))).toArray());
  const bob=times.flatMap(t=>[0,1+(Math.floor(t)%2?.03:.06)*Math.abs(Math.sin(Math.PI*t)),0]);
  const clip=new THREE.AnimationClip('run',4,[
    new THREE.VectorKeyframeTrack(HIPS+'.position',times,bob),
    new THREE.QuaternionKeyframeTrack('mixamorigLeftUpLeg.quaternion',times,swing(.9,0)),
    new THREE.QuaternionKeyframeTrack('mixamorigRightUpLeg.quaternion',times,swing(.5,1)),
  ]);
  const out=symmetrizeGait(clip,root,{keysPerStride:8});
  const track=name=>out.tracks.find(item=>item.name===name).createInterpolant();
  const l=track('mixamorigLeftUpLeg.quaternion'),r=track('mixamorigRightUpLeg.quaternion'),y=track(HIPS+'.position');
  const q=(interp,t)=>new THREE.Quaternion().fromArray(interp.evaluate(t%4));
  for (let t=0;t<4;t+=.125) {
    const mirrored=q(r,t+1);mirrored.set(mirrored.x,-mirrored.y,-mirrored.z,mirrored.w);
    assert.ok(q(l,t).angleTo(mirrored)<1e-3,'stride mirror at '+t);
    assert.ok(Math.abs(y.evaluate(t%4)[1]-y.evaluate((t+1)%4)[1])<1e-6,'bob at '+t);
  }
  assert.ok(q(l,0).angleTo(new THREE.Quaternion().fromArray(out.tracks.find(item=>item.name==='mixamorigLeftUpLeg.quaternion').values,32*4))<1e-4,'loops');
  assert.equal(clip.tracks[1].times.length,17,'source untouched');
});

test('the shirt rim takes the skin weights of the body it touches, fading out with distance',()=>{
  const points=[0,.7,0, 0,.72,0, .1,.7,0, .1,.72,0, .02,.71,0, -.01,.7,0, -.01,.72,0, -.05,.71,0];
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(Array.from({length:8},()=>[1,0,0,0]).flat(),4));
  geometry.setIndex([0,4,1, 4,2,3, 4,3,1, 0,2,4, 5,7,6]);
  const changed=bindShirtSeam(geometry,[[0,1]],{radius:.04});
  const weightOf=(vertex,bone)=>[0,1,2,3].reduce((sum,k)=>sum+(geometry.attributes.skinIndex.getComponent(vertex,k)===bone?geometry.attributes.skinWeight.getComponent(vertex,k):0),0);
  assert.equal(changed,3);
  assert.ok(Math.abs(weightOf(0,2)-1)<1e-6);
  assert.ok(Math.abs(weightOf(1,2)-1)<1e-6);
  assert.ok(weightOf(4,2)>0 && weightOf(4,2)<1 && Math.abs(weightOf(4,1)+weightOf(4,2)-1)<1e-6);
  assert.equal(weightOf(2,1),1);
  assert.equal(weightOf(7,2),1);
});
