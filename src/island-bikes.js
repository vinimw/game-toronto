// Spec 0226: the set of orange rental bikes that stands beside memory 26 on Centre Island: six of them side by side in a low steel rack, all facing the lawn. A bike is a few tubes,
// two wheels, a saddle, a handlebar and a basket in front, in one vertex-coloured mesh with the other park props. Plan and spot: src/island-memory.js.
import * as THREE from 'three';
import {createMesher,box,compose,rod} from './dressing-mesher.js';
import {sharedDressingResources} from './entrance-dressing.js';
import {groundY} from './toronto-ground.js';
import {ISLAND_BIKES,ISLAND_BIKES_SECTOR} from './island-memory.js';

const ORANGE=0xe8601c,ORANGE_DARK=0xc44a12,STEEL=0x7c8288,BLACK=0x1d1f22,SADDLE=0x2b2522,BASKET=0xb98a4c,CREAM=0xece6d6;
const iron=context=>({...context,kind:0});
const wheelGeometry=new THREE.TorusGeometry(.33,.028,5,16),hubGeometry=new THREE.CylinderGeometry(.04,.04,.07,6);
const [fx,fz]=ISLAND_BIKES.facing,YAW=Math.atan2(fx,fz);

// One bike in its own frame: x along the bike (front at +x), y up, z across. `base` carries the rack position and turn.
function bike(mesher,base,across,context){
  const at=(x,y,z=0)=>[x,y,across+z],tube=(points,radius,colour,sides=4)=>rod(mesher,base,points.map(p=>at(...p)),radius,colour,iron(context),{sides});
  // wheels: a black tyre and a pale hub, either end of the frame
  for(const x of [-.55,.55]){
    mesher.add(wheelGeometry,compose(base,at(x,.34)),BLACK,iron(context));
    mesher.add(hubGeometry,compose(base,at(x,.34),[Math.PI/2,0,0]),CREAM,iron(context));
  }
  // frame: chain stay, seat tube, top tube, down tube, seat stay and the fork
  tube([[-.55,.34],[-.12,.3]],.021,ORANGE);tube([[-.12,.3],[-.22,.84]],.023,ORANGE);tube([[-.22,.8],[.38,.83]],.021,ORANGE);
  tube([[-.12,.3],[.4,.74]],.025,ORANGE_DARK);tube([[-.55,.34],[-.22,.8]],.016,ORANGE);tube([[.4,.86],[.4,.68],[.55,.34]],.02,STEEL);
  // saddle, stem and handlebar, a basket on the front and a mudguard over the back wheel
  box(mesher,base,at(-.24,.9),[.22,.045,.1],SADDLE,iron(context));rod(mesher,base,[at(-.22,.82),at(-.23,.89)],.014,STEEL,iron(context),{sides:4});
  tube([[.4,.86],[.36,.99]],.015,STEEL);rod(mesher,base,[at(.36,.99,-.3),at(.36,.99,0),at(.36,.99,.3)],.013,BLACK,iron(context),{sides:4,segments:3});
  box(mesher,base,at(.62,.7),[.24,.16,.3],BASKET,{...context,kind:1});
  box(mesher,base,at(-.55,.62),[.5,.014,.07],ORANGE_DARK,iron(context),[0,0,-.28]);
  // the stand: one foot low at the side that rests it on the rack
  rod(mesher,base,[at(-.1,.3,.05),at(-.1,.06,.2)],.012,STEEL,iron(context),{sides:4});
}

export function islandBikesObstacles(){
  const {centre,halfAlong,halfAcross,height}=ISLAND_BIKES;
  return [{id:'island-bikes:rack',kind:'furniture',sector:ISLAND_BIKES_SECTOR,x:centre[0],z:centre[1],halfX:halfAcross,halfZ:halfAlong,yaw:YAW,height}];
}

export function buildIslandBikes(sector){
  if(sector!==ISLAND_BIKES_SECTOR)return null;
  const {centre:[x,z],count,pitch,halfAlong,halfAcross,height}=ISLAND_BIKES,mesher=createMesher();
  const y=Math.min(groundY(x,z),groundY(x+fx*1,z+fz*1),groundY(x-fx*1,z-fz*1))-.02;
  // The bike's own x runs along its front; the frame is turned so that front points along `facing`: local x -> facing.
  const base=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,YAW-Math.PI/2,0)),new THREE.Vector3(1,1,1));
  const context={ground:y};
  for(let i=0;i<count;i++)bike(mesher,base,(i-(count-1)/2)*pitch,context);
  // the rack: two low steel rails, in front of the front wheels and behind the back ones, on short legs
  for(const sx of [-.45,.5]){
    box(mesher,base,[sx,.17,0],[.04,.04,count*pitch+.1],STEEL,iron(context));
    for(const e of [-1,1])box(mesher,base,[sx,.085,e*(count*pitch/2+.02)],[.04,.17,.04],STEEL,iron(context));
  }
  const geometry=mesher.build(),root=new THREE.Group(),mesh=new THREE.Mesh(geometry,sharedDressingResources().props);
  root.name='toronto:island-bikes';mesh.name='toronto:island-bikes-rack';mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  // `facing` is (fx,fz): along-the-bike is that way, across is its right-hand normal.
  const corner=(a,b)=>[x+fx*a-fz*b,z+fz*a+fx*b];
  const points=[[-halfAlong,-halfAcross],[halfAlong,-halfAcross],[halfAlong,halfAcross],[-halfAlong,halfAcross]].map(([a,b])=>corner(a,b));
  return {root,triangles:geometry.attributes.position.count/3,obstacles:islandBikesObstacles(),
    cameraObstacles:[{kind:'furniture',id:'island-bikes',points,minHeight:y,height:y+height}],
    dispose(){root.removeFromParent();geometry.dispose();}};
}
