import * as THREE from 'three';

// Spec 0064: the man's GLB (made in Tripo) ships seven clips and no idle or walk.
// `run` drives locomotion; the other six become one-shot actions in Config → Ações.
export const MAN_HEIGHT=1.8;
export const manActions=[
  {id:'dance',clip:'dance_05.001',label:'Dançar',description:'Dançar'},
  {id:'fold-arms',clip:'fold_arms.001',label:'Braços cruzados',description:'Cruzar os braços'},
  {id:'box',clip:'box_01.001',label:'Boxear',description:'Boxear'},
  {id:'kick',clip:'front_kick_01.001',label:'Chute',description:'Dar um chute'},
  {id:'press-up',clip:'press-up.001',label:'Flexão',description:'Fazer flexão'},
  {id:'defeat',clip:'defeat_03.001',label:'Derrota',description:'Cair derrotado'},
];
export const RUN_CLIP='run.001';
// Spec 0066: in the game his walk takes longer steps than on the selection screen. Its rate
// follows the speed within these limits; past the upper one the steps would look frantic.
export const GAME_STRIDE=1.25;
export const WALK_RATES=[.5,1.65];
export const HIPS='mixamorigHips';
export const ACTION_FADE=.3;
// Spec 0065: the GLB has no idle. The first second of fold_arms is a relaxed stance; it plays
// back and forth, slowly. The same clip, later on, is the confirmation on the selection screen.
export const IDLE_SOURCE='fold_arms.001';
export const IDLE_SECONDS=.9;
export const IDLE_RATE=.35;
export const CONFIRM_FROM=.8;
export const CONFIRM_RATE=1.5;
// Arms stay crossed between these times of the clip.
export const HOLD_FROM=2.6;
export const HOLD_TO=6;
export const HOLD_RATE=.5;

export function idleClip(source, seconds=IDLE_SECONDS, fps=30) {
  return THREE.AnimationUtils.subclip(source,'idle',0,Math.round(seconds*fps),fps);
}

// Mixamo clips carry the body's travel in the hips. The game owns the position, so
// the horizontal part is pinned to the rest pose; the height of the hips is kept.
export function stripRootMotion(clip, rest, hips=HIPS) {
  const result=clip.clone();
  for (const track of result.tracks) {
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
    if (nodeName!==hips || propertyName!=='position') continue;
    const values=track.values;
    for (let i=0;i<values.length;i+=3) {
      values[i]=rest.x;
      values[i+2]=rest.z;
    }
  }
  return result;
}

// Distance the hips travelled along the clip, in model units per second.
export function clipTravelSpeed(clip, hips=HIPS) {
  const track=clip.tracks.find(item=>{
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(item.name);
    return nodeName===hips && propertyName==='position';
  });
  if (!track || clip.duration<=0) return 0;
  const v=track.values,n=v.length;
  return Math.hypot(v[n-3]-v[0],v[n-1]-v[2])/clip.duration;
}

// The only locomotion clip is a run, so walking is the same cycle played slower.
export function runPlaybackRate(speed, naturalSpeed) {
  if (!(naturalSpeed>0)) return 1;
  return THREE.MathUtils.clamp(speed/naturalSpeed,.35,1.8);
}

// The exported `run` does not close: its last frame differs from the first one by
// 12-20° on the arms (the left forearm pops most). Spread the difference over the
// end of the cycle so the loop wraps without a jump. Rotations get a delta
// quaternion, positions a linear offset; the first frame is left as authored.
export function closeLoop(clip, window=.35) {
  const result=clip.clone();
  const q=new THREE.Quaternion(),first=new THREE.Quaternion(),last=new THREE.Quaternion();
  const delta=new THREE.Quaternion(),identity=new THREE.Quaternion(),part=new THREE.Quaternion();
  for (const track of result.tracks) {
    const {times,values}=track;
    const n=times.length,size=track.getValueSize();
    if (n<4) continue;
    const duration=times[n-1],start=duration*(1-window);
    const weight=time=>THREE.MathUtils.smoothstep(time,start,duration);
    if (track.ValueTypeName==='quaternion') {
      first.fromArray(values,0);
      last.fromArray(values,(n-1)*size);
      delta.copy(first).multiply(last.invert());
      for (let i=0;i<n;i++) {
        const w=weight(times[i]);
        if (w<=0) continue;
        q.fromArray(values,i*size);
        part.copy(identity).slerp(delta,w);
        q.premultiply(part).normalize().toArray(values,i*size);
      }
    } else if (track.ValueTypeName==='vector') {
      for (let k=0;k<size;k++) {
        const offset=values[k]-values[(n-1)*size+k];
        for (let i=0;i<n;i++) values[i*size+k]+=offset*weight(times[i]);
      }
    }
  }
  return result;
}

// Largest angle (degrees) between the first and last key of any rotation track.
export function loopGap(clip) {
  const a=new THREE.Quaternion(),b=new THREE.Quaternion();
  let gap=0;
  for (const track of clip.tracks) {
    if (track.ValueTypeName!=='quaternion') continue;
    const n=track.times.length;
    a.fromArray(track.values,0);
    b.fromArray(track.values,(n-1)*4);
    gap=Math.max(gap,a.angleTo(b)*180/Math.PI);
  }
  return gap;
}

// Bones whose swing exposes the open armhole of the Tripo shell (spec 0064).
export const SWING_BONES=['Shoulder','Arm','ForeArm','Hand'];
export const SWING_SCALE=.25;

// Pull the rotation of the arm bones toward their average over the cycle, so the
// arms swing less and the shoulder never opens the armhole. scale 1 = untouched.
export function dampenSwing(clip, scale=SWING_SCALE, bones=SWING_BONES) {
  const result=clip.clone();
  const q=new THREE.Quaternion(),mean=new THREE.Quaternion(),ref=new THREE.Quaternion();
  for (const track of result.tracks) {
    if (track.ValueTypeName!=='quaternion') continue;
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
    if (propertyName!=='quaternion' || !bones.some(bone=>nodeName.replace(/^mixamorig/,'').replace(/^(Left|Right)/,'')===bone)) continue;
    const {values}=track,n=values.length/4;
    ref.fromArray(values,0);
    let x=0,y=0,z=0,w=0;
    for (let i=0;i<n;i++) {
      q.fromArray(values,i*4);
      if (q.dot(ref)<0) q.set(-q.x,-q.y,-q.z,-q.w);
      x+=q.x;y+=q.y;z+=q.z;w+=q.w;
    }
    mean.set(x,y,z,w).normalize();
    for (let i=0;i<n;i++) {
      q.fromArray(values,i*4);
      q.copy(mean.clone().slerp(q,scale)).toArray(values,i*4);
    }
  }
  return result;
}

// The Tripo `run` limps: one stride bobs the hips ~25% deeper than the other and the
// feet and hands do not mirror between sides; the two gait cycles in the clip also
// differ. Rebuild each key as the average of four poses a quarter of the clip apart:
// the pose itself, the next stride mirrored, the next cycle, and its stride mirrored.
// Both strides become the same movement on opposite sides, and both cycles the same.
// Rotations are mirrored in model space as deltas from the rest pose (x → -x), then
// turned back into local rotations.
export const GAIT_STRIDES=4; // the clip holds two gait cycles = four strides
const MIRROR=(q)=>q.set(q.x,-q.y,-q.z,q.w);
const partnerName=name=>name.includes('Left')?name.replace('Left','Right'):name.includes('Right')?name.replace('Right','Left'):name;

export function symmetrizeGait(clip, root, {strides=GAIT_STRIDES, keysPerStride=12, hips=HIPS}={}) {
  const result=clip.clone();
  const bones=[];
  root.traverse(object=>{if (object.isBone) bones.push(object);});
  const byName=new Map(bones.map(bone=>[bone.name,bone]));
  const order=bones; // traverse is parent-first
  const rotTracks=new Map(),interps=new Map();
  for (const track of clip.tracks) {
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
    if (!byName.has(nodeName)) continue;
    if (propertyName==='quaternion') interps.set(nodeName,track.createInterpolant());
  }
  for (const track of result.tracks) {
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
    if (propertyName==='quaternion' && byName.has(nodeName)) rotTracks.set(nodeName,track);
  }
  // Rotation of each top bone's non-bone ancestors, in the root's frame (mirror plane x=0).
  const ancestorWorld=new Map();
  const rootInverse=root.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const bone of bones) {
    if (bone.parent?.isBone) continue;
    const q=new THREE.Quaternion();
    bone.parent?.getWorldQuaternion(q);
    ancestorWorld.set(bone,rootInverse.clone().multiply(q));
  }
  const global=(local)=>{
    const out=new Map();
    for (const bone of order) {
      const parent=bone.parent?.isBone?out.get(bone.parent):ancestorWorld.get(bone);
      out.set(bone,parent.clone().multiply(local.get(bone)));
    }
    return out;
  };
  const restLocal=new Map(bones.map(bone=>[bone,bone.quaternion.clone()]));
  const restGlobal=global(restLocal);
  const duration=clip.duration;
  const poseAt=time=>{
    const t=((time%duration)+duration)%duration;
    return global(new Map(bones.map(bone=>{
      const interp=interps.get(bone.name);
      return [bone,interp?new THREE.Quaternion().fromArray(interp.evaluate(t)):restLocal.get(bone)];
    })));
  };
  if (!rotTracks.size) return result;
  // Keys land exactly a stride apart, so each key's mirrored partner is a key too.
  const stride=duration/strides;
  const times=Float32Array.from({length:strides*keysPerStride+1},(_,i)=>i*stride/keysPerStride);
  const target=new Map(bones.map(bone=>[bone,[]]));
  const delta=new THREE.Quaternion();
  for (const time of times) {
    const poses=Array.from({length:strides},(_,k)=>poseAt(time+k*stride));
    const goal=new Map();
    for (const bone of bones) {
      const partner=byName.get(partnerName(bone.name))??bone;
      const mean=poses[0].get(bone).clone();
      for (let k=1;k<strides;k++) {
        let sample;
        if (k%2) {
          // world-space rotation of the partner away from its rest, mirrored to this side
          delta.copy(poses[k].get(partner)).multiply(restGlobal.get(partner).clone().invert());
          sample=MIRROR(delta).clone().multiply(restGlobal.get(bone));
        } else sample=poses[k].get(bone).clone();
        if (sample.dot(mean)<0) sample.set(-sample.x,-sample.y,-sample.z,-sample.w);
        mean.slerp(sample,1/(k+1));
      }
      goal.set(bone,mean);
    }
    for (const bone of bones) {
      const parent=bone.parent?.isBone?goal.get(bone.parent):ancestorWorld.get(bone);
      target.get(bone).push(parent.clone().invert().multiply(goal.get(bone)));
    }
  }
  result.tracks=result.tracks.map(track=>{
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
    if (propertyName!=='quaternion' || !rotTracks.has(nodeName)) return track;
    const values=new Float32Array(times.length*4);
    target.get(byName.get(nodeName)).forEach((q,i)=>q.toArray(values,i*4));
    return new THREE.QuaternionKeyframeTrack(track.name,times,values);
  });
  // Same bob on every stride: average the hips height over the four strides.
  const index=result.tracks.findIndex(track=>{
    const {nodeName,propertyName}=THREE.PropertyBinding.parseTrackName(track.name);
    return nodeName===hips && propertyName==='position';
  });
  if (index>=0) {
    const source=result.tracks[index].createInterpolant();
    const at=time=>Array.from(source.evaluate(((time%duration)+duration)%duration));
    const values=new Float32Array(times.length*3);
    times.forEach((time,i)=>{
      const [x,,z]=at(time);
      let y=0;
      for (let k=0;k<strides;k++) y+=at(time+k*stride)[1];
      values.set([x,y/strides,z],i*3);
    });
    result.tracks[index]=new THREE.VectorKeyframeTrack(result.tracks[index].name,times,values);
  }
  return result;
}
