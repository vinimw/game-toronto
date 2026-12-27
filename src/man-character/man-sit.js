import * as THREE from 'three';

// Spec 0186: the man's GLB has no sitting clip, so his sit is built the way his walk is (man-walk.js): joint angles (degrees) laid over his own
// standing pose. He sits on the grass with his knees up and his feet flat, one hand on the ground behind him and the other resting on his knee. The clip goes
// from standing (time 0) to seated (its end); it is played forward to sit and backwards to stand up. The feet stay where they were and the hips
// ride so that the lowest sole is on the ground, so he sits down in place instead of sliding.
export const SIT_SECONDS=1.7;
// Angles in the side plane (0 hangs straight down, positive is forward). `thigh` is fixed; the rest is solved against the real skeleton when the clip is
// built (see `solve` below): the shin angle puts his hips on the grass, and the planted hand's arm angle (and, if it cannot reach, the lean) puts the palm on it.
export const SEATED={thigh:142,shin:18,lean:-12,neck:0,arms:{Left:{arm:38,forearm:70},Right:{arm:-20,forearm:-6}}};
// Where the hips bone sits when he is seated on the grass, as a share of his standing height, and how far under the lowest finger bone the grass is.
export const HIPS_SEATED=.07,HAND_CLEARANCE=.004;
const SIDES=['Left','Right'];
const X=new THREE.Vector3(1,0,0);
const rad=THREE.MathUtils.degToRad;
const ease=t=>t*t*(3-2*t);

// `probe` is an unscaled copy of the model, already in the standing pose, facing +Z.
export function sitClip(probe,{prefix='mixamorig',keys=36,seconds=SIT_SECONDS,pose=SEATED,name='sit',solveSeat=true}={}) {
  let solved=null;
  probe.updateMatrixWorld(true);
  const bones=[];
  probe.traverse(object=>{if (object.isBone) bones.push(object);}); // parent first
  const bone=name=>{
    const found=bones.find(item=>item.name===prefix+name);
    if (!found) throw new Error('Sit is missing bone '+name);
    return found;
  };
  const hips=bone('Hips'),spine=bone('Spine'),neck=bone('Neck');
  const base=new Map(bones.map(item=>[item,item.getWorldQuaternion(new THREE.Quaternion())]));
  const rootQ=hips.parent.getWorldQuaternion(new THREE.Quaternion());
  const restHips=hips.position.clone();
  const point=item=>item.getWorldPosition(new THREE.Vector3());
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
  const ankleZ=SIDES.map(side=>point(limbs[side].foot).z);
  const swing=degrees=>new THREE.Quaternion().setFromAxisAngle(X,rad(-degrees));

  const standing=bones.map(item=>point(item).y),floor=Math.min(...standing),height=Math.max(...standing)-floor;
  const handBones=side=>bones.filter(item=>item.name.startsWith(prefix+side+'Hand'));
  const lowest=list=>Math.min(...list.map(item=>point(item).y));
  // Poses the bones for progress `p` (0 standing, 1 seated) and returns where the hips go: the feet stay put (the hips slide back by how far the
  // ankles moved) and the hips come down until the lowest sole is on the ground.
  function compose(p,P,rotations=null,key=0){
    const turn=new Map(),lean=P.lean*p;
    // The torso leans from the hips; the neck takes it back so he still looks ahead.
    turn.set(spine,swing(-lean));
    turn.set(neck,swing(-lean+P.neck*p));
    for (const side of SIDES) {
      const limb=limbs[side];
      const thigh=THREE.MathUtils.lerp(limb.base.thigh,P.thigh,p),shin=THREE.MathUtils.lerp(limb.base.shin,P.shin,p);
      turn.set(limb.thigh,swing(thigh-limb.base.thigh));
      turn.set(limb.shin,swing(shin-limb.base.shin));
      turn.set(limb.foot,new THREE.Quaternion()); // the soles stay flat on the ground
      const goal=P.arms[side],arm=THREE.MathUtils.lerp(limb.base.upper,goal.arm,p),fore=THREE.MathUtils.lerp(limb.base.fore,goal.forearm,p);
      turn.set(limb.upper,swing(arm-limb.base.upper));
      turn.set(limb.fore,swing(fore-limb.base.fore));
    }
    const world=new Map(),delta=new Map();
    for (const item of bones) {
      const parent=item.parent?.isBone?item.parent:null;
      const own=turn.get(item)??(parent?delta.get(parent):new THREE.Quaternion());
      delta.set(item,own);
      world.set(item,own.clone().multiply(base.get(item)));
      item.quaternion.copy((parent?world.get(parent):rootQ).clone().invert().multiply(world.get(item)));
      if (rotations) item.quaternion.toArray(rotations.get(item),key*4);
    }
    hips.position.copy(restHips);
    probe.updateMatrixWorld(true);
    const lift=Math.min(...soles.map((item,i)=>point(item).y-ground[i]));
    const slide=SIDES.reduce((total,side,i)=>total+point(limbs[side].foot).z-ankleZ[i],0)/SIDES.length;
    const at=hips.parent.worldToLocal(point(hips).add(new THREE.Vector3(0,-lift,-slide)));
    hips.position.copy(at);probe.updateMatrixWorld(true); // the world is now exactly as he will be
    return at;
  }
  // The seated pose, solved on his own skeleton so he sits ON the grass rather than hovering over it: bisect a value until a height reaches its goal.
  const bisect=(low,high,measure,goal)=>{ // measure(x) falls as x rises
    for (let i=0;i<22;i++){const mid=(low+high)/2;if (measure(mid)>goal) low=mid; else high=mid;}
    return (low+high)/2;
  };
  const P={...pose,arms:{Left:{...pose.arms.Left},Right:{...pose.arms.Right}}};
  if (solveSeat) {
    // 1. The shin angle that brings the hips bone down to the grass (a more slanted shin puts the feet further out and the hips lower).
    P.shin=bisect(0,60,shin=>{P.shin=shin;compose(1,P);return point(hips).y-floor;},HIPS_SEATED*height);
    // 2. The planted hand: the arm swings back until the lowest finger bone touches the grass; if even that is too high he leans back a little more.
    const handGap=()=>lowest(handBones('Right'))-floor-HAND_CLEARANCE*height;
    for (const lean of [pose.lean,pose.lean-4,pose.lean-8,pose.lean-12,pose.lean-16]) {
      P.lean=lean;P.arms.Right.arm=pose.arms.Right.arm;compose(1,P);
      // the arm hangs lowest when it is straight down (0); further back lifts the hand
      const reach=(arm)=>{P.arms.Right.arm=arm;compose(1,P);return lowest(handBones('Right'))-floor;};
      if (reach(0)<=HAND_CLEARANCE*height) {
        P.arms.Right.arm=-bisect(0,70,back=>-reach(-back),-HAND_CLEARANCE*height); // the most backward arm angle that still touches
        break;
      }
      P.arms.Right.arm=0;
    }
    P.arms.Right.forearm=P.arms.Right.arm*.4;
    compose(1,P);void handGap;
  }
  solved=P;
  const times=new Float32Array(keys+1);
  const rotations=new Map(bones.map(item=>[item,new Float32Array((keys+1)*4)]));
  const positions=new Float32Array((keys+1)*3);
  for (let key=0;key<=keys;key++) {
    const p=ease(key/keys);
    times[key]=key/keys*seconds;
    compose(p,P,rotations,key).toArray(positions,key*3);
  }
  const tracks=bones.map(item=>new THREE.QuaternionKeyframeTrack(item.name+'.quaternion',times,rotations.get(item)));
  tracks.push(new THREE.VectorKeyframeTrack(hips.name+'.position',times,positions));
  const clip=new THREE.AnimationClip(name,seconds,tracks);clip.userData.solved=solved;return clip;
}
