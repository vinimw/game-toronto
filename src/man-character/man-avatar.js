import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {assetUrl} from '../asset-url.js';
import {assets} from '../asset-fetch.js';
import {attachBackpack,loadBackpack} from '../approved-character/backpack.js';
import {fitMaleBackpack} from './backpack-fit.js';
import {BackpackAction} from '../approved-character/backpack-action.js';
import {addArmholeCaps} from './armpit-caps.js';
import {cleanAvatarAtlas} from '../approved-character/atlas-seams.js';
import {
  ACTION_FADE,CONFIRM_FROM,CONFIRM_RATE,HIPS,HOLD_FROM,HOLD_RATE,HOLD_TO,IDLE_RATE,IDLE_SOURCE,MAN_HEIGHT,GAME_STRIDE,RUN_CLIP,WALK_RATES,idleClip,clipTravelSpeed,dampenSwing,symmetrizeGait,manActions,runPlaybackRate,stripRootMotion,
} from './man-animation.js';
import {walkClip} from './man-walk.js';
import {sitClip} from './man-sit.js'; // spec 0186

export const manAvatarAsset='assets/characters/man.glb';

// The inside of the shell (back faces, seen through the armholes and the hem) gets the
// front's lighting with a flipped normal and looks brighter than the shirt. Real fabric
// is in shadow there: darken back faces. `insideAdd` is a review aid (tint the inside).
export const INSIDE_SHADE=.45;
// Above INSIDE_SKIN_FROM (bind-pose height, model of 1 unit) the inside shows through the armholes
// and the shoulders: paint it the shadowed skin of the torso. Below, near the hem, it stays shirt.
export const INSIDE_SKIN_FROM=.55;
// The inner side of the shirt near the armhole, lit as if facing out (radial normal), slightly darker.
export const INSIDE_FABRIC=.75;
const insideUniforms={insideShade:{value:INSIDE_SHADE},insideAdd:{value:new THREE.Color(0,0,0)},insideDebug:{value:0},
  insideSkin:{value:new THREE.Color(0xa9785a)},insideSkinFrom:{value:INSIDE_SKIN_FROM},insideAxisZ:{value:0},insideAsShirt:{value:1}};
// Skin tone of the inside faces (above INSIDE_SKIN_FROM, when not drawn as fabric), caps and lining.
function setInsideTone(color) {
  insideUniforms.insideSkin.value.copy(color);
}
function shadeInside(material) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.insideShade=insideUniforms.insideShade;
    shader.uniforms.insideAdd=insideUniforms.insideAdd;
    shader.uniforms.insideDebug=insideUniforms.insideDebug;
    shader.uniforms.insideSkin=insideUniforms.insideSkin;
    shader.uniforms.insideSkinFrom=insideUniforms.insideSkinFrom;
    shader.uniforms.insideAxisZ=insideUniforms.insideAxisZ;
    shader.uniforms.insideAsShirt=insideUniforms.insideAsShirt;
    // Inside faces get a radial (away from the torso axis) normal, skinned like the body's.
    shader.vertexShader='uniform float insideAxisZ;\nvarying float vManHeight;\nvarying vec3 vRadialNormal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n\tvManHeight=position.y;')
      .replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\n\tvec3 radial=normalize(vec3(position.x,0.,position.z-insideAxisZ)+vec3(0.,1e-4,0.));\n\t#ifdef USE_SKINNING\n\tradial=(skinMatrix*vec4(radial,0.)).xyz;\n\t#endif\n\tvRadialNormal=normalMatrix*radial;');
    shader.fragmentShader='uniform float insideShade;\nuniform vec3 insideAdd;\nuniform float insideDebug;\nuniform vec3 insideSkin;\nuniform float insideSkinFrom;\nvarying float vManHeight;\nvarying vec3 vRadialNormal;\nuniform float insideAsShirt;\n#define INSIDE_FABRIC '+INSIDE_FABRIC.toFixed(3)+'\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n\tif (!gl_FrontFacing) diffuseColor.rgb=(vManHeight>insideSkinFrom?(insideAsShirt>.5?diffuseColor.rgb*INSIDE_FABRIC:insideSkin):diffuseColor.rgb*insideShade)+insideAdd;')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n\tif (!gl_FrontFacing && vManHeight>insideSkinFrom) normal=normalize(vRadialNormal);')
      .replace('#include <dithering_fragment>','#include <dithering_fragment>\n\tif (insideDebug>.5 && !gl_FrontFacing) gl_FragColor=vManHeight>insideSkinFrom?vec4(0.,0.,1.,1.):vec4(0.,1.,0.,1.);');
  };
  material.customProgramCacheKey=()=>'man-inside-shade';
  material.needsUpdate=true;
}

let asset;
export function loadManAvatar({onBytes,onDecode,signal}={}) {
  return asset ??= Promise.all([
    assets.load(manAvatarAsset,{onBytes,signal})
      .then(bytes=>{onDecode?.();return new GLTFLoader().parseAsync(bytes,assetUrl('assets/characters/'));}),
    loadBackpack({onBytes,signal}),
  ]).then(([gltf,backpack])=>({...gltf,backpack}))
    .then(async gltf=>{
      // Same fragmented atlas as the approved character (spec 0014).
      await cleanAvatarAtlas(gltf).catch(()=>null);
      return gltf;
    })
    .catch(error=>{asset=undefined;throw error;});
}

// Spec 0065: drop the cached file of a character that was not chosen.
export function releaseManAvatar(){asset=undefined;}

const none=()=>false;

export function prepareManAvatar({scene,animations,backpack}, root, {height:targetHeight=MAN_HEIGHT,headScale=1,groundOffset=0}={}) {
  const model=clone(scene);
  const meshes=[];
  let hips=null;
  model.traverse(object=>{
    if (object.isSkinnedMesh) meshes.push(object);
    if (object.isBone && object.name===HIPS) hips=object;
  });
  if (!meshes.length || !hips) throw new Error('Man avatar has no skinned mesh or hips');
  const bounds=new THREE.Box3().setFromObject(model);
  const height=bounds.max.y-bounds.min.y;
  if (!Number.isFinite(height) || height<.25 || height>4) throw new Error('Invalid man avatar bounds');
  const scale=targetHeight/height;
  const visual=new THREE.Group();
  visual.name='man-avatar';
  // The model faces +Z; the game's forward is -Z, so turn it around (as the approved avatar does).
  visual.rotation.y=Math.PI;
  visual.position.y=groundOffset;
  visual.scale.setScalar(scale);
  model.position.y=-bounds.min.y;
  visual.add(model);
  const accessory=backpack?attachBackpack(model,model.getObjectByName('mixamorigSpine2'),backpack,
    {name:'man-backpack',scale:.30,position:[0,.55,-.12]}):null;
  if(accessory)fitMaleBackpack(accessory);
  const actionBones=new Map(['Left','Right'].flatMap((side,i)=>['Arm','ForeArm','Hand'].map((part,j)=>
    [['UpperArm','Forearm','Hand'][j]+'.'+['L','R'][i],model.getObjectByName('mixamorig'+side+part)])));
  const backpackAction=accessory?new BackpackAction(accessory,actionBones,visual,{gripX:.105,gripY:.74,gripZ:.025,bendX:.3,bendY:-1,bendZ:.35,followHandle:true}):null;
  const shadowMeshes=[...meshes];
  accessory?.traverse(o=>{if(o.isMesh)shadowMeshes.push(o);});
  let triangles=0;
  for (const mesh of meshes) {
    mesh.frustumCulled=false;
    // The Tripo shell is open at the armholes: with the arms raised the inside shows through. Draw both faces.
    for (const material of [mesh.material].flat()) {
      material.side=THREE.DoubleSide;
      shadeInside(material);
    }
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
  }

  // Close the open armholes so raised arms do not show the hollow body (spec 0064).
  const capped=meshes.map(mesh=>addArmholeCaps(mesh)).filter(Boolean);
  for (const cap of capped) meshes.push(cap.mesh);
  if (capped[0]?.tone) setInsideTone(capped[0].tone);
  insideUniforms.insideAxisZ.value=capped[0]?.axisZ??0;
  const rest=hips.position.clone();
  // Spec 0065: the head is resized on its bone, again after every mixer update.
  const head=model.getObjectByName(HIPS.replace('Hips','Head'));
  const headRest=head?.scale.clone();
  const sizeHead=()=>head?.scale.copy(headRest).multiplyScalar(headScale);
  const mixer=new THREE.AnimationMixer(model);
  const byName=new Map(animations.map(clip=>[clip.name,clip]));
  const runSource=byName.get(RUN_CLIP);
  if (!runSource) throw new Error('Man avatar missing clip '+RUN_CLIP);
  const naturalSpeed=clipTravelSpeed(runSource)*scale;
  // The source run limps and does not loop cleanly: make both strides mirror images (spec 0064).
  const run=mixer.clipAction(stripRootMotion(dampenSwing(symmetrizeGait(runSource,model)),rest));
  const actions=new Map();
  for (const {id,clip} of manActions) {
    const source=byName.get(clip);
    if (!source) throw new Error('Man avatar missing clip '+clip);
    const action=mixer.clipAction(stripRootMotion(source,rest));
    action.setLoop(THREE.LoopOnce,1);
    action.clampWhenFinished=true;
    actions.set(id,action);
  }

  const idleSource=byName.get(IDLE_SOURCE);
  if (!idleSource) throw new Error('Man avatar missing clip '+IDLE_SOURCE);
  const idle=mixer.clipAction(stripRootMotion(idleClip(idleSource),rest));
  idle.setLoop(THREE.LoopPingPong,Infinity);
  // Spec 0066: the walk is laid over the standing pose of that stance.
  const probe=clone(scene);
  const stance=new THREE.AnimationMixer(probe);
  stance.clipAction(idle.getClip()).play();
  stance.update(0);
  const walk=mixer.clipAction(walkClip(probe));
  // A second probe: building a clip leaves the first one posed.
  const gameProbe=clone(scene);
  const gameStance=new THREE.AnimationMixer(gameProbe);
  gameStance.clipAction(idle.getClip()).play();
  gameStance.update(0);
  const stroll=mixer.clipAction(walkClip(gameProbe,{stride:GAME_STRIDE,name:'stroll'}));
  const strollSpeed=stroll.getClip().userData.speed*scale;
  // Spec 0186: he sits on the grass (man-sit.js). The clip goes forward to sit down and backwards to stand up.
  const sitProbe=clone(scene);
  const sitStance=new THREE.AnimationMixer(sitProbe);
  sitStance.clipAction(idle.getClip()).play();
  sitStance.update(0);
  const sitAction=mixer.clipAction(sitClip(sitProbe));
  sitAction.setLoop(THREE.LoopOnce,1);
  sitAction.clampWhenFinished=true;
  let seat='standing'; // standing, sitting, seated or rising, like the approved character's
  let idling=false;
  function setIdle(on,fade=.25) {
    if (on===idling) return;
    idling=on;
    if (!on) {idle.fadeOut(fade);return;}
    idle.reset().setEffectiveWeight(1).setEffectiveTimeScale(IDLE_RATE).play();
    if (fade) idle.fadeIn(fade);
  }

  const previous=new THREE.Vector3();
  let initialized=false,shadows=false,resets=0,rate=1,lastSpeed=0,holdRun=false;
  let gait=null,current=null,fading=false,state='Idle',frozen=null,holding=false;

  function stopAction(fade=.2) {
    if (!current) return;
    current.fadeOut(fade);
    current=null;
    fading=false;
    holding=false;
  }
  function reset() {
    backpackAction?.reset();
    resets++;
    mixer.stopAllAction();
    idling=false;
    setIdle(true,0);
    mixer.update(0);
    sizeHead();
    gait=null;
    current=null;
    fading=false;
    holding=false;
    seat='standing';
    state='Idle';
    lastSpeed=0;
    initialized=false;
  }
  const canPlayAction=()=>Boolean(!backpackAction?.active&&!holdRun&&!current && lastSpeed<.05);
  const canPlayBackpackMoving=()=>!backpackAction?.active&&!current;
  function playAction(id) {
    const action=actions.get(id);
    if (!action || !canPlayAction()) return false;
    gait?.fadeOut(.2);
    gait=null;
    setIdle(false);
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).fadeIn(.25).play();
    current=action;
    fading=false;
    state=id;
    return true;
  }
  root.add(visual);
  reset();
  return {
    rig:null,
    get backpackWorn(){return backpackAction?.worn??false;},
    get backpackBusy(){return backpackAction?.active??false;},
    get canRemoveBackpack(){return Boolean(backpackAction?.worn&&canPlayAction());},
    get canWearBackpack(){return Boolean(backpackAction&&!backpackAction.worn&&canPlayAction());},
    get hasBackpack(){return Boolean(backpackAction);},
    setBackpackWorn(worn){if(!backpackAction)return false;backpackAction.setWorn(worn);return true;},
    removeBackpack(options){return (options?.whileMoving?Boolean(backpackAction?.worn&&canPlayBackpackMoving()):this.canRemoveBackpack)&&backpackAction.start(false);},
    wearBackpack(options){return (options?.whileMoving?Boolean(backpackAction&&!backpackAction.worn&&canPlayBackpackMoving()):this.canWearBackpack)&&backpackAction.start(true);},
    actions:manActions,
    canPlayAction,
    playAction,
    // Spec 0064: review aid. Keeps the run clip playing without moving so it can be photographed.
    toggleHoldRun(){if(backpackAction?.active)return holdRun;holdRun=!holdRun;return holdRun;},
    // Review aid: hold the run clip at a fixed time (seconds) so the same pose can be compared; null resumes.
    reviewRunAt(time){
      frozen=Number.isFinite(time)?time:null;
      holdRun=frozen!==null;
      return {duration:run.getClip().duration,time:frozen};
    },
    // Review aid: hold one of the actions at a fixed time (seconds); null id returns to idle.
    reviewActionAt(id,time=0){
      frozen=null;
      holdRun=false;
      mixer.stopAllAction();
      idling=false;
      gait=null;
      current=null;
      state='Idle';
      const action=id?actions.get(id):null;
      if (!action) {setIdle(true,0);return null;}
      action.reset().setEffectiveWeight(1).play();
      action.time=time;
      action.setEffectiveTimeScale(0);
      current=action;
      state=id;
      return {duration:action.getClip().duration,time};
    },
    // Review aid: show or hide the armhole caps and the shirt lining.
    reviewLayers({caps,lining,tint,inside,debug,tone,asShirt}={}){
      if (asShirt!==undefined) insideUniforms.insideAsShirt.value=asShirt?1:0;
      const capMesh=visual.getObjectByName('armhole-caps'),liningMesh=visual.getObjectByName('shirt-lining');
      if (inside!==undefined) insideUniforms.insideAdd.value.set(inside??0x000000);
      if (tone!==undefined) {
        setInsideTone(new THREE.Color(tone));
        for (const mesh of [capMesh,liningMesh]) if (mesh) (mesh.userData.material??mesh.material).color.set(tone);
      }
      // debug: flat pure colours for leak counting (inside = green, caps and lining = red).
      if (debug!==undefined) {
        insideUniforms.insideDebug.value=debug?1:0;
        for (const name of ['armhole-caps','shirt-lining']) {
          const mesh=visual.getObjectByName(name);
          if (!mesh) continue;
          mesh.userData.material??=mesh.material;
          mesh.material=debug?new THREE.MeshBasicMaterial({color:0xff0000,toneMapped:false,side:THREE.DoubleSide}):mesh.userData.material;
        }
      }
      if (capMesh && caps!==undefined) capMesh.visible=caps;
      if (liningMesh && lining!==undefined) liningMesh.visible=lining;
      if (tint!==undefined) for (const mesh of [capMesh,liningMesh]) if (mesh) {
        mesh.userData.tone??=mesh.material.color.clone();
        mesh.material.color.copy(tint===null?mesh.userData.tone:new THREE.Color(tint));
        mesh.material.needsUpdate=true;
      }
      return {caps:capMesh?.visible??null,lining:liningMesh?.visible??null,insideSkin:insideUniforms.insideSkin.value.getHexString(),capTone:capMesh?.material.color?.getHexString()};
    },
    reviewBlink(){},
    // Spec 0065: on the selection screen he crosses his arms and keeps them crossed while chosen.
    playSelect(){
      if (!playAction('fold-arms')) return false;
      current.time=CONFIRM_FROM;
      current.setEffectiveTimeScale(CONFIRM_RATE);
      holding=true;
      return true;
    },
    endSelect(){if (holding) stopAction(.35);},
    get selectPose(){return holding;},
    // The arms are already crossed: confirming only holds the pose a moment.
    playConfirm(){return holding;},
    canPlayThumbsUp:false,thumbsUpTime:null,playThumbsUp:none,
    canPlayIdleAction:false,playWave:none,
    // Spec 0186: sitting down on the grass, and standing up again when he is asked to move (advanceSit).
    get canPlaySit(){return seat==='standing'&&canPlayAction();},
    get sitPhase(){return seat;},
    playSit(){
      if(!this.canPlaySit)return false;
      gait?.fadeOut(.2);
      gait=null;
      setIdle(false);
      sitAction.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).fadeIn(.3).play();
      current=sitAction;
      fading=false;
      state='sit';
      seat='sitting';
      return true;
    },
    canPlaySleepy:false,sleepyTime:null,playSleepy:none,
    reset,
    advanceSit(dt,moving){
      if(seat==='standing')return false;
      const end=sitAction.getClip().duration;
      if(seat==='sitting'&&sitAction.time>=end-.001)seat='seated';
      if(moving&&(seat==='sitting'||seat==='seated')){
        seat='rising';
        sitAction.paused=false;
        sitAction.setEffectiveTimeScale(-1.2);
      }
      if(seat==='rising'&&sitAction.time<=.03){
        sitAction.fadeOut(.25);
        current=null;
        seat='standing';
        state='Idle';
        return false;
      }
      return true;
    },
    update(dt,speed,{multiplier=1,castShadow=false,quality='high',discontinuity=false,sprinting=false,walkRate=0,reverse=false}={}) {
      backpackAction?.restore();
      const actualSpeed=speed*multiplier;
      backpackAction?.step(dt);
      const teleportDistance=Math.max(6,actualSpeed*dt+2);
      const teleported=initialized && root.position.distanceToSquared(previous)>teleportDistance**2;
      if (discontinuity || teleported) reset();
      initialized=true;
      previous.copy(root.position);
      lastSpeed=actualSpeed;
      const moving=actualSpeed>=.1 || holdRun;
      if (current && seat==='standing') {
        if (moving) stopAction(.25);
        else if (holding) {
          // Back and forth inside the part of the clip where the arms stay crossed.
          const forward=current.getEffectiveTimeScale()>0;
          if (forward && current.time>=HOLD_TO) current.setEffectiveTimeScale(-HOLD_RATE);
          else if (!forward && current.time<=HOLD_FROM) current.setEffectiveTimeScale(HOLD_RATE);
        }
        else if (!fading && current.time>=current.getClip().duration-ACTION_FADE) {
          current.fadeOut(ACTION_FADE);
          fading=true;
        }
        if (current && fading && current.time>=current.getClip().duration-.001) {
          current=null;
          fading=false;
          state='Idle';
        }
      }
      // The selection screen sets a walking rate; in the game Correr/Shift picks between walk and run.
      const next=current||!moving?null:walkRate?walk:sprinting||holdRun?run:stroll;
      if (!current) {
        if (next!==gait) {
          gait?.fadeOut(.2);
          next?.reset().setEffectiveWeight(1).fadeIn(.18).play();
          gait=next;
        }
        state=gait===run?'Run':gait?'Walk':'Idle';
      }
      rate=1;
      if (gait===walk) rate=reverse?-walkRate:walkRate;
      else if (gait===stroll) rate=THREE.MathUtils.clamp(actualSpeed/strollSpeed,...WALK_RATES);
      else if (gait && actualSpeed>=.1) rate=runPlaybackRate(actualSpeed,naturalSpeed);
      gait?.setEffectiveTimeScale(rate);
      if (gait===run && frozen!==null) {run.time=frozen;run.setEffectiveTimeScale(0);}
      setIdle(!gait && (!current || fading), current ? ACTION_FADE : .2);
      mixer.update(dt);
      sizeHead();
      root.updateWorldMatrix(true,true);
      backpackAction?.apply();
      const nextShadow=castShadow && quality!=='low';
      if (nextShadow!==shadows) {
        shadows=nextShadow;
        for (const mesh of shadowMeshes) mesh.castShadow=shadows;
      }
    },
    // Spec 0120: where he is in his walk (man-walk.js): a heel lands each time `phase` passes 0 and .5. `rate`: cycles per second.
    get stride(){
      if((gait!==stroll&&gait!==run)||lastSpeed<.1)return null;
      const {duration}=gait.getClip();
      if(gait===stroll)return {phase:stroll.time/duration,rate:rate/duration};
      return {phase:run.time/duration*2%1,rate:rate*2/duration}; // spec 0121: the run clip holds two cycles; its feet also land at 0 and .5
    },
    diagnostics() {return {backpack:backpackAction?.snapshot()??null,state,sitting:seat,model:'man',rate,resets,triangles,scale,holdRun};},
  };
}
