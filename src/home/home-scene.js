// Spec 0118 (V20): the interior as a scene of SceneManager.enterInterior: its world record, lights, collisions, camera walls and memory
// points. Loaded on demand (its own chunk) the first time she opens the door.
import * as THREE from 'three';
import {createWalkTest} from '../movement.js';
import {createObstacleGrid} from '../world-obstacles.js';
import {createCharacterShadow} from '../world-shadows.js';
import {addMemoryMarkers} from '../memory-markers.js';
import {memories} from '../memories.js';
import {createWorldMarkers} from '../world-markers.js';
import {buildHomeArt} from './home-art.js';
import {ANCHORS,HOME_BBOX,HOME_ID,HANGING,HOME_RADIUS,HOME_SCALE,HOME_SPAWN,MEMORY_SPOTS,homeCameraWalls,homeSolids,nearestAnchor,placed,toWorld} from './home-layout.js';

export const homeMemoryPoints=()=>memories.filter(m=>m.regionId===HOME_ID)
  .map(m=>({memory:{...m,radius:MEMORY_SPOTS[m.homeSpot].radius},position:toWorld(MEMORY_SPOTS[m.homeSpot].at)}));

export function openHome(){
  const world={mode:'home',home:true,label:'Interior',bbox:HOME_BBOX,features:homeSolids(),city:null};
  return {world,spawn:HOME_SPAWN.position,yaw:HOME_SPAWN.yaw,buildScene:scene=>buildHome(scene,world)};
}

function buildHome(scene,world){
  scene.background=new THREE.Color(0xd3d8dc);
  scene.add(new THREE.HemisphereLight(0xf4f6fb,0xb9a68f,1.75));
  const sun=new THREE.DirectionalLight(0xfff4e2,1.35);sun.position.set(-26,70,-34);scene.add(sun);
  // Warm ceiling lamps in the hall and over the kitchen.
  for(const [x,y,z,color,power] of [[3.35,2.3,6.9,0xffd08a,8],[3.2,2.3,10.6,0xffdca6,8],[2.1,2.3,1.9,0xffd9a6,3]]){
    const [wx,wz]=toWorld([x,z]),lamp=new THREE.PointLight(color,power,10,1.7);lamp.position.set(wx,y*1.2,wz);scene.add(lamp);
  }
  const shadow=createCharacterShadow(scene,sun),art=buildHomeArt(scene);
  const memoryPoints=homeMemoryPoints(),glow=addMemoryMarkers(scene,memoryPoints,null);
  for(const {memory} of memoryPoints)scene.getObjectByName('memory:'+memory.id).scale.setScalar(.62);
  // The same golden action glow as the shops, smaller: one per thing that can be used.
  const markers=createWorldMarkers();
  for(const [id,a] of Object.entries(ANCHORS))if(id!=='table')markers.add({id,kind:'home',at:toWorld(a.at)});
  markers.add({id:'table',kind:'home',at:toWorld([2.08,1.75])});
  for(const m of markers.markers.values())m.group.scale.set(.34,.5,.34);
  scene.add(markers.root);
  const canWalk=createWalkTest(world.features,world.bbox);
  let quality='high',served=null;
  const show=(name,on)=>{if(art.items[name])art.items[name].visible=on;};
  const above=([x,y,z])=>{const [px,pz]=placed([x,z]);return [px,y,pz];},
    steamOver={brewing:above([.28,1.12,.83]),coffee:above([.5,1.02,.88]),pan:above([.46,.97,1.36]),table:above([2.78,.82,1.62])};
  return {
    playerRadius:HOME_RADIUS,canWalk,cameraObstacles:homeCameraWalls(),cameraVolumes:HANGING.map(({id,at:[x,z],y,radii})=>({id,kind:'tree',center:[toWorld([x,z])[0],y*HOME_SCALE,toWorld([x,z])[1]],radii:radii.map(r=>r*HOME_SCALE)})),
    setCameraOccluders:hidden=>{for(const {id} of HANGING)art.hung[id].visible=!hidden.has(id);},physicalObstacles:createObstacleGrid(),memoryPoints,
    standAt:()=>0,terrain:undefined,streaming:undefined,environment:'home',landmarks:[],
    setQuality(profile){quality=profile;},
    updateCharacterShadow:position=>shadow(position,quality),
    animateMemoryMarkers(time){glow(time);art.animate(time);markers.update(time,[0,0]);},
    home:{
      near:position=>nearestAnchor(position),
      // What the kitchen and the table show: 'working' while it is being made, then the result.
      setTask(kind){show('coffee',false);show('pan',kind==='stove');art.setSteam(kind==='stove'?steamOver.pan:kind==='coffee'?steamOver.brewing:null);},
      serve(name){
        show('pan',false);
        if(name==='coffee'){show('coffee',true);art.setSteam(steamOver.coffee);return;}
        if(served)show(served,false);
        served=name;show(name,true);show('delivery-bag',['tteokbokki','hot-pot','burger'].includes(name));art.setSteam(steamOver.table);
      },
    },
  };
}
