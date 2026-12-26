// Spec 0065: the 3D stage of the selection screen. Its own scene; the world is not loaded.
import * as THREE from 'three';
import {createBackdrop} from './selection-backdrop.js';
import {BACK_Z,CAMERA_HEIGHT,FOV,FRONT_SCALE,FRONT_Z,WALK_PACE,frameSelection} from './framing.js';

const ease=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));

function radialTexture(stops,size=256){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const g=canvas.getContext('2d'),gradient=g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  for(const [at,color] of stops)gradient.addColorStop(at,color);
  g.fillStyle=gradient;g.fillRect(0,0,size,size);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export async function createSelectionScene({mobile=false,calm=false}={}){
  const scene=new THREE.Scene();
  const backdrop=await createBackdrop(scene,innerWidth/innerHeight);
  const camera=new THREE.PerspectiveCamera(FOV,1,.1,80);
  const owned=[backdrop];
  const own=resource=>(owned.push(resource),resource);
  const plane=own(new THREE.PlaneGeometry(1,1));
  function flat(material,size,y){
    const mesh=new THREE.Mesh(plane,own(material));
    mesh.rotation.x=-Math.PI/2;mesh.scale.set(size,size,1);mesh.position.y=y;
    scene.add(mesh);return mesh;
  }
  // The pavement is in the background image; only the shadows are drawn on it.
  flat(new THREE.ShadowMaterial({color:0x14102a,opacity:.42,depthWrite:false}),10,0).receiveShadow=true;

  scene.add(new THREE.HemisphereLight(0xbfc6ee,0x4a3a3c,1.35));
  const key=new THREE.DirectionalLight(0xffe2bd,1.9);
  key.position.set(2.4,4.6,4);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(mobile?1024:2048);
  Object.assign(key.shadow.camera,{left:-2.6,right:2.6,top:3,bottom:-1,near:1,far:12});
  key.shadow.radius=4;key.shadow.bias=-.0004;key.shadow.normalBias=.02;
  scene.add(key);
  const rim=new THREE.DirectionalLight(0xff9f7a,1.5);
  rim.position.set(-2,2.6,-3.5);scene.add(rim);

  // One stand per character: its own light, a ring on the ground and a hit box for clicks and
  // touches. The chosen one gets a blue ring and a faint column of light.
  const glowTexture=own(radialTexture([[0,'rgba(90,190,255,.45)'],[.45,'rgba(70,170,255,.18)'],[.66,'rgba(120,205,255,.85)'],[.72,'rgba(220,245,255,1)'],[.78,'rgba(80,180,255,.7)'],[1,'rgba(40,130,255,0)']]));
  const idleTexture=own(radialTexture([[0,'rgba(255,255,255,0)'],[.66,'rgba(255,255,255,0)'],[.72,'rgba(225,228,245,.75)'],[.78,'rgba(255,255,255,0)'],[1,'rgba(255,255,255,0)']]));
  // The column of light is a plane behind the character, faded at its sides and top.
  const beamCanvas=document.createElement('canvas');beamCanvas.width=beamCanvas.height=128;
  {const g=beamCanvas.getContext('2d'),up=g.createLinearGradient(0,128,0,0);
    up.addColorStop(0,'rgba(120,200,255,.7)');up.addColorStop(1,'rgba(120,200,255,0)');g.fillStyle=up;g.fillRect(0,0,128,128);
    const sides=g.createLinearGradient(0,0,128,0);
    for(const [at,a] of [[0,0],[.3,1],[.7,1],[1,0]])sides.addColorStop(at,`rgba(0,0,0,${a})`);
    g.globalCompositeOperation='destination-in';g.fillStyle=sides;g.fillRect(0,0,128,128);}
  const beamTexture=own(new THREE.CanvasTexture(beamCanvas));beamTexture.colorSpace=THREE.SRGBColorSpace;
  const hitGeometry=own(new THREE.BoxGeometry(1,2.25,.8));
  const hitMaterial=own(new THREE.MeshBasicMaterial({visible:false}));
  const glow=(map,options)=>own(new THREE.MeshBasicMaterial({map,transparent:true,opacity:0,depthWrite:false,toneMapped:false,...options}));
  const stands=new Map();
  function addStand(id,side){
    const group=new THREE.Group();scene.add(group);
    const light=new THREE.SpotLight(0xffedd2,0,9,.36,.85,1.4);
    light.position.set(0,3.6,2.4);light.target.position.set(0,1.1,0);
    group.add(light,light.target);
    const disc=(material,size,y)=>{
      const mesh=new THREE.Mesh(plane,material);
      mesh.rotation.x=-Math.PI/2;mesh.position.y=y;mesh.scale.set(size,size,1);group.add(mesh);return mesh;
    };
    const idle=disc(glow(idleTexture),1.25,.004);
    const ring=disc(glow(glowTexture,{blending:THREE.AdditiveBlending}),1.35,.006);
    const beam=new THREE.Mesh(plane,glow(beamTexture,{blending:THREE.AdditiveBlending}));
    beam.scale.set(1.15,1.15,1);beam.position.set(0,.575,-.3);group.add(beam);
    const hit=new THREE.Mesh(hitGeometry,hitMaterial);
    hit.position.y=1.1;hit.userData.id=id;group.add(hit);
    stands.set(id,{group,light,ring,idle,beam,hit,side,weight:0,step:0,walkRate:0,avatar:null,pending:false,rest:0});
    return stands.get(id);
  }

  // A few motes of warm light drifting in the air.
  let motes=null;
  if(!calm){
    const count=mobile?36:80,positions=new Float32Array(count*3);
    for(let i=0;i<count;i++)positions.set([(Math.random()-.5)*7,Math.random()*3,(Math.random()-.5)*3-.8],i*3);
    const geometry=own(new THREE.BufferGeometry());
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    motes=new THREE.Points(geometry,own(new THREE.PointsMaterial({color:0xffd9a0,size:.035,map:own(radialTexture([[0,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']],64)),transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending})));
    scene.add(motes);
  }

  let frame=null,chosen=new Set(),cameraX=0,clock=0,snapped=false,rings=true,loopGestures=false;
  return {
    scene,camera,
    add(id,side,avatar,{walkRate=0}={}){
      const stand=addStand(id,side);
      stand.walkRate=walkRate;
      stand.avatar=avatar;
      stand.group.add(avatar.root);
    },
    // The chosen one does their gesture; the one left behind drops theirs.
    select(id){this.present(id?[id]:[],{rings:true,loop:false});},
    // Spec 0162: the intro puts one or both forward, without the blue rings, and lets their gesture repeat.
    present(ids,{rings:showRings=false,loop=true}={}){
      chosen=new Set(ids);rings=showRings;loopGestures=loop;
      for(const [key,stand] of stands){
        stand.pending=chosen.has(key);stand.rest=0;
        if(!chosen.has(key))stand.avatar.endSelect();
      }
    },
    resize({width,height,top,bottom}){
      frame=frameSelection({width,height,top,bottom});
      camera.aspect=frame.aspect;
      // A level camera with a shifted lens: the characters stay upright and the feet land
      // where the pavement of the image is.
      camera.setViewOffset(width,height,0,(.5-frame.horizon)*height,width,height);
      backdrop.cover(frame.aspect);
      for(const stand of stands.values())stand.group.position.x=stand.side*frame.spacing/2;
    },
    pick(x,y){
      const ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(x,y),camera);
      return ray.intersectObjects([...stands.values()].map(stand=>stand.hit))[0]?.object.userData.id??null;
    },
    // Screen position (CSS pixels) of the feet, for the names under each character.
    // The names stay on one line, under where the front one stands.
    feet(id,width,height){
      const {position}=stands.get(id).group;
      const x=new THREE.Vector3(position.x,0,position.z).project(camera).x;
      const y=new THREE.Vector3(position.x,0,FRONT_Z+.12).project(camera).y;
      return [(x+1)/2*width,(1-y)/2*height];
    },
    update(dt,{quality='high'}={}){
      clock+=dt;
      const rate=snapped?6:1000;
      for(const [id,stand] of stands){
        stand.weight=ease(stand.weight,chosen.has(id)?1:0,rate,dt||1);
        stand.light.intensity=3+stand.weight*6.5;
        stand.ring.material.opacity=(rings?stand.weight:0)*(.92+(calm?0:.08*Math.sin(clock*2.2)));
        stand.beam.material.opacity=(rings?stand.weight:0)*.8;
        stand.idle.material.opacity=rings?(1-stand.weight)*.8:0;
        // The chosen one faces the camera; the other turns a little toward them. Models face -Z.
        const root=stand.avatar.root;
        root.rotation.y=Math.PI-stand.side*.2*(1-stand.weight);
        // They walk between the back and the front; with reduced motion they are simply there.
        const goal=chosen.has(id)?1:0,before=stand.step,pace=dt*WALK_PACE/(FRONT_Z-BACK_Z);
        stand.step=calm?goal:goal>before?Math.min(goal,before+pace):Math.max(goal,before-pace);
        const walking=!calm&&(stand.step!==before||stand.step!==goal);
        stand.group.position.z=THREE.MathUtils.lerp(BACK_Z,FRONT_Z,stand.step);
        stand.group.scale.setScalar(THREE.MathUtils.lerp(1,FRONT_SCALE,stand.step));
        // A gesture still easing out refuses a new one: ask again on the next frame.
        if(stand.pending&&!walking&&stand.avatar.playSelect())stand.pending=false;
        // The intro repeats the gesture: a few seconds after it ends, they start it again.
        if(loopGestures&&goal&&!walking&&!stand.pending&&!stand.avatar.selectPose){
          stand.rest+=dt;
          if(stand.rest>2.5){stand.rest=0;stand.pending=true;}
        }else stand.rest=0;
        stand.avatar.update(dt,walking?1.5:0,{quality,castShadow:true,faceYaw:root.rotation.y,still:!walking&&stand.avatar.selectPose,
          walkRate:stand.walkRate,reverse:goal===0,
          // The stand carries the character forward and back: feet held to the ground would stay behind.
          footwork:false});
      }
      if(motes&&dt){
        const attribute=motes.geometry.attributes.position;
        for(let i=0;i<attribute.count;i++){
          let y=attribute.getY(i)+dt*.06;
          if(y>3)y=0;
          attribute.setY(i,y);
        }
        attribute.needsUpdate=true;
      }
      const side=chosen.size===1?stands.get([...chosen][0])?.side??0:0;
      cameraX=ease(cameraX,side*frame.spacing*.05,snapped?2.5:1000,dt||1);
      camera.position.set(cameraX,CAMERA_HEIGHT,frame.distance);
      camera.lookAt(cameraX,CAMERA_HEIGHT,0);
      snapped=true;
    },
    // Releases everything except the characters, which the caller owns.
    dispose(){
      for(const stand of stands.values()){stand.avatar.root.removeFromParent();stand.light.dispose();}
      key.dispose();rim.dispose();
      for(const resource of owned)resource.dispose();
    },
  };
}
