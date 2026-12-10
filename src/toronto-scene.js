import * as THREE from 'three';
import {buildStreets,streetObstacles,streetPlan} from './city-streets.js';
import {placeStation,stationMassing,stationModelKey} from './high-park-station.js';
import {entranceGate} from './north-entrance-art.js';

// Art of the real Toronto scene (docs/specs/0015, revision "cena Toronto"): OSM
// street finish, the High Park main gate and the High Park Station exterior. The
// scene is small (about 360 × 220 m), so everything is built on arrival; the two
// GLBs load once, with plain volumes shown until they are ready. It exposes the
// subset of the streaming interface the scene manager and the frame loop call.
export function torontoCityArt(scene,world,physicalObstacles){
  const flat={...world,terrain:{at:()=>0}};
  const plan=streetPlan(world);
  let quality='high',streets=null,station=null,gate=null,disposed=false;
  const obstacles=streetObstacles(plan);
  const buildStreetArt=()=>{
    streets?.dispose();
    streets=buildStreets(world,plan,quality);scene.add(streets.root);
  };
  buildStreetArt();
  const massing=stationMassing(world);scene.add(massing.root);
  // Only mapped trees (natural=tree): a plain trunk and crown, solid at the trunk.
  const mapped=(world.city?.points??[]).filter(point=>point.type==='tree');
  const trees=new THREE.Group();trees.name='toronto:mapped-trees';
  const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.24,3.2,7),new THREE.MeshLambertMaterial({color:0x6b5137}),mapped.length);
  const crown=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4,1),new THREE.MeshLambertMaterial({color:0x5f7f3e}),mapped.length);
  const matrix=new THREE.Matrix4();
  mapped.forEach((tree,index)=>{
    trunk.setMatrixAt(index,matrix.makeTranslation(tree.x,1.6,tree.z));
    crown.setMatrixAt(index,matrix.makeTranslation(tree.x,4.6,tree.z));
    obstacles.push({id:'toronto-tree:'+tree.osmId,sector:'toronto-trees',kind:'tree',x:tree.x,z:tree.z,radius:.24,height:6});
  });
  trunk.castShadow=crown.castShadow=true;trees.add(trunk,crown);if(mapped.length)scene.add(trees);
  for(const obstacle of obstacles)physicalObstacles.add(obstacle);
  const leases=[];
  const ready=(async()=>{
    const {acquireEnvironmentAsset,acquireEntranceGate}=await import('./environment-assets.js');
    if(disposed)return;
    const stationLease=acquireEnvironmentAsset(stationModelKey),gateLease=acquireEntranceGate();
    leases.push(stationLease,gateLease);
    const [stationModel,gateModel]=await Promise.all([stationLease.ready,gateLease.ready]);
    if(disposed)return;
    station=placeStation(world,stationModel);scene.add(station.root);massing.root.visible=false;
    for(const obstacle of station.obstacles)physicalObstacles.add(obstacle);
    gate=entranceGate(flat,gateModel);gate.name='toronto:high-park-gate';scene.add(gate);
  })();
  ready.catch(error=>console.warn('Toronto: modelos da estação ou do portão indisponíveis.',error));
  const state=()=>({station:station?'detailed':'massing',gate:gate?'detailed':'pending',streets:streets?'active':'pending',
    plan:{kerbRuns:plan.kerbs.length,crosswalks:plan.paint.length,signals:plan.poles.length,lamps:plan.lamps.length,docks:plan.docks.length}});
  return {
    update(){},
    async prime(){await ready.catch(()=>{});},
    async primeSurroundings(spawn,{report}={}){
      report?.({done:0,total:1});
      await ready.catch(()=>{});
      report?.({done:1,total:1,sector:'toronto:station'});
    },
    async primeArrival(){await ready.catch(()=>{});return {ready:Boolean(station&&gate),...state()};},
    landmarkState:()=>null,
    landmarkBounds:()=>null,
    setQuality(profile){if(profile===quality)return;quality=profile;buildStreetArt();},
    city:state,
    stats:()=>({sectors:[
      {id:'toronto:streets',state:streets?'active':'idle'},
      {id:'toronto:high-park-station',state:station?'active':'loading'},
      {id:'toronto:high-park-gate',state:gate?'active':'loading'},
    ],visiblePopInCount:0,lateActivationCount:0,city:state()}),
    dispose(){
      disposed=true;
      for(const obstacle of obstacles)physicalObstacles.remove(obstacle.id);
      if(station){for(const obstacle of station.obstacles)physicalObstacles.remove(obstacle.id);station.dispose();}
      gate?.removeFromParent();streets?.dispose();massing.dispose();
      trees.removeFromParent();for(const mesh of [trunk,crown]){mesh.geometry.dispose();mesh.material.dispose();}
      for(const lease of leases)lease.release();
    },
  };
}

