import * as THREE from 'three';
import {createMesher,KIND,compose} from './dressing-mesher.js';
import {createDressingResources} from './entrance-dressing.js';
import {cellSectors} from './park-boardwalks.js';
import {disposeScene} from './scene-resources.js';

// OSM `highway=steps`: until now drawn as a plain trail. Each way becomes a run of treads that
// follow the terrain, so the climb reads as stairs. The walk itself stays on the terrain surface.
const TREAD=.34,unit=new THREE.BoxGeometry(1,1,1);
const finish={wood:[0x8d6a41,KIND.wood],metal:[0x70757b,KIND.iron],concrete:[0xaaa59a,KIND.stone],default:[0x9a958a,KIND.stone]};

export const stepWays=world=>world.features.filter(f=>f.kind==='path'&&f.tags?.highway==='steps'&&f.points.length>=2);
export const stepSectors=world=>cellSectors('high-park:steps:',stepWays(world));
const stepWidth=feature=>Math.max(1.2,Math.min(3.5,Number.parseFloat(feature.tags.width)||1.8));

export async function buildSteps(world,sector,{frame=null,signal=null}={}){
  const resources=createDressingResources(),terrain=world.terrain,mesher=createMesher(),base=new THREE.Matrix4();
  resources.sign.map.dispose();resources.sign.dispose();resources.all.delete(resources.sign.map);resources.all.delete(resources.sign);
  const root=new THREE.Group();root.name=sector.id;
  const [west,north,east,south]=sector.bounds;
  let count=0;
  for(const feature of sector.features){
    const [color,kind]=finish[feature.tags.surface]??finish.default,width=stepWidth(feature),points=feature.points;
    let carried=0;
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],length=Math.hypot(bx-ax,bz-az);
      if(length<1e-6)continue;
      const dx=(bx-ax)/length,dz=(bz-az)/length,yaw=Math.atan2(-dz,dx);
      for(let s=TREAD/2-carried;s<length;s+=TREAD){
        const x=ax+dx*s,z=az+dz*s;
        if(x<west||x>=east||z<north||z>=south)continue;
        const top=terrain.at(x,z)+.07,rise=Math.max(.14,Math.abs(terrain.at(x+dx*TREAD,z+dz*TREAD)-terrain.at(x-dx*TREAD,z-dz*TREAD))/2);
        mesher.add(unit,compose(base,[x,top-rise/2-.04,z],[0,yaw,0],[TREAD-.025,rise+.08,width]),color,{kind,tone:((count++*11)%7-3)*.012});
      }
      carried=((length-(TREAD/2-carried))%TREAD+TREAD)%TREAD;
    }
    if(frame){
      await frame();
      if(signal?.aborted){disposeScene(root);resources.dispose();signal.throwIfAborted();}
    }
  }
  const geometry=mesher.build();
  if(geometry){const mesh=new THREE.Mesh(geometry,resources.props);mesh.name='steps';mesh.receiveShadow=true;root.add(mesh);}
  return {root,resources,triangles:(geometry?.attributes.position.count??0)/3};
}
