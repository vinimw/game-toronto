import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {assetUrl} from './asset-url.js';

let sourcePromise;
async function prepareSource(){
  const gltf=await new GLTFLoader().loadAsync(assetUrl('assets/animals/coyote-rig.glb'));
  const mixer=new THREE.AnimationMixer(gltf.scene);
  const actions=Object.fromEntries(gltf.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  const meshes=[];
  gltf.scene.traverse(object=>{
    if(object.isMesh){object.castShadow=true;object.receiveShadow=true;meshes.push(object);}
  });
  // Sample the deformed silhouette once, rather than skinning all vertices
  // again on every game frame just to find the soles.
  const floorSamples={};
  for(const [name,action] of Object.entries(actions)){
    const samples=[];action.reset().play();
    for(let i=0;i<=32;i++){
      action.time=action.getClip().duration*i/32;mixer.update(0);
      gltf.scene.updateMatrixWorld(true);
      let bottom=Infinity;
      for(const mesh of meshes){
        if(mesh.isSkinnedMesh)mesh.computeBoundingBox();
        else mesh.geometry.computeBoundingBox();
        const bounds=(mesh.isSkinnedMesh?mesh.boundingBox:mesh.geometry.boundingBox).clone().applyMatrix4(mesh.matrixWorld);
        bottom=Math.min(bottom,bounds.min.y);
      }
      samples.push(-bottom+.012);
    }
    floorSamples[name]=samples;action.stop();
  }
  mixer.stopAllAction();
  return {gltf,floorSamples};
}

export async function createCoyoteDemo(scene,origin,ground,options={}){
  sourcePromise??=prepareSource().catch(error=>{sourcePromise=null;throw error;});
  const {gltf,floorSamples}=await sourcePromise;
  const model=cloneSkeleton(gltf.scene);
  const fading=[];
  if(options.fading)model.traverse(object=>{if(object.isMesh){
    const clone=material=>{const copy=material.clone();fading.push(copy);return copy;};
    object.material=Array.isArray(object.material)?object.material.map(clone):clone(object.material);
  }});
  const root=new THREE.Group();root.name=options.name??'coyote-animation-demo';
  root.add(model);scene.add(root);
  const mixer=new THREE.AnimationMixer(model);
  const actions=Object.fromEntries(gltf.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.65,1.15),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 point; void main(){ point=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:'varying vec2 point; void main(){ float a=max(0.0,1.0-dot(point,point)); gl_FragColor=vec4(.12,.14,.10,a*a*.24); }',
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;root.add(shadow);
  const straight=options.straight??5.4,turnRadius=options.turnRadius??.85,arc=Math.PI*turnRadius;
  const loopLength=2*(straight+arc);
  let phase=0,distance=(options.progress??0)*loopLength,speed=.8,current=null;
  const angle=options.angle??0,cos=Math.cos(angle),sin=Math.sin(angle);
  const label=document.createElement('div');
  label.style.cssText='position:absolute;left:50%;bottom:70px;transform:translateX(-50%);background:#fff8e6e8;padding:10px 16px;border-radius:10px;color:#28483c;font:13px system-ui;z-index:4;pointer-events:none';
  if(options.label!==false)document.getElementById('app').append(label);
  return {
    root,
    update(dt,pose=null){
      phase+=dt;
      const running=pose?Boolean(pose.run&&pose.speed>.1):!options.walkOnly&&Math.floor(phase/8)%2===1;
      const segment=distance%loopLength;
      const firstTurn=segment>=straight&&segment<straight+arc;
      const secondTurn=segment>=2*straight+arc;
      const turning=firstTurn||secondTurn;
      const untilTurn=segment<straight?straight-segment:
        segment<2*straight+arc?2*straight+arc-segment:0;
      const turnBlend=turning?1:1-THREE.MathUtils.smoothstep(untilTurn,0,1.25);
      const runningStride=running&&(pose||turnBlend<.35);
      const targetSpeed=THREE.MathUtils.lerp(running?2.35:.8,.65,turnBlend);
      speed=pose?pose.speed:THREE.MathUtils.damp(speed,targetSpeed,4,dt);
      const action=runningStride?actions.Run:actions.Walk;
      if(action!==current){
        current?.fadeOut(.4);action?.reset().fadeIn(.4).play();current=action;
      }
      mixer.timeScale=pose?1:THREE.MathUtils.clamp(speed/(runningStride?2.35:.8),.65,1.2);
      // Keep fades advancing while a stopped animal settles into the planted Walk pose.
      for(const [name,action] of Object.entries(actions))action.setEffectiveTimeScale(pose?THREE.MathUtils.clamp(speed/(name==='Run'?2.35:.8),0,2.1):1);
      if(!pose)distance=(distance+speed*dt)%loopLength;
      const d=distance;
      let x,z,yaw;
      if(d<straight){
        x=-straight/2+d;z=-turnRadius;yaw=Math.PI/2;
      }else if(d<straight+arc){
        const angle=(d-straight)/turnRadius;
        x=straight/2+turnRadius*Math.sin(angle);
        z=-turnRadius*Math.cos(angle);yaw=Math.PI/2-angle;
      }else if(d<2*straight+arc){
        x=straight/2-(d-straight-arc);z=turnRadius;yaw=-Math.PI/2;
      }else{
        const angle=(d-2*straight-arc)/turnRadius;
        x=-straight/2-turnRadius*Math.sin(angle);
        z=turnRadius*Math.cos(angle);yaw=-Math.PI/2-angle;
      }
      const localX=x,localZ=z;
      x=origin.x+localX*cos+localZ*sin;
      z=origin.z+(options.offsetZ??-3)-localX*sin+localZ*cos;
      if(pose){x=pose.x;z=pose.z;}
      root.position.set(x,ground(x,z),z);
      root.rotation.y=pose?pose.yaw:yaw+angle;
      const opacity=pose?.opacity??1;root.visible=opacity>0;
      for(const material of fading){const transparent=opacity<1;if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}material.opacity=opacity;}
      shadow.visible=opacity>.15;
      if(pose&&speed<.05&&current)current.time=0;
      mixer.update(dt);
      let lift=0,totalWeight=0;
      for(const [name,action] of Object.entries(actions)){
        const weight=action.getEffectiveWeight();
        if(!action.isRunning()||weight<=0)continue;
        const sample=(action.time/action.getClip().duration%1)*32;
        const index=Math.floor(sample),values=floorSamples[name];
        lift+=THREE.MathUtils.lerp(values[index],values[index+1],sample-index)*weight;
        totalWeight+=weight;
      }
      model.position.y=totalWeight?lift/totalWeight:0;
      label.textContent=runningStride?'Coyote · Run':'Coyote · Walk';
    },
  };
}
