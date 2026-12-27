import * as THREE from 'three';
import {loadApprovedAvatar, prepareApprovedAvatar} from './approved-character/avatar.js';

const material=color=>new THREE.MeshStandardMaterial({color,roughness:.88});
const sphere=new THREE.SphereGeometry(1,16,12);

function shape(parent,geometry,mat,position,scale=[1,1,1]){
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

function joint(parent,x,y,z=0){
  const bone=new THREE.Bone();
  bone.position.set(x,y,z);
  parent.add(bone);
  return bone;
}

// Ring profiles give the cloth and sleeves a fitted, continuous silhouette.
function profile(rings,depth){
  const geometry=new THREE.LatheGeometry(rings.map(([y,r])=>new THREE.Vector2(r,y)),24);
  geometry.scale(1,1,depth);
  return geometry;
}

const thigh=.375,shin=.365;
const sole=.075;

function solveLeg(leg,hipHeight,footY,forward){
  const down=Math.max(.2,hipHeight-footY-sole);
  const length=Math.min(Math.hypot(down,forward),thigh+shin-.0001);
  const knee=Math.PI-Math.acos(THREE.MathUtils.clamp((thigh*thigh+shin*shin-length*length)/(2*thigh*shin),-1,1));
  const hip=Math.atan2(forward,down)+Math.acos(THREE.MathUtils.clamp((thigh*thigh+length*length-shin*shin)/(2*thigh*length),-1,1));
  leg.hip.rotation.x=hip;
  leg.knee.rotation.x=-knee;
  leg.ankle.rotation.x=knee-hip;
}

export function createCharacter(scene,{load=typeof window==='undefined'?null:loadApprovedAvatar,prepare=prepareApprovedAvatar,greeting}={}){
  const root=new THREE.Group();
  root.name='character-v2';
  scene.add(root);
  const skin=material(0xf0bb9d),hair=material(0x211e27),cloth=material(0xf3ecdd),red=material(0xa63145),shoe=material(0x302832);
  const torso=joint(root,0,.81);
  shape(torso,profile([[0,.21],[.045,.24],[.20,.213],[.37,.25],[.55,.30],[.65,.28],[.71,.155],[.72,.115]],.65),cloth,[0,0,0]);
  const skirtGeometry=profile([[-.40,.35],[-.29,.318],[-.14,.274],[0,.224],[.035,.223]],.77);
  const clothStride=skirtGeometry.clone();
  const strideVertices=clothStride.getAttribute('position');
  for(let i=0;i<strideVertices.count;i++){
    const y=strideVertices.getY(i),z=strideVertices.getZ(i);
    const hem=THREE.MathUtils.smoothstep(-y,.055,.39);
    const forward=THREE.MathUtils.smoothstep(-z,0,.24);
    strideVertices.setZ(i,z-.27*hem*forward);
  }
  clothStride.computeVertexNormals();
  skirtGeometry.morphAttributes.position=[strideVertices.clone()];
  skirtGeometry.morphAttributes.normal=[clothStride.getAttribute('normal').clone()];
  clothStride.dispose();
  const skirt=shape(torso,skirtGeometry,red,[0,0,0]);
  skirt.material.side=THREE.DoubleSide;
  const neck=joint(torso,0,.70);
  shape(neck,sphere,skin,[0,.045,0],[.105,.15,.105]);
  shape(neck,sphere,skin,[0,.305,-.015],[.197,.245,.178]);
  shape(neck,sphere,skin,[0,.242,-.085],[.15,.139,.13]);
  shape(neck,sphere,hair,[0,.38,.02],[.211,.204,.184]);
  shape(neck,sphere,hair,[0,.285,.121],[.185,.228,.12]);
  shape(neck,sphere,hair,[0,.267,.251],[.116,.135,.106]);
  for(const side of [-1,1]){
    shape(neck,sphere,skin,[side*.18,.297,.001],[.032,.064,.036]);
    shape(neck,sphere,hair,[side*.164,.368,-.066],[.055,.141,.097]).rotation.z=side*.18;
  }

  const arms=[],legs=[];
  const sleeve=profile([[-.29,.058],[-.18,.071],[-.045,.087],[.015,.09],[.085,.02]],.94);
  const upperLeg=profile([[-.375,.061],[-.31,.074],[-.13,.093],[0,.091]],.96);
  const lowerLeg=profile([[-.365,.045],[-.29,.051],[-.14,.073],[0,.061]],.97);
  for(const side of [-1,1]){
    const shoulder=joint(torso,side*.27,.58),elbow=joint(shoulder,0,-.285);
    shape(shoulder,sleeve,cloth,[0,0,0]);
    shape(elbow,sphere,skin,[0,-.115,0],[.05,.157,.05]);
    shape(elbow,sphere,skin,[0,-.258,-.011],[.052,.073,.036]);
    arms.push({shoulder,elbow,side});
    const hip=joint(root,side*.126,.81),knee=joint(hip,0,-thigh),ankle=joint(knee,0,-shin);
    shape(hip,upperLeg,skin,[0,0,0]);
    shape(knee,lowerLeg,skin,[0,0,0]);
    shape(knee,sphere,skin,[0,0,0],[.062,.068,.063]);
    shape(ankle,sphere,shoe,[0,-.015,-.065],[.069,.060,.15]);
    legs.push({hip,knee,ankle,side});
  }

  const shadowMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:.19}},
    vertexShader:'varying vec2 point; void main(){ point=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:'varying vec2 point; uniform float strength; void main(){ float a=max(0.0,1.0-dot(point,point)); gl_FragColor=vec4(.19,.21,.15,a*a*strength); }',
  });
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.45,.87),shadowMaterial);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.042;
  root.add(shadow);
  let approved,loadError=null;
  // A failed download leaves the procedural avatar and records why, so the
  // loading screen can offer a retry instead of failing silently.
  const attach=source=>Promise.resolve().then(source).then(asset=>{
    approved=prepare(asset,root,{greeting});
    for(const child of root.children) if(child.isBone) child.visible=false;
    loadError=null;
    return true;
  }).catch(error=>{
    loadError=error;
    console.warn('Could not load the approved avatar',error);
    return false;
  });
  let ready=load ? attach(load) : Promise.resolve(false);
  let phase=0,cadenceNow=0,time=0,gait=0,running=0,turn=0,lastYaw=null;
  const ease=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
  const sample=new THREE.Vector3(),normal=new THREE.Vector3(),planeNormal=new THREE.Vector3(0,0,1);
  return {
    root,
    get ready(){return ready;},
    get rig(){return approved?.rig??null;},
    reviewBlink(amount){approved?.reviewBlink(amount);},
    get actions(){return approved?.actions??[];},
    canPlayAction(id){return approved?.canPlayAction?.(id)??false;},
    playAction(id){return approved?.playAction?.(id)??false;},
    toggleHoldRun(){return approved?.toggleHoldRun?.()??false;},
    reviewRunAt(time){return approved?.reviewRunAt?.(time)??null;},
    reviewLayers(layers){return approved?.reviewLayers?.(layers)??null;},
    reviewActionAt(id,time){return approved?.reviewActionAt?.(id,time)??null;},
    get backpackWorn(){return approved?.backpackWorn??false;},
    get backpackBusy(){return approved?.backpackBusy??false;},
    get canRemoveBackpack(){return approved?.canRemoveBackpack??false;},
    get canWearBackpack(){return approved?.canWearBackpack??false;},
    get hasBackpack(){return approved?.hasBackpack??false;},
    setBackpackWorn(worn){return approved?.setBackpackWorn?.(worn)??false;},
    removeBackpack(options){return approved?.removeBackpack?.(options)??false;},
    wearBackpack(options){return approved?.wearBackpack?.(options)??false;},
    get canPlayThumbsUp(){return approved?.canPlayThumbsUp??false;},
    get thumbsUpTime(){return approved?.thumbsUpTime??null;},
    playThumbsUp(){return approved?.playThumbsUp()??false;},
    get canPlayIdleAction(){return approved?.canPlayIdleAction??false;},
    playWave(){return approved?.playWave()??false;},
    // Spec 0065: the gestures of the selection screen.
    playSelect(){return approved?.playSelect?.()??false;},
    endSelect(){approved?.endSelect?.();},
    get selectPose(){return approved?.selectPose??false;},
    playConfirm(){return approved?.playConfirm?.()??false;},
    playSit(){return approved?.playSit()??false;},
    // Spec 0186: standing, sitting, seated or rising (both characters sit on the grass).
    get sitPhase(){return approved?.sitPhase??'standing';},
    get canPlaySit(){return approved?.canPlaySit??approved?.canPlayIdleAction??false;},
    get canPlaySleepy(){return approved?.canPlaySleepy??false;},
    get sleepyTime(){return approved?.sleepyTime??null;},
    playSleepy(){return approved?.playSleepy()??false;},
    get loadError(){return loadError;},
    retryApproved(source=load){return ready=source?attach(source):Promise.resolve(false);},
    resetMotion(){approved?.reset();},
    advanceSit(dt,moving){return approved?.advanceSit(dt,moving)??false;},
    // Spec 0120: {phase, rate} of the walk, or null while standing. A foot lands when `phase` passes 0 and .5.
    get stride(){return approved?approved.stride??null:gait>.3?{phase,rate:cadenceNow}:null;},
    diagnostics(){return approved?.diagnostics()??{state:'fallback'};},
    update(dt,speed,options={}){
      const {terrain,castShadow=false,sprinting=false}=options;
      shadow.visible=!castShadow;
      if(terrain&&shadow.visible){
        const x=root.position.x,z=root.position.z;
        normal.set(-(terrain.at(x+.4,z)-terrain.at(x-.4,z))/.8,1,
          -(terrain.at(x,z+.4)-terrain.at(x,z-.4))/.8).normalize();
        normal.applyAxisAngle(THREE.Object3D.DEFAULT_UP,-root.rotation.y);
        shadow.quaternion.setFromUnitVectors(planeNormal,normal);
        shadow.position.y=.055;
      }
      if(approved){
        approved.update(dt,speed,options);
        return;
      }
      time+=dt;
      const headingDelta=lastYaw===null?0:Math.atan2(Math.sin(root.rotation.y-lastYaw),Math.cos(root.rotation.y-lastYaw));
      lastYaw=root.rotation.y;
      turn=ease(turn,THREE.MathUtils.clamp(headingDelta/Math.max(.001,dt),-2.5,2.5),10,dt);
      const pace=Math.max(0,Math.min(speed,9));
      gait=ease(gait,pace>.08?Math.min(1,pace/2):0,13,dt);
      running=ease(running,sprinting?THREE.MathUtils.smoothstep(pace,.25,4):0,9,dt);
      const cadence=(1.83+.47*running)*THREE.MathUtils.smoothstep(pace,0,5.1);
      cadenceNow=cadence;phase=(phase+dt*cadence)%1;
      const bounce=Math.cos(phase*Math.PI*4);
      const hipHeight=.81+gait*(-.031-.013*running-(.031+.019*running)*bounce);
      torso.position.y=hipHeight+.008*Math.sin(time*2.2);
      torso.rotation.set(-gait*(.10+.14*running),gait*(.11+.04*running)*Math.sin(phase*Math.PI*2),-.035*turn);
      neck.rotation.y=-.04*turn;
      skirt.morphTargetInfluences[0]=gait*(.78+.22*running);
      root.updateMatrixWorld(true);
      const stance=.50-.08*running;
      for(const [i,leg] of legs.entries()){
        const cycle=(phase+i*.5)%1;
        const grounded=cycle<stance;
        const progress=grounded?cycle/stance:(cycle-stance)/(1-stance);
        const stride=.20+.075*running;
        const forward=(grounded?1-2*progress:-Math.cos(Math.PI*progress))*stride*gait;
        const lift=grounded?0:Math.sin(progress*Math.PI)**1.5*(.11+.065*running)*gait;
        sample.set(leg.side*.126,0,-forward).applyMatrix4(root.matrixWorld);
        const elevation=terrain?THREE.MathUtils.clamp(terrain.at(sample.x,sample.z)-root.position.y,-.09,.15):0;
        leg.hip.position.y=hipHeight;
        solveLeg(leg,hipHeight,elevation+lift,forward);
        const {shoulder,elbow,side}=arms[i];
        const armSwing=Math.sin((cycle-stance*.5)*Math.PI*2+Math.PI/2);
        shoulder.rotation.x=-armSwing*gait*(.43+.39*running);
        shoulder.rotation.z=side*(.09+.045*gait);
        elbow.rotation.x=.14+gait*(.37+.52*running)+Math.max(0,shoulder.rotation.x)*.28;
      }
    },
  };
}
