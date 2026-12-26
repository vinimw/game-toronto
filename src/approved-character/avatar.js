import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {assetUrl} from '../asset-url.js';
import {assets} from '../asset-fetch.js';
import {BackpackAction} from './backpack-action.js';
import {attachBackpack, loadBackpack} from './backpack.js';
import {FootIK} from './foot-ik.js';
import {GroundSit} from './ground-sit.js';
import {GroundSitPlayback} from './ground-sit-playback.js';
import {createSeatedLap} from './seated-lap.js';
import {createWristSupportSkin} from './wrist-support-skin.js';
import {createSupportFingers} from './support-fingers.js';
import {createFullCharacterRig} from './full-rig.js';
import {TurnSteps} from './turn-steps.js';
import {Springs} from './springs.js';
import {GREETING_CANCEL_SECONDS, GREETING_RAISE_AT, IdleGreeting, TURN_SECONDS} from './idle-greeting.js';
import {ThumbsUp} from './thumbs-up.js';
import {SleepyGesture} from './sleepy-gesture.js';
import {Blink} from './blink.js';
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
  return asset ??= Promise.all([
    assets.load('assets/characters/character_deformacao.glb',{onBytes,signal})
      .then(bytes=>{onDecode?.();return new GLTFLoader().parseAsync(bytes,assetUrl('assets/characters/'));}),
    loadBackpack({onBytes,signal}),
  ]).then(([gltf,backpack])=>({...gltf,backpack}))
    .then(async gltf=>{
      // Clean the atlas gutter once, before the first upload (spec 0014).
      // On failure the original textures stay in use.
      atlasReport=await cleanAvatarAtlas(gltf).catch(error=>({error:error.message}));
      return gltf;
    })
    .catch(error=>{asset=undefined;throw error;});
}

// Spec 0065: drop the cached file of a character that was not chosen.
export function releaseApprovedAvatar(){asset=undefined;}

export function prepareApprovedAvatar({scene, animations, backpack}, root, {greeting:greetingTiming,height:targetHeight=1.98,headScale=1,groundOffset=0}={}) {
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
  const scale = targetHeight/height;
  const visual = new THREE.Group();
  visual.name='approved-avatar';
  visual.rotation.y=Math.PI;
  visual.position.y=groundOffset;
  visual.scale.setScalar(scale);
  model.position.y=-bounds.min.y;
  visual.add(model);
  // Spec 0103: attach after body measurements; accessories never change avatar scale.
  const accessory=backpack?attachBackpack(model,bones.get('Spine'),backpack):null;
  const shadowMeshes=[...meshes];
  accessory?.traverse(object=>{if(object.isMesh)shadowMeshes.push(object);});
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
  // Spec 0065: the head is resized on its bone, again after every mixer update.
  const headRest=bones.get('Head').scale.clone();
  const sizeHead=()=>bones.get('Head').scale.copy(headRest).multiplyScalar(headScale);
  const originalSkin=meshes[0].geometry;
  const supportFingers=createSupportFingers(meshes[0],bones.get('Hand.R'));
  const sitSolver = new GroundSit(bones,feet,createSeatedLap(meshes[0]),supportFingers);
  const poseBones=[...new Set(meshes.flatMap(mesh=>mesh.skeleton.bones))].filter(bone=>!secondaryTracks.has(bone.name));
  const sit = new GroundSitPlayback(sitSolver,poseBones);
  const rig=supportFingers?createFullCharacterRig(meshes[0],originalSkin,bones):null;
  const wristSupport=meshes.map(mesh=>createWristSupportSkin(
    mesh,bones.get('Forearm.R'),bones.get('Hand.R'),bones.get('Pelvis'),bones.get('Thigh.R'),
  )).filter(Boolean);
  const previous = new THREE.Vector3();
  const greeting = new IdleGreeting(rig?greetingTiming:{...greetingTiming,actions:['greet','sit']});
  const gesture = new GreetingBones(bones);
  const thumbsUp=rig?new ThumbsUp(bones,visual,rig):null;
  const sleepy=rig?new SleepyGesture(bones.get('Head'),rig):null;
  const backpackAction=accessory?new BackpackAction(accessory,bones,visual):null;
  const blink=rig?new Blink():null;
  const smile = createSmile(bones.get('Head'));
  let facing = 0;
  let active, elapsed=0, time=0, heading=root.rotation.y, initialized=false, shadows=false, resets=0, rate=1;
  let lastSpeed=0,manualGesture=null,manualIdle=null;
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
    manualGesture=null;
    manualIdle=null;
    backpackAction?.reset();
    thumbsUp?.reset();
    sleepy?.reset();
    blink?.reset();
    rig?.setBlink(0);
    lastSpeed=0;
    sit.restore();
    mixer.stopAllAction();
    active=undefined;
    play('Idle',0);
    mixer.update(0);
    sizeHead();
    springs.reset();
    feet.reset();
    turnSteps.reset();
    initialized=false;
  }
  const gestures=[thumbsUp,sleepy].filter(Boolean);
  function queueGesture(gesture){
    manualGesture={gesture,progress:0,facing:null,started:false};
    return true;
  }
  function advanceManualGesture(dt,moving,faceYaw){
    const turn=manualGesture;
    if(!turn)return 0;
    const target=wrap(faceYaw-root.rotation.y);
    turn.facing??=target;
    if(!turn.started&&!moving){
      turn.progress=Math.abs(turn.facing)<.05?1:Math.min(1,turn.progress+dt/TURN_SECONDS);
      if(turn.progress===1){
        turn.gesture.start();
        turn.started=true;
      }
    }else if(!turn.gesture.active||moving){
      if(!turn.started)turn.started=true;
      const duration=moving?GREETING_CANCEL_SECONDS:TURN_SECONDS;
      turn.progress=Math.abs(turn.facing)<.05?0:Math.max(0,turn.progress-dt/duration);
      if(turn.progress===0&&!turn.gesture.active)manualGesture=null;
      return THREE.MathUtils.smoothstep(turn.progress,0,1)*turn.facing;
    }
    turn.facing+=wrap(target-turn.facing)*(1-Math.exp(-6*dt));
    return THREE.MathUtils.smoothstep(turn.progress,0,1)*turn.facing;
  }
  let selectWave=false;
  const canPlayGesture=()=>!backpackAction?.active&&!manualGesture&&!manualIdle&&!sit.active&&!greeting.active&&lastSpeed<.05;
  const canPlayGestureMoving=()=>!backpackAction?.active&&!manualGesture&&!manualIdle&&!sit.active&&!greeting.active;
  const startExternal=action=>queueGesture(action==='thumbs-up'?thumbsUp:sleepy);
  function playAction(action){
    if(!canPlayGesture())return false;
    if(action==='thumbs-up'||action==='sleepy'){
      greeting.start(action);
      startExternal(action);
    }else{
      manualIdle=action;
    }
    return true;
  }
  root.add(visual);
  reset();
  return {
    rig,
    get backpackWorn(){return backpackAction?.worn??false;},
    get backpackBusy(){return backpackAction?.active??false;},
    get canRemoveBackpack(){return Boolean(backpackAction?.worn&&canPlayGesture());},
    get canWearBackpack(){return Boolean(backpackAction&&!backpackAction.worn&&canPlayGesture());},
    get hasBackpack(){return Boolean(backpackAction);},
    setBackpackWorn(worn){if(!backpackAction)return false;backpackAction.setWorn(worn);return true;},
    // `whileMoving` (spec 0106): deliveries start and finish the gesture while she walks; only a sit, a greeting or another gesture blocks it.
    removeBackpack(options){return (options?.whileMoving?Boolean(backpackAction?.worn&&canPlayGestureMoving()):this.canRemoveBackpack)&&backpackAction.start(false,options);},
    wearBackpack(options){return (options?.whileMoving?Boolean(backpackAction&&!backpackAction.worn&&canPlayGestureMoving()):this.canWearBackpack)&&backpackAction.start(true,options);},
    reviewBlink(amount){
      if(!blink)return;
      if(amount===null)blink.reset();
      else if(Number.isFinite(amount))blink.override=THREE.MathUtils.clamp(amount,0,1);
      else blink.trigger();
    },
    get canPlayThumbsUp(){return Boolean(thumbsUp&&canPlayGesture());},
    playThumbsUp(){return this.canPlayThumbsUp&&playAction('thumbs-up');},
    get thumbsUpTime(){return manualGesture?.gesture===thumbsUp&&manualGesture?thumbsUp.time??0:null;},
    // Spec 0065: chosen on the selection screen, she waves; confirming is a thumbs up.
    playSelect(){
      if(!playAction('greet'))return false;
      selectWave=true;
      return true;
    },
    endSelect(){selectWave=false;},
    get selectPose(){return selectWave&&(manualIdle==='greet'||greeting.phase==='greeting');},
    playConfirm(){return this.playThumbsUp();},
    get canPlayIdleAction(){return canPlayGesture();},
    playWave(){return playAction('greet');},
    playSit(){return playAction('sit');},
    get sitPhase(){return sit.phase;},
    get canPlaySit(){return canPlayGesture();},
    get canPlaySleepy(){return Boolean(sleepy&&canPlayGesture());},
    playSleepy(){return this.canPlaySleepy&&playAction('sleepy');},
    get sleepyTime(){return manualGesture?.gesture===sleepy&&manualGesture?sleepy.time??0:null;},
    reset() {sit.reset();rig?.reset();rig?.setSupport(false);for(const skin of wristSupport)skin.update(0);reset();greeting.reset();selectWave=false;visual.rotation.y=Math.PI;setSmile(smile,0);},
    advanceSit(dt,moving){return sit.advance(dt,moving);},
    update(dt,speed,{terrain,sprinting=false,multiplier=1,quality='high',castShadow=false,discontinuity=false,still=false,faceYaw=root.rotation.y,footwork=true,walkRate=0,reverse=false}={}) {
      backpackAction?.restore();
      const actualSpeed = speed*multiplier;
      backpackAction?.step(dt);
      const teleportDistance = Math.max(6,actualSpeed*dt+2);
      const teleported=initialized&&root.position.distanceToSquared(previous)>teleportDistance**2;
      if(teleported){
        sit.reset();
        greeting.reset();
      }
      if(discontinuity||teleported)reset();
      lastSpeed=actualSpeed;
      for(const gesture of gestures){
        gesture.restore();
        gesture.step(dt,actualSpeed>=.05);
      }
      const manualYaw=advanceManualGesture(dt,actualSpeed>=.05,faceYaw);
      const delta = initialized ? root.rotation.y-heading : 0;
      heading=root.rotation.y;
      previous.copy(root.position);
      initialized=true;
      // Idle greeting: the body turns toward `faceYaw` through the visual group,
      // so the heading the controllers own is never touched.
      const requested=manualIdle;
      manualIdle=null;
      const startRequested=requested&&actualSpeed<.05;
      const pose = greeting.update(dt,still&&!startRequested,sit.phase,Boolean(manualGesture)||Boolean(backpackAction?.active),startExternal);
      if(startRequested){
        greeting.start(requested);
        // Already facing the camera there: skip the turn and raise the hand at once.
        if(selectWave&&requested==='greet'){greeting.time=GREETING_RAISE_AT;facing=0;}
      }
      sit.setSeated(greeting.wantsSeated);
      rig?.setSupport(sit.active);
      if(blink)rig.setBlink(Math.max(blink.step(dt),sleepy?.eyeClosure??0));
      if (greeting.active) {
        if (greeting.phase==='greeting' && greeting.time===0) facing = wrap(faceYaw-root.rotation.y);
        else facing += wrap(faceYaw-root.rotation.y-facing)*(1-Math.exp(-6*dt));
      }
      const bodyTurn=pose.turn*facing+manualYaw;
      visual.rotation.y = Math.PI+bodyTurn;
      const next = sit.active?'Idle':selectClip(active,elapsed,speed,sprinting,multiplier,Math.atan2(Math.sin(delta),Math.cos(delta)));
      play(next, strideSpeeds[next] ? .10 : .18);
      const action = actions.get(active);
      const strideSpeed = strideSpeeds[active]*scale;
      // The selection screen sets the cadence itself; backwards is the walk played in reverse.
      rate = walkRate&&active==='Walk' ? (reverse?-walkRate:walkRate) : playbackRate(active,actualSpeed);
      const sitPoseReady=sit.active&&elapsed>=.18&&!greeting.active;
      action.setEffectiveTimeScale(sitPoseReady?0:rate);
      elapsed+=dt;
      time+=dt;
      gesture.restore();
      sit.restore();
      mixer.update(dt);
      sizeHead();
      root.updateWorldMatrix(true,true);
      if (greeting.active) {
        gesture.apply(pose,root.rotation.y+pose.turn*facing);
        setSmile(smile,pose.smile);
      } else if (smile.visible) setSmile(smile,0);
      for(const gesture of gestures)gesture.apply();
      backpackAction?.apply();
      // At traversal speeds far beyond the calibrated clip stride, horizontal
      // locks release sooner. Vertical IK remains planted to the sampled grade.
      const lockStrength = strideSpeed ? .5*Math.min(1,strideSpeed/Math.max(actualSpeed,.001)) : 0;
      // While the body turns on the spot the feet take real steps (turnSteps),
      // so the ordinary foot lock hands over to them and back.
      const footWeight = sit.active||!footwork?0:(quality==='low'?0:quality==='balanced'?.65:.82)*(1-turnSteps.weight);
      // The sprint's short contact needs less IK influence so it can release
      // into the authored lift without an abrupt adjustment at the seam.
      feet.update(dt,root,terrain,active,action.time/action.getClip().duration,
        active==='Sprint'?footWeight*.45:footWeight,lockStrength);
      turnSteps.update(dt,root,terrain,footwork&&!sit.active&&(greeting.active||Boolean(manualGesture))&&speed<.1,root.rotation.y+bodyTurn);
      if(sitPoseReady)sit.apply(root,terrain);
      for(const skin of wristSupport)skin.update(sit.skinSupportWeight,thumbsUp?.wristWeight??0);
      springs.update(dt,time,quality,root.position);
      const nextShadow = castShadow && quality!=='low';
      if (nextShadow!==shadows) {
        shadows=nextShadow;
        for (const mesh of shadowMeshes) mesh.castShadow=shadows;
      }
    },
    // Spec 0120: where she is in her walk. A foot lands each time `phase` passes 0 and .5 (as in foot-ik.js); `rate`: cycles per second.
    get stride(){
      if(!(active in strideSpeeds)||lastSpeed<.1||sit.active)return null;
      const action=actions.get(active),duration=action.getClip().duration;
      return {phase:action.time/duration,rate:rate/duration};
    },
    diagnostics() {return {backpack:backpackAction?.snapshot()??null,state:active,rate,bodyYaw:wrap(root.rotation.y+visual.rotation.y-Math.PI),footLocks:feet.locks,resets,triangles,scale,atlas:atlasReport,greeting:greeting.active?greeting.phase:'waiting',greetingCount:greeting.count,idleAction:greeting.phase,idleNext:greeting.next,lastIdleAction:greeting.lastAction,turnSteps:turnSteps.steps,sitting:sit.phase,sitSupport:sit.supportDiagnostics(),sitLap:sit.lapClearance,wristVolumeScale:wristSupport[0]?.midpointScale??1};},
  };
}
