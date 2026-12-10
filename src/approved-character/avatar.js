import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {assetUrl} from '../asset-url.js';
import {assets} from '../asset-fetch.js';
import {FootIK} from './foot-ik.js';
import {GroundSit} from './ground-sit.js';
import {GroundSitPlayback} from './ground-sit-playback.js';
import {createSeatedLap} from './seated-lap.js';
import {createWristSupportSkin} from './wrist-support-skin.js';
import {createSupportFingers} from './support-fingers.js';
import {TurnSteps} from './turn-steps.js';
import {Springs} from './springs.js';
import {IdleGreeting} from './idle-greeting.js';
import {createSmile, setSmile, GreetingBones} from './greeting-bones.js';
import {prepareLocomotionLoop} from './locomotion-loop.js';
import {cleanAvatarAtlas} from './atlas-seams.js';
import {playbackRate, requiredClips, selectClip, strideSpeeds, transitionClips} from './locomotion.js';
import physics from './physics.json' with {type:'json'};

const wrap = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
let asset, atlasReport=null;
export const avatarAtlasReport=()=>atlasReport;
// The first caller decides who sees byte progress; later callers share the promise.
export function loadApprovedAvatar({onBytes,onDecode,signal}={}) {
  return asset ??= assets.load('assets/characters/character_deformacao.glb',{onBytes,signal})
    .then(bytes=>{onDecode?.();return new GLTFLoader().parseAsync(bytes,assetUrl('assets/characters/'));})
    .then(async gltf=>{
      // Clean the atlas gutter once, before the first upload (spec 0014).
      // On failure the original textures stay in use.
      atlasReport=await cleanAvatarAtlas(gltf).catch(error=>({error:error.message}));
      return gltf;
    })
    .catch(error=>{asset=undefined;throw error;});
}

export function prepareApprovedAvatar({scene, animations}, root, {greeting:greetingTiming}={}) {
  const model = clone(scene);
  const secondary = ['hair','cloth'].flatMap(group=>physics[group].chains.flat());
  const bones = new Map();
  const meshes = [];
  model.traverse(object=>{
    if (object.isBone) bones.set(object.name,object);
    if (object.isSkinnedMesh) meshes.push(object);
  });
  if (!meshes.length) throw new Error('Approved avatar has no skinned mesh');
  const names = ['Pelvis','Spine','Head',...['UpperArm','Forearm','Hand'].flatMap(part=>['L','R'].map(side=>part+'.'+side)),...secondary,...physics.colliders.map(collider=>collider.bone),
    ...['Thigh','Shin','Foot','Toe'].flatMap(part=>['L','R'].map(side=>part+'.'+side))];
  for (const name of names) {
    const bone = bones.get(THREE.PropertyBinding.sanitizeNodeName(name));
    if (!bone) throw new Error('Approved avatar missing bone '+name);
    bones.set(name,bone);
  }

  const bounds = new THREE.Box3().setFromObject(model);
  const height = bounds.max.y-bounds.min.y;
  if (!Number.isFinite(height) || height<.25 || height>4) throw new Error('Invalid approved avatar bounds');
  const scale = 1.98/height;
  const visual = new THREE.Group();
  visual.name='approved-avatar';
  visual.rotation.y=Math.PI;
  visual.scale.setScalar(scale);
  model.position.y=-bounds.min.y;
  visual.add(model);
  let triangles=0;
  for (const mesh of meshes) {
    mesh.frustumCulled=false;
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
  }

  const secondaryTracks = new Set(secondary.map(THREE.PropertyBinding.sanitizeNodeName));
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map();
  for (const original of animations) {
    const clip = original.clone();
    clip.tracks = clip.tracks.filter(track=>{
      const {nodeName,propertyName} = THREE.PropertyBinding.parseTrackName(track.name);
      if (secondaryTracks.has(nodeName)) return false;
      if (nodeName!=='Root') return true;
      return propertyName!=='position' && !(clip.name==='Turn' && propertyName==='quaternion');
    });
    if (clip.name in strideSpeeds) prepareLocomotionLoop(clip);
    const action = mixer.clipAction(clip);
    if (transitionClips.has(clip.name)) {
      action.setLoop(THREE.LoopOnce,1);
      action.clampWhenFinished=true;
    }
    actions.set(clip.name,action);
  }
  for (const name of requiredClips) if (!actions.has(name)) throw new Error('Approved avatar missing clip '+name);

  const springs = new Springs(bones,physics,scale);
  const feet = new FootIK(bones,scale);
  const turnSteps = new TurnSteps(feet);
  const supportFingers=createSupportFingers(meshes[0],bones.get('Hand.R'));
  const sitSolver = new GroundSit(bones,feet,createSeatedLap(meshes[0]),supportFingers);
  const poseBones=[...new Set(meshes.flatMap(mesh=>mesh.skeleton.bones))].filter(bone=>!secondaryTracks.has(bone.name));
  const sit = new GroundSitPlayback(sitSolver,poseBones);
  const wristSupport=meshes.map(mesh=>createWristSupportSkin(
    mesh,bones.get('Forearm.R'),bones.get('Hand.R'),bones.get('Pelvis'),bones.get('Thigh.R'),
  )).filter(Boolean);
  const previous = new THREE.Vector3();
  const greeting = new IdleGreeting(greetingTiming);
  const gesture = new GreetingBones(bones);
  const smile = createSmile(bones.get('Head'));
  let facing = 0;
  let active, elapsed=0, time=0, heading=root.rotation.y, initialized=false, shadows=false, resets=0, rate=1;
  function play(name, fade=.18) {
    if (name===active) return;
    const previousAction = actions.get(active);
    const next = actions.get(name);
    const phase = strideSpeeds[active] && strideSpeeds[name]
      ? previousAction.time/previousAction.getClip().duration
      : 0;
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    next.time = phase*next.getClip().duration;
    next.play();
    if (previousAction && fade) {
      previousAction.fadeOut(fade);
      next.fadeIn(fade);
    }
    active=name;
    elapsed=0;
    feet.reset();
  }
  function reset() {
    resets++;
    sit.restore();
    mixer.stopAllAction();
    active=undefined;
    play('Idle',0);
    mixer.update(0);
    springs.reset();
    feet.reset();
    turnSteps.reset();
    initialized=false;
  }
  root.add(visual);
  reset();
  return {
    reset() {sit.reset();for(const skin of wristSupport)skin.update(0);reset();greeting.reset();visual.rotation.y=Math.PI;setSmile(smile,0);},
    advanceSit(dt,moving){return sit.advance(dt,moving);},
    update(dt,speed,{terrain,sprinting=false,multiplier=1,quality='high',castShadow=false,discontinuity=false,still=false,faceYaw=root.rotation.y}={}) {
      const actualSpeed = speed*multiplier;
      const teleportDistance = Math.max(6,actualSpeed*dt+2);
      const teleported=initialized&&root.position.distanceToSquared(previous)>teleportDistance**2;
      if(teleported){
        sit.reset();
        greeting.reset();
      }
      if(discontinuity||teleported)reset();
      const delta = initialized ? root.rotation.y-heading : 0;
      heading=root.rotation.y;
      previous.copy(root.position);
      initialized=true;
      // Idle greeting: the body turns toward `faceYaw` through the visual group,
      // so the heading the controllers own is never touched.
      const pose = greeting.update(dt,still,sit.phase);
      sit.setSeated(greeting.wantsSeated);
      if (greeting.active) {
        if (greeting.phase==='greeting' && greeting.time===0) facing = wrap(faceYaw-root.rotation.y);
        else facing += wrap(faceYaw-root.rotation.y-facing)*(1-Math.exp(-6*dt));
      }
      visual.rotation.y = Math.PI+pose.turn*facing;
      const next = sit.active?'Idle':selectClip(active,elapsed,speed,sprinting,multiplier,Math.atan2(Math.sin(delta),Math.cos(delta)));
      play(next, strideSpeeds[next] ? .10 : .18);
      const action = actions.get(active);
      const strideSpeed = strideSpeeds[active]*scale;
      rate = playbackRate(active,actualSpeed);
      const sitPoseReady=sit.active&&elapsed>=.18&&!greeting.active;
      action.setEffectiveTimeScale(sitPoseReady?0:rate);
      elapsed+=dt;
      time+=dt;
      gesture.restore();
      sit.restore();
      mixer.update(dt);
      root.updateWorldMatrix(true,true);
      if (greeting.active) {
        gesture.apply(pose,root.rotation.y+pose.turn*facing);
        setSmile(smile,pose.smile);
      } else if (smile.visible) setSmile(smile,0);
      // At traversal speeds far beyond the calibrated clip stride, horizontal
      // locks release sooner. Vertical IK remains planted to the sampled grade.
      const lockStrength = strideSpeed ? .5*Math.min(1,strideSpeed/Math.max(actualSpeed,.001)) : 0;
      // While the body turns on the spot the feet take real steps (turnSteps),
      // so the ordinary foot lock hands over to them and back.
      const footWeight = sit.active?0:(quality==='low'?0:quality==='balanced'?.65:.82)*(1-turnSteps.weight);
      // The sprint's short contact needs less IK influence so it can release
      // into the authored lift without an abrupt adjustment at the seam.
      feet.update(dt,root,terrain,active,action.time/action.getClip().duration,
        active==='Sprint'?footWeight*.45:footWeight,lockStrength);
      turnSteps.update(dt,root,terrain,!sit.active&&greeting.active&&speed<.1,root.rotation.y+pose.turn*facing);
      if(sitPoseReady)sit.apply(root,terrain);
      for(const skin of wristSupport)skin.update(sit.skinSupportWeight);
      springs.update(dt,time,quality);
      const nextShadow = castShadow && quality!=='low';
      if (nextShadow!==shadows) {
        shadows=nextShadow;
        for (const mesh of meshes) mesh.castShadow=shadows;
      }
    },
    diagnostics() {return {state:active,rate,footLocks:feet.locks,resets,triangles,scale,atlas:atlasReport,greeting:greeting.active?greeting.phase:'waiting',greetingCount:greeting.count,idleAction:greeting.phase,idleNext:greeting.next,turnSteps:turnSteps.steps,sitting:sit.phase,sitSupport:sit.supportDiagnostics(),sitLap:sit.lapClearance,wristVolumeScale:wristSupport[0]?.midpointScale??1};},
  };
}
