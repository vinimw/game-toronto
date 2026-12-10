import * as THREE from 'three';
import {disposeScene} from './scene-resources.js';
import {stationWays} from './toronto-city.js';

// High Park Station exterior (High Park Avenue entrance), docs/specs/0015.
// The GLB is placed on OSM node 10949282305; colliders come from its own
// meshes (columns, handrails), so none is invisible or larger than the model.
export const stationModelKey='high-park-station.glb';
export const stationBounds=[-162,-197,-78,-156];

function signTexture(kind){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  const wide=kind==='HIGH PARK';
  canvas.width=wide?1024:256;canvas.height=wide?160:256;
  const ctx=canvas.getContext('2d');
  if(wide){
    ctx.fillStyle='#22292b';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#f4f2ea';ctx.font='700 104px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('HIGH PARK',canvas.width/2,canvas.height/2+4);
  }else{
    // Generic transit sign in TTC red with plain lettering; not the TTC logotype.
    ctx.fillStyle='#da291c';ctx.fillRect(0,0,256,256);
    ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='800 92px "Helvetica Neue", Arial, sans-serif';ctx.fillText('TTC',128,104);
    ctx.font='600 36px "Helvetica Neue", Arial, sans-serif';ctx.fillText('SUBWAY',128,186);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

// The Toronto scene is flat; a terrain, when present, sets the floor.
const groundAt=(world,x,z)=>world.terrain?world.terrain.at(x,z):0;

export function placeStation(world,model){
  const [x,z]=world.city.station.entrance.position;
  const root=model.clone(true);root.name='high-park-station';
  root.position.set(x,groundAt(world,x,z),z);
  const owned=[];
  const signs=new Map();
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.castShadow=mesh.receiveShadow=true;
    const name=mesh.material.name;
    if(name.startsWith('sign-')){
      const label=mesh.userData.sign??(name==='sign-ttc'?'TTC':'HIGH PARK');
      if(!signs.has(label)){
        const map=signTexture(label);
        const material=new THREE.MeshStandardMaterial({map,roughness:.5,name});
        owned.push(material,map);signs.set(label,material);
      }
      mesh.material=signs.get(label);
    }else if(name!=='door-glass'){
      mesh.material=mesh.material.clone();mesh.material.side=THREE.DoubleSide;owned.push(mesh.material);
      // No environment map in this scene: keep metals from rendering black.
      if(name!=='handrail-steel')mesh.material.metalness=Math.min(mesh.material.metalness,.12);
      // The canopy shades its own soffit; a little bounce light keeps it from reading black.
      if(name==='canopy-soffit'){mesh.material.emissive=new THREE.Color(0x77736a);mesh.material.emissiveIntensity=.55;}
    }
  });
  root.updateMatrixWorld(true);
  const obstacles=[];
  const position=new THREE.Vector3(),quaternion=new THREE.Quaternion(),scale=new THREE.Vector3(),euler=new THREE.Euler();
  root.traverse(object=>{
    const collider=object.userData.collider;
    if(!collider)return;
    object.matrixWorld.decompose(position,quaternion,scale);
    euler.setFromQuaternion(quaternion,'YXZ');
    const id='station:'+object.name+':'+obstacles.length;
    if(collider.radius)obstacles.push({id,sector:'high-park-station',kind:'column',x:position.x,z:position.z,radius:collider.radius,height:3.5});
    else obstacles.push({id,sector:'high-park-station',kind:'handrail',x:position.x,z:position.z,halfX:collider.halfX,halfZ:collider.halfZ,
      yaw:euler.y,height:1});
  });
  return {root,obstacles,dispose(){root.removeFromParent();for(const item of owned)item.dispose();}};
}

// Far / not-yet-loaded version: plain volumes on the same OSM footprints.
export function stationMassing(world){
  const group=new THREE.Group();group.name='high-park-station:massing';
  const material=new THREE.MeshLambertMaterial({color:0xb09a7f});
  const dark=new THREE.MeshLambertMaterial({color:0x3a4042});
  const parts=world.features.filter(f=>f.visual==='station');
  for(const feature of parts){
    const ring=feature.points.slice(0,-1);
    const shape=new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z)));
    const top=feature.stationPart==='head-house'?5.25:feature.stationPart==='east-body'?4.05:3.98;
    const bottom=feature.stationPart==='canopy'?3.5:-1.2;
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    const floor=groundAt(world,...world.city.station.entrance.position);
    const mesh=new THREE.Mesh(geometry,feature.stationPart==='canopy'?dark:material);
    mesh.position.y=floor+bottom;mesh.name='station-massing:'+feature.stationPart;
    mesh.userData={osmId:feature.osmId,representation:'simplified station volume (distant / loading)'};
    group.add(mesh);
  }
  return {root:group,dispose(){group.removeFromParent();disposeScene(group);}};
}

export const stationFeatureIds=[stationWays.building,stationWays.east];
