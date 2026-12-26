// Spec 0146: the park bench in Sir Winston Churchill Park, facing Spadina Rd, where memory 08 waits. The bench is the cast-iron and wood one the
// parks already use (dressing-props.js); the spot is a place the owner chose on the lawn, in Toronto's local metres (x east, z south).
import * as THREE from 'three';
import {createMesher} from './dressing-mesher.js';
import {bench} from './dressing-props.js';
import {sharedDressingResources} from './entrance-dressing.js';
import {groundY} from './toronto-ground.js';
import {sectorId} from './toronto-sectors.js';

// Where the bench stands, and the way it faces: from the lawn towards the road, square to it.
export const PARK_BENCH={point:[4425,-3466],facing:[-.9613,.2753],halfX:.95,halfZ:.4,height:.9,reach:1.5};
export const PARK_BENCH_SECTOR=sectorId(...PARK_BENCH.point);
const [fx,fz]=PARK_BENCH.facing,YAW=Math.atan2(fx,fz);
// A point `front` metres in front of the bench (negative: behind it) and `side` metres to its right.
export const benchPoint=(front,side=0)=>[PARK_BENCH.point[0]+fx*front-fz*side,PARK_BENCH.point[1]+fz*front+fx*side].map(v=>Math.round(v*100)/100);

// The memory waits on the walkable ground in front of the seat.
export const PARK_BENCH_MEMORY=benchPoint(PARK_BENCH.reach);

// `?spawn=memory-bench`: she stands on the road side, three steps from the bench, looking at it.
export function parkBenchAnchors(){
  const position=benchPoint(3.2),[x,z]=PARK_BENCH.point;
  // Spec 0153: `?spawn=memory-bench-far` starts about 48 m away on the lawn, looking at the memory spot, to see the highlight build up.
  const far=benchPoint(-30,-34),[mx,mz]=PARK_BENCH_MEMORY;
  return [{id:'memory-bench',landmark:'memory-bench',label:'Sir Winston Churchill Park · the bench',position,yaw:Math.round(Math.atan2(position[0]-x,position[1]-z)*1000)/1000},
    {id:'memory-bench-far',landmark:'memory-bench-far',label:'Sir Winston Churchill Park · a short walk from the memory',position:far,yaw:Math.round(Math.atan2(far[0]-mx,far[1]-mz)*1000)/1000}];
}

export function parkBenchObstacles(){
  return [{id:'park-bench:seat',kind:'furniture',sector:PARK_BENCH_SECTOR,x:PARK_BENCH.point[0],z:PARK_BENCH.point[1],halfX:PARK_BENCH.halfX,halfZ:PARK_BENCH.halfZ,yaw:YAW,height:PARK_BENCH.height}];
}

export function buildParkBench(sector){
  if(sector!==PARK_BENCH_SECTOR)return null;
  const [x,z]=PARK_BENCH.point,y=groundY(x,z),mesher=createMesher();
  // On a slope the seat stands on its lowest foot, like the other benches.
  const low=Math.min(y,groundY(x+fx*.5,z+fz*.5),groundY(x-fx*.5,z-fz*.5))-.02;
  const base=new THREE.Matrix4().compose(new THREE.Vector3(x,low,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,YAW,0)),new THREE.Vector3(1,1,1));
  bench(mesher,base,{ground:low});
  const geometry=mesher.build(),root=new THREE.Group(),mesh=new THREE.Mesh(geometry,sharedDressingResources().props);
  root.name='toronto:park-bench';mesh.name='toronto:park-bench-seat';mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  const half=[[-.95,-.4],[.95,-.4],[.95,.4],[-.95,.4]].map(([a,b])=>[x+Math.cos(YAW)*a+Math.sin(YAW)*b,z-Math.sin(YAW)*a+Math.cos(YAW)*b]);
  return {root,triangles:geometry.attributes.position.count/3,obstacles:parkBenchObstacles(),
    cameraObstacles:[{kind:'furniture',id:'park-bench',points:half,minHeight:low,height:low+PARK_BENCH.height}],
    dispose(){root.removeFromParent();geometry.dispose();}};
}
