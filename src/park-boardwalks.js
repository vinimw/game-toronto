import * as THREE from 'three';
import {createMesher,KIND,compose} from './dressing-mesher.js';
import {createDressingResources} from './entrance-dressing.js';
import {disposeScene} from './scene-resources.js';
import {pathWidth} from './visual-settings.js';

// Wooden walkways mapped in OSM (surface=wood): the Grenadier Pond boardwalks and the small
// timber bridges. They were drawn as bare dirt trail; here they get planks, side beams and,
// on mapped bridges, low rails. Geometry follows the OSM centre line and the terrain.
const CELL=160,PLANK=.34;
const planks=[0x9a7448,0x8d6a41,0xa37d50,0x86643d],beam=0x6c4e31;
const unit=new THREE.BoxGeometry(1,1,1);

export const boardwalkWays=world=>world.features.filter(f=>f.kind==='path'&&f.tags?.surface==='wood'&&
  ['path','footway','cycleway','pedestrian'].includes(f.tags.highway));
const boardwalkWidth=feature=>Math.max(1.5,Math.min(3,Number.parseFloat(feature.tags.width)||pathWidth(feature)*.85));

// Sectors: ways grouped into square cells so only the nearby ones are drawn.
export function cellSectors(prefix,features){
  const cells=new Map();
  for(const feature of features)
    for(const [x,z] of feature.points){
      const key=Math.floor(x/CELL)+':'+Math.floor(z/CELL),list=cells.get(key)??new Set();
      list.add(feature);cells.set(key,list);
    }
  return [...cells].map(([key,members])=>{
    const [ix,iz]=key.split(':').map(Number);
    return {id:prefix+key,bounds:[ix*CELL,iz*CELL,(ix+1)*CELL,(iz+1)*CELL],features:[...members]};
  });
}
export const boardwalkSectors=world=>cellSectors('high-park:boardwalk:',boardwalkWays(world));

export async function buildBoardwalks(world,sector,{frame=null,signal=null}={}){
  const resources=createDressingResources(),terrain=world.terrain,mesher=createMesher(),base=new THREE.Matrix4();
  resources.sign.map.dispose();resources.sign.dispose();resources.all.delete(resources.sign.map);resources.all.delete(resources.sign);
  const root=new THREE.Group();root.name=sector.id;
  const [west,north,east,south]=sector.bounds;
  const inCell=([x,z])=>x>=west&&x<east&&z>=north&&z<south;
  const wood={kind:KIND.wood};
  let plankCount=0;
  for(const feature of sector.features){
    const width=boardwalkWidth(feature),bridge=feature.tags.bridge==='yes';
    const pts=feature.points;
    // Walk the centre line in plank-sized steps; each plank sits on the terrain, tilted along the slope.
    let carried=0;
    for(let i=1;i<pts.length;i++){
      const [ax,az]=pts[i-1],[bx,bz]=pts[i],length=Math.hypot(bx-ax,bz-az);
      if(length<1e-6)continue;
      const dx=(bx-ax)/length,dz=(bz-az)/length,yaw=Math.atan2(-dz,dx);
      for(let s=PLANK/2-carried;s<length;s+=PLANK){
        const x=ax+dx*s,z=az+dz*s;
        carried=0;
        if(!inCell([x,z]))continue;
        const y0=terrain.at(x-dx*.4,z-dz*.4),y1=terrain.at(x+dx*.4,z+dz*.4),y=terrain.at(x,z)+.075;
        const pitch=Math.atan2(y1-y0,.8);
        const shade=planks[(plankCount++*7)%planks.length];
        // Planks lie across the walkway (long side perpendicular to travel).
        mesher.add(unit,compose(base,[x,y,z],[0,yaw,-pitch],[PLANK-.035,.06,width]),shade,{...wood,tone:((plankCount*13)%9-4)*.012});
      }
      carried=((length-(PLANK/2-carried))%PLANK+PLANK)%PLANK;
    }
    // Side beams under both edges and, on bridges, posts with a top rail.
    for(let i=1;i<pts.length;i++){
      const [ax,az]=pts[i-1],[bx,bz]=pts[i],length=Math.hypot(bx-ax,bz-az);
      if(length<1e-6)continue;
      const mx=(ax+bx)/2,mz=(az+bz)/2;
      if(!inCell([mx,mz]))continue;
      const dx=(bx-ax)/length,dz=(bz-az)/length,yaw=Math.atan2(-dz,dx),nx=-dz,nz=dx;
      const ya=terrain.at(ax,az)+.04,yb=terrain.at(bx,bz)+.04,pitch=Math.atan2(yb-ya,length);
      for(const side of [-1,1]){
        const ox=nx*side*(width/2-.05),oz=nz*side*(width/2-.05);
        mesher.add(unit,compose(base,[mx+ox,(ya+yb)/2+.015,mz+oz],[0,yaw,-pitch],[length,.14,.1]),beam,wood);
      }
      if(bridge)for(let s=0;s<=length;s+=Math.max(1.5,length/Math.ceil(length/2))){
        const x=ax+dx*s,z=az+dz*s,y=terrain.at(x,z)+.075;
        for(const side of [-1,1]){
          const ox=nx*side*(width/2-.05),oz=nz*side*(width/2-.05);
          mesher.add(unit,compose(base,[x+ox,y+.5,z+oz],[0,yaw,0],[.1,1,.1]),beam,wood);
        }
      }
      if(bridge)for(const side of [-1,1]){
        const ox=nx*side*(width/2-.05),oz=nz*side*(width/2-.05);
        mesher.add(unit,compose(base,[mx+ox,(ya+yb)/2+.98,mz+oz],[0,yaw,-pitch],[length,.07,.1]),beam,wood);
      }
    }
    if(frame){
      await frame();
      if(signal?.aborted){disposeScene(root);resources.dispose();signal.throwIfAborted();}
    }
  }
  const geometry=mesher.build();
  if(geometry){
    const mesh=new THREE.Mesh(geometry,resources.props);
    mesh.name='boardwalk';mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh);
  }
  return {root,resources,triangles:(geometry?.attributes.position.count??0)/3};
}
