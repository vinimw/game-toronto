import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {assetUrl} from './asset-url.js';

export async function createCoyoteDemo(scene,origin,ground){
  const gltf=await new GLTFLoader().loadAsync(assetUrl('assets/animals/coyote-rig.glb'));
  const root=new THREE.Group();root.name='coyote-animation-demo';
  root.add(gltf.scene);scene.add(root);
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
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.65,1.15),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 point; void main(){ point=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:'varying vec2 point; void main(){ float a=max(0.0,1.0-dot(point,point)); gl_FragColor=vec4(.12,.14,.10,a*a*.24); }',
  }));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;root.add(shadow);
  const straight=5.4,turnRadius=.85,arc=Math.PI*turnRadius;
  const loopLength=2*(straight+arc);
  let phase=0,distance=0,speed=.8,current=null;
  const label=document.createElement('div');
  label.style.cssText='position:absolute;left:50%;bottom:70px;transform:translateX(-50%);background:#fff8e6e8;padding:10px 16px;border-radius:10px;color:#28483c;font:13px system-ui;z-index:4;pointer-events:none';
  document.getElementById('app').append(label);
  return {
    update(dt){
      phase+=dt;
      const running=Math.floor(phase/8)%2===1;
      const segment=distance%loopLength;
      const firstTurn=segment>=straight&&segment<straight+arc;
      const secondTurn=segment>=2*straight+arc;
      const turning=firstTurn||secondTurn;
      const untilTurn=segment<straight?straight-segment:
        segment<2*straight+arc?2*straight+arc-segment:0;
      const turnBlend=turning?1:1-THREE.MathUtils.smoothstep(untilTurn,0,1.25);
      const runningStride=running&&turnBlend<.35;
      const targetSpeed=THREE.MathUtils.lerp(running?2.35:.8,.65,turnBlend);
      speed=THREE.MathUtils.damp(speed,targetSpeed,4,dt);
      const action=runningStride?actions.Run:actions.Walk;
      if(action!==current){
        current?.fadeOut(.4);action?.reset().fadeIn(.4).play();current=action;
      }
      mixer.timeScale=THREE.MathUtils.clamp(speed/(runningStride?2.35:.8),.65,1.2);
      distance=(distance+speed*dt)%loopLength;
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
      x+=origin.x;z+=origin.z-3;
      root.position.set(x,ground(x,z),z);
      root.rotation.y=yaw;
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
      gltf.scene.position.y=totalWeight?lift/totalWeight:0;
      label.textContent=runningStride?'Coyote · Run':'Coyote · Walk';
    },
  };
}
