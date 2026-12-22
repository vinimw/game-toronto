// Spec 0114: the sunset of Riverdale Park. The rest of the game stays in daylight (there is no day/night cycle): this is the light of one
// detached area, reached by subway, so nobody ever walks from one light into the other. Inside it the sky is a painted panorama
// (tools/build_sunset_sky.py), the sun stands low just right of the downtown towers, the haze is warm and thin enough for the skyline
// 3 to 4 km away, and the towers' windows are lit.
// The sun's bearing is Toronto's at a winter sunset (237 degrees), the evening on which it goes down beside downtown as seen from the park.
import * as THREE from 'three';
import {assetUrl} from './asset-url.js';

export const SUNSET_AREA=[7600,-3600,9900,-1000]; // [west, north, east, south], local metres
export const SKY_ASSET='assets/sunset/riverdale-sky.webp';
export const SUN_BEARING=237,SUN_ELEVATION=4.6;
// The light comes from a little higher than the disc, or every small slope of the lawn would lie in full shade.
const LIGHT_ELEVATION=11;
// The panorama runs from TOP to BOTTOM degrees of elevation (tools/build_sunset_sky.py).
const TOP=90,BOTTOM=-6;
export const SUNSET_LOOK={
  background:0xf0ab78,fog:{color:0xe9a97c,near:700,far:9500},
  sun:{color:0xffc494,strength:2.7},hemisphere:{sky:0xd8bfd0,ground:0x8d7a68,strength:1.72},
  far:6500,glow:1,
};

export const atSunset=(x,z)=>x>SUNSET_AREA[0]&&x<SUNSET_AREA[2]&&z>SUNSET_AREA[1]&&z<SUNSET_AREA[3];
// Unit vector toward a compass bearing and an elevation (x east, y up, z south).
export function skyDirection(bearing,elevation){
  const b=bearing*Math.PI/180,e=elevation*Math.PI/180;
  return new THREE.Vector3(Math.sin(b)*Math.cos(e),Math.sin(e),-Math.cos(b)*Math.cos(e));
}

// A sphere around the camera whose uv follows the panorama: u is the bearing, v the elevation.
export function domeGeometry(columns=64,rows=24){
  const position=[],uv=[],index=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    // The part under the panorama's edge keeps its last row (the haze).
    const elevation=TOP-(TOP+30)*j/rows,d=skyDirection(i/columns*360,elevation);
    position.push(d.x,d.y,d.z);uv.push(i/columns,1-(TOP-Math.max(BOTTOM+.2,elevation))/(TOP-BOTTOM));
  }
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const a=j*(columns+1)+i,b=a+columns+1;index.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);
  return g;
}

// `lights`: {hemi, sun, shadow}: the scene's own lights and its character shadow (src/world-shadows.js).
export function createSunset(scene,{hemi,sun,shadow},{load=url=>new THREE.TextureLoader().load(url)}={}){
  const look=SUNSET_LOOK,direction=skyDirection(SUN_BEARING,LIGHT_ELEVATION);
  let day=null,dome=null,active=false,dayFar=4200,skyline=null,landmarks=null;
  const fog=new THREE.Fog(look.fog.color,look.fog.near,look.fog.far),background=new THREE.Color(look.background);
  const buildDome=()=>{
    const map=load(assetUrl(SKY_ASSET));map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping;map.anisotropy=4;
    // Painted colours, shown as they are: no fog, no light, no tone mapping. Drawn first and never written to the depth buffer.
    const material=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,fog:false,toneMapped:false,depthWrite:false,depthTest:false});
    dome=new THREE.Mesh(domeGeometry(),material);dome.name='toronto:sunset-sky';dome.renderOrder=-1000;dome.frustumCulled=false;
    dome.scale.setScalar(1000);
    dome.onBeforeRender=(_renderer,_scene,camera)=>{dome.position.setFromMatrixPosition(camera.matrixWorld);dome.updateMatrixWorld();dome.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,dome.matrixWorld);};
    scene.add(dome);
  };
  const apply=on=>{
    active=on;
    if(on){
      day={background:scene.background,fog:scene.fog,sun:sun.color.clone(),sunStrength:sun.intensity,sky:hemi.color.clone(),ground:hemi.groundColor.clone(),hemiStrength:hemi.intensity};
      if(!dome)buildDome();
      scene.background=background;scene.fog=fog;
      sun.color.set(look.sun.color);sun.intensity=look.sun.strength;
      hemi.color.set(look.hemisphere.sky);hemi.groundColor.set(look.hemisphere.ground);hemi.intensity=look.hemisphere.strength;
      shadow?.setDirection(direction);
    }else{
      scene.background=day.background;scene.fog=day.fog;sun.color.copy(day.sun);sun.intensity=day.sunStrength;
      hemi.color.copy(day.sky);hemi.groundColor.copy(day.ground);hemi.intensity=day.hemiStrength;
      shadow?.setDirection(null);
    }
    if(dome)dome.visible=on;
    skyline?.setGlow(on?look.glow:0);landmarks?.setEvening(on);
  };
  return {
    look,get active(){return active;},
    // The parts of the city that light up; they are built after the lights.
    attach(parts){skyline=parts.skyline??null;landmarks=parts.landmarks??null;if(active){skyline?.setGlow(look.glow);landmarks?.setEvening(true);}},
    update(position,camera){
      if(!position)return;
      const on=atSunset(position[0],position[1]);
      if(on!==active)apply(on);
      // The far plane reaches past the towers of the west side of downtown, seen from across the valley.
      if(camera&&on!==(camera.far===look.far)){if(on)dayFar=camera.far;camera.far=on?look.far:dayFar;camera.updateProjectionMatrix();}
    },
    dispose(){if(active)apply(false);dome?.geometry.dispose();dome?.material.map?.dispose();dome?.material.dispose();dome?.removeFromParent();dome=null;},
  };
}
