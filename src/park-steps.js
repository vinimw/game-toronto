import * as THREE from 'three';
import {createMesher,KIND,compose} from './dressing-mesher.js';
import {createDressingResources} from './entrance-dressing.js';
import {cellSectors} from './park-boardwalks.js';
import {disposeScene} from './scene-resources.js';

// OSM `highway=steps`: until now drawn as a plain trail. Each way becomes a run of treads that
// follow the terrain, so the climb reads as stairs. The walk itself stays on the terrain surface.
const TREAD=.34,unit=new THREE.BoxGeometry(1,1,1);
// [tread, riser, kind] per surface: a lighter worn top, a darker face and a stone or timber grain.
const finish={wood:[0x9a7448,0x6c4e31,KIND.wood],metal:[0x7d8288,0x565b61,KIND.iron],concrete:[0xb4ad9e,0x8e887b,KIND.stone],default:[0xa59f90,0x7f7a6d,KIND.stone]};
const rail=0x4b4f52;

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
    const [top,face,kind]=finish[feature.tags.surface]??finish.default,width=stepWidth(feature),points=feature.points;
    const long=points.reduce((n,p,i)=>i?n+Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]):0,0)>3.5,railed=long;
    let carried=0,index=0;
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],length=Math.hypot(bx-ax,bz-az);
      if(length<1e-6)continue;
      const dx=(bx-ax)/length,dz=(bz-az)/length,yaw=Math.atan2(-dz,dx),nx=-dz,nz=dx;
      for(let s=TREAD/2-carried;s<length;s+=TREAD,index++){
        const x=ax+dx*s,z=az+dz*s;
        if(x<west||x>=east||z<north||z>=south)continue;
        const yLow=terrain.at(x-dx*TREAD,z-dz*TREAD),yHigh=terrain.at(x+dx*TREAD,z+dz*TREAD);
        const surface=terrain.at(x,z)+.07,rise=Math.max(.14,Math.abs(yHigh-yLow)/2),tone=((count++*11)%7-3)*.012;
        // Riser block, then a slightly wider worn tread on top of it.
        mesher.add(unit,compose(base,[x,surface-rise/2-.04,z],[0,yaw,0],[TREAD-.03,rise+.08,width-.08]),face,{kind,tone});
        mesher.add(unit,compose(base,[x-dx*.012,surface-.025,z-dz*.012],[0,yaw,0],[TREAD,.05,width]),top,{kind,tone:tone+.02});
        if(!railed)continue;
        const pitch=Math.atan2(yHigh-yLow,TREAD*2);
        for(const side of [-1,1]){
          const ox=nx*side*(width/2+.05),oz=nz*side*(width/2+.05);
          mesher.add(unit,compose(base,[x+ox,surface+.9,z+oz],[0,yaw,-pitch],[TREAD*1.02,.05,.05]),rail,{kind:KIND.iron});
          if(index%3===0)mesher.add(unit,compose(base,[x+ox,surface+.45,z+oz],[0,yaw,0],[.06,.92,.06]),rail,{kind:KIND.iron});
        }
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
