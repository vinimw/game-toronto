import * as THREE from 'three';

// Spec 0066: the man's GLB has no walk clip, and a slowed run still reads as a run.
// His walk is built from the joint angles of a normal human gait (degrees), laid over
// his own standing pose, so he keeps the width of his stance and the hang of his arms.
export const WALK_SECONDS=1.15;
// One value every tenth of the cycle, starting when that heel touches the ground.
export const HIP=[26,21,12,2,-8,-13,-3,15,25,28,26];
export const KNEE=[4,16,13,7,5,12,38,62,48,18,4];
export const ANKLE=[0,-4,2,6,9,7,-13,-6,0,1,0];
const ARM_SWING=15, ELBOW=8, ELBOW_SWING=10, TWIST=4;

// Periodic Catmull-Rom through the tenths.
export function gaitAngle(table, phase) {
  const n=table.length-1,t=(((phase%1)+1)%1)*n,i=Math.floor(t),f=t-i;
  const at=k=>table[((k%n)+n)%n];
  const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
  return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
}

const SIDES=['Left','Right'];
const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
const rad=THREE.MathUtils.degToRad;

// `probe` is an unscaled copy of the model, already in the standing pose, facing +Z.
// `stride` widens the steps (and the arm swing). The clip carries, in userData.speed, how fast
// its feet cover the ground, in model units per second.
export function walkClip(probe, {prefix='mixamorig',keys=40,seconds=WALK_SECONDS,stride=1,name='walk'}={}) {
  probe.updateMatrixWorld(true);
  const bones=[];
  probe.traverse(object=>{if (object.isBone) bones.push(object);}); // parent first
  const bone=name=>{
    const found=bones.find(item=>item.name===prefix+name);
    if (!found) throw new Error('Walk is missing bone '+name);
    return found;
  };
  const hips=bone('Hips');
  const base=new Map(bones.map(item=>[item,item.getWorldQuaternion(new THREE.Quaternion())]));
  const rootQ=hips.parent.getWorldQuaternion(new THREE.Quaternion());
  const restHips=hips.position.clone();
  const point=item=>item.getWorldPosition(new THREE.Vector3());
  // Angle of a bone in the walking plane: 0 hangs straight down, positive is forward.
  const pitch=(from,to)=>{
    const d=point(to).sub(point(from));
    return THREE.MathUtils.radToDeg(Math.atan2(d.z,-d.y));
  };
  const limbs=Object.fromEntries(SIDES.map(side=>{
    const thigh=bone(side+'UpLeg'),shin=bone(side+'Leg'),foot=bone(side+'Foot'),toe=bone(side+'ToeBase');
    const upper=bone(side+'Arm'),fore=bone(side+'ForeArm'),hand=bone(side+'Hand');
    return [side,{thigh,shin,foot,toe,upper,fore,
      base:{thigh:pitch(thigh,shin),shin:pitch(shin,foot),upper:pitch(upper,fore),fore:pitch(fore,hand)}}];
  }));
  const soles=SIDES.flatMap(side=>[limbs[side].foot,limbs[side].toe]);
  const ground=soles.map(item=>point(item).y);
  const chest=bone('Spine1'),neck=bone('Neck');

  const times=new Float32Array(keys+1);
  const rotations=new Map(bones.map(item=>[item,new Float32Array((keys+1)*4)]));
  const positions=new Float32Array((keys+1)*3);
  let near=Infinity,far=-Infinity;
  for (let key=0;key<=keys;key++) {
    const phase=key/keys;
    times[key]=phase*seconds;
    // World-space turns away from the standing pose; bones without one follow their parent.
    const turn=new Map();
    const swing=(item,degrees)=>new THREE.Quaternion().setFromAxisAngle(X,rad(-degrees));
    const twist=new THREE.Quaternion().setFromAxisAngle(Y,rad(TWIST*Math.cos(phase*Math.PI*2)));
    turn.set(chest,twist);
    turn.set(neck,new THREE.Quaternion());
    SIDES.forEach((side,index)=>{
      const limb=limbs[side],own=phase+index*.5;
      const thigh=(gaitAngle(HIP,own)-5)*stride,shin=thigh-gaitAngle(KNEE,own);
      turn.set(limb.thigh,swing(limb.thigh,thigh-limb.base.thigh));
      turn.set(limb.shin,swing(limb.shin,shin-limb.base.shin));
      turn.set(limb.foot,swing(limb.foot,shin-limb.base.shin+gaitAngle(ANKLE,own)));
      // Each arm goes back while the leg of its side goes forward.
      const arm=-ARM_SWING*stride*Math.cos(own*Math.PI*2);
      const elbow=ELBOW+ELBOW_SWING*(1-Math.cos(own*Math.PI*2))/2;
      turn.set(limb.upper,twist.clone().multiply(swing(limb.upper,arm)));
      turn.set(limb.fore,twist.clone().multiply(swing(limb.fore,arm+elbow)));
    });
    const world=new Map(),delta=new Map();
    for (const item of bones) {
      const parent=item.parent?.isBone?item.parent:null;
      const own=turn.get(item)??(parent?delta.get(parent):new THREE.Quaternion());
      delta.set(item,own);
      world.set(item,own.clone().multiply(base.get(item)));
      item.quaternion.copy((parent?world.get(parent):rootQ).clone().invert().multiply(world.get(item)));
      item.quaternion.toArray(rotations.get(item),key*4);
    }
    // The hips ride so that the lowest foot is always on the ground.
    hips.position.copy(restHips);
    probe.updateMatrixWorld(true);
    const lift=Math.min(...soles.map((item,i)=>point(item).y-ground[i]));
    const at=hips.parent.worldToLocal(point(hips).setY(point(hips).y-lift));
    at.toArray(positions,key*3);
    const reach=point(limbs.Left.foot).z-point(hips).z;
    near=Math.min(near,reach);
    far=Math.max(far,reach);
  }
  const tracks=bones.map(item=>new THREE.QuaternionKeyframeTrack(item.name+'.quaternion',times,rotations.get(item)));
  tracks.push(new THREE.VectorKeyframeTrack(hips.name+'.position',times,positions));
  const clip=new THREE.AnimationClip(name,seconds,tracks);
  clip.userData.speed=2*(far-near)/seconds; // two steps a cycle
  return clip;
}
