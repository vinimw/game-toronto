// Spec 0118 (V20): the interior as a scene of SceneManager.enterInterior: its world record, lights, collisions, camera walls and memory
// points. Loaded on demand (its own chunk) the first time she opens the door.
import * as THREE from 'three';
import {createWalkTest} from '../movement.js';
import {createObstacleGrid} from '../world-obstacles.js';
import {createCharacterShadow} from '../world-shadows.js';
import {acquireEnvironmentAsset} from '../environment-assets.js';
import {TREE_PACK_KEY} from '../toronto-tree-models.js';
import {addMemoryMarkers} from '../memory-markers.js';
import {memories} from '../memories.js';
import {memoryPicture} from '../memory-vault.js';
import {createWorldMarkers} from '../world-markers.js';
import {createHomeSounds} from './home-sounds.js';
import {buildHomeArt} from './home-art.js';
import {DELIVERY,DISHES} from './home-actions.js';
import {ANCHORS,HOME_BBOX,HOME_ID,HANGING,HOME_RADIUS,HOME_SCALE,HOME_SPAWN,MEMORY_SPOTS,PHONE_SPAWN,START_SPOTS,homeCameraWalls,homeSolids,nearestAnchor,placed,toWorld} from './home-layout.js';

const DELIVERY_IDS=DELIVERY.map(o=>o.id),MEAL_IDS=[...DISHES.map(o=>o.id),...DELIVERY_IDS];
export const homeMemoryPoints=()=>memories.filter(m=>m.regionId===HOME_ID&&m.homeSpot)
  .map(m=>({memory:{...m,radius:MEMORY_SPOTS[m.homeSpot].radius},position:toWorld(MEMORY_SPOTS[m.homeSpot].at)}));

// `spot` starts her at one of the memories instead of at the front door (test links, spec 0123).
export async function openHome(spot){
  // The pictures of the memories, so a postcard opens complete.
  for(const {image} of memories.filter(m=>m.regionId===HOME_ID&&m.image))memoryPicture(image.src).then(address=>{new Image().src=address;},()=>{});
  // The street trees of the view. Without them (no connection) the home still opens.
  const lease=acquireEnvironmentAsset(TREE_PACK_KEY);let pack=null;
  try{pack=await lease.ready;}catch(error){console.warn('The trees of the view did not load:',error);}
  const world={mode:'home',home:true,label:'Interior',bbox:HOME_BBOX,features:homeSolids(),city:null};
  const phone=spot==='phone'; // Spec 0129
  return {world,spawn:phone?PHONE_SPAWN.position:START_SPOTS[spot]?toWorld(START_SPOTS[spot].at):HOME_SPAWN.position,yaw:phone?PHONE_SPAWN.yaw:HOME_SPAWN.yaw,buildScene:scene=>buildHome(scene,world,{pack,release:()=>lease.release()})};
}

function buildHome(scene,world,{pack,release}){
  // It is always night in here (revision 3): warm lamps inside, moonlight on the balcony. The city keeps its own hour.
  scene.background=new THREE.Color(0x0c1733);scene.fog=new THREE.Fog(0x24345c,30,170);
  scene.add(new THREE.HemisphereLight(0xfff0dc,0x9c8571,1.2));
  const sun=new THREE.DirectionalLight(0xffe6c4,.75);sun.position.set(-9,70,-6);scene.add(sun); // the ceiling lamps, as one light that can cast her shadow
  for(const [x,y,z,color,power] of [[3.35,2.3,6.9,0xffc97f,9],[3.2,2.3,10.6,0xffd59a,9],[2.95,1.9,1.75,0xffcf90,7],[3.5,1.6,2.9,0xffc27a,4],[.6,1.3,6.55,0xffc27a,5],[2,2,-1.5,0x86a6ff,7]]){
    const [wx,wz]=toWorld([x,z]),lamp=new THREE.PointLight(color,power,10,1.7);lamp.position.set(wx,y*1.2,wz);scene.add(lamp);
  }
  const shadow=createCharacterShadow(scene,sun),art=buildHomeArt(scene,pack);
  const memoryPoints=homeMemoryPoints(),glow=addMemoryMarkers(scene,memoryPoints,null);
  for(const {memory} of memoryPoints)scene.getObjectByName('memory:'+memory.id).scale.setScalar(.62);
  // The same golden action glow as the shops, smaller: one per thing that can be used.
  const markers=createWorldMarkers();
  for(const [id,a] of Object.entries(ANCHORS))if(id!=='table')markers.add({id,kind:'home',at:toWorld(a.at)});
  markers.add({id:'table',kind:'home',at:toWorld([2.08,1.75])});
  for(const m of markers.markers.values())m.group.scale.set(.34,.5,.34);
  scene.add(markers.root);
  const canWalk=createWalkTest(world.features,world.bbox);
  const [bathEast,bathNorth]=toWorld([2.15,10.5]),sounds=createHomeSounds({
    spots:Object.fromEntries(Object.entries(ANCHORS).map(([id,a])=>[id,toWorld(a.at)])),
    floorAt:([x,z])=>z<0?'deck':x<bathEast&&z>bathNorth?'tile':'wood',
  });
  let quality='high',offered=()=>true;
  const show=(name,on)=>{if(art.items[name])art.items[name].visible=on;};
  const above=([x,y,z])=>{const [px,pz]=placed([x,z]);return [px,y,pz];},
    steamOver={brewing:above([.28,1.12,.83]),coffee:above([.5,1.02,.88]),pan:above([.46,.97,1.36]),table:above([2.78,.82,1.62])};
  return {
    playerRadius:HOME_RADIUS,canWalk,cameraObstacles:homeCameraWalls(),cameraVolumes:HANGING.map(({id,at:[x,z],y,radii})=>({id,kind:'tree',center:[toWorld([x,z])[0],y*HOME_SCALE,toWorld([x,z])[1]],radii:radii.map(r=>r*HOME_SCALE)})),
    setCameraOccluders:hidden=>{for(const {id} of HANGING)art.hung[id].visible=!hidden.has(id);},physicalObstacles:createObstacleGrid(),memoryPoints,
    standAt:()=>0,terrain:undefined,streaming:undefined,environment:'home',landmarks:[],
    setQuality(profile){quality=profile;},
    updateCharacterShadow:position=>shadow(position,quality),
    animateMemoryMarkers(time,position,isUnlocked,camera,isAvailable){glow(time,position,isUnlocked,camera,isAvailable);art.animate(time);markers.update(time,[0,0],{wanted:offered});},
    // The pictures of the trees belong to the asset manager, which may still use them outside.
    dispose(){sounds?.dispose();for(const tree of [...art.trees.children]){tree.removeFromParent();tree.geometry.dispose();tree.material.dispose();tree.dispose();}release();},
    home:{
      sounds,
      near:position=>nearestAnchor(position),
      revision:-1, // of the home actions this scene last drew
      // Shows what is being made and what waits: `task` is the spot at work, `offers(id)` whether that spot offers anything.
      sync({revision,task,waiting:{table,door,coffee},offers}){
        this.revision=revision;offered=offers;
        for(const name of MEAL_IDS)show(name,name===table);
        show('delivery-bag',DELIVERY_IDS.includes(table));show('door-bag',Boolean(door));show('coffee',coffee);show('pan',task==='stove');
        art.showReady([coffee&&'coffee',table&&'table',door&&'door'].filter(Boolean));
        art.setSteam(task==='stove'?steamOver.pan:task==='coffee'?steamOver.brewing:table?steamOver.table:coffee?steamOver.coffee:null);
      },
    },
  };
}
