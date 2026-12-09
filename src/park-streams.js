import * as THREE from 'three';
import {cellSectors} from './park-boardwalks.js';
import {pondWater} from './grenadier-pond.js';

// OSM streams (Spring Creek, Wendigo Creek and the small open channels): a muddy bank and a
// shallow ribbon of water that follows the terrain. Tunnels and culverts are not in the data.
const STEP=1.6;
const streamWidth=stream=>{
  const mapped=Number.parseFloat(stream.width);
  if(Number.isFinite(mapped))return THREE.MathUtils.clamp(mapped,.6,6);
  return stream.intermittent?.8:stream.name?2.3:1.3;
};

// Waterways come as `world.waterways`; each part belongs to every cell it touches.
export const streamSectors=world=>cellSectors('high-park:streams:',(world.waterways??[]).map(stream=>({...stream})));

function ribbon(stream,terrain,width,lift,inCell){
  const positions=[],indices=[];
  const line=stream.points,samples=[];
  for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],length=Math.hypot(bx-ax,bz-az);
    for(let s=0;s<length;s+=STEP)samples.push([ax+(bx-ax)*s/length,az+(bz-az)*s/length]);
  }
  samples.push(line[line.length-1]);
  let previous=null;
  samples.forEach((at,i)=>{
    const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/length,nz=(b[0]-a[0])/length;
    const row=[-1,1].map(side=>{
      const x=at[0]+nx*side*width/2,z=at[1]+nz*side*width/2;
      return [x,terrain.at(x,z)+lift,z];
    });
    const keep=inCell(at);
    if(previous&&keep&&previous.keep){
      const base=positions.length/3;
      positions.push(...previous.row[0],...previous.row[1],...row[0],...row[1]);
      indices.push(base,base+1,base+2,base+1,base+3,base+2);
    }
    previous={row,keep};
  });
  return {positions,indices};
}

export function buildStreams(world,sector){
  const terrain=world.terrain,root=new THREE.Group();root.name=sector.id;
  const [west,north,east,south]=sector.bounds,inCell=([x,z])=>x>=west&&x<east&&z>=north&&z<south;
  const water=pondWater({color:0x78aaa4,side:THREE.DoubleSide});
  water.setQuality('balanced');
  const mud=new THREE.MeshStandardMaterial({color:0x6b5a3c,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  water.material.polygonOffset=true;water.material.polygonOffsetFactor=-3;water.material.polygonOffsetUnits=-3;
  const parts={mud:{positions:[],indices:[]},water:{positions:[],indices:[]}};
  for(const stream of sector.features){
    const width=streamWidth(stream);
    for(const [name,w,lift] of [['mud',width+.9,.045],['water',width,.075]]){
      const piece=ribbon(stream,terrain,w,lift,inCell),target=parts[name],offset=target.positions.length/3;
      target.positions.push(...piece.positions);target.indices.push(...piece.indices.map(i=>i+offset));
    }
  }
  const meshes=[];
  for(const [name,material] of [['mud',mud],['water',water.material]]){
    const {positions,indices}=parts[name];
    if(!indices.length)continue;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    // The ribbon is laid face-up whatever the winding of the source line.
    const normal=geometry.attributes.normal;
    for(let i=0;i<normal.count;i++)if(normal.getY(i)<0)normal.setXYZ(i,-normal.getX(i),-normal.getY(i),-normal.getZ(i));
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='stream-'+name;mesh.receiveShadow=true;meshes.push(mesh);root.add(mesh);
    if(name==='water')mesh.onBeforeRender=()=>water.update(performance.now()/1000);
  }
  return {root,materials:[mud,water.material],triangles:Object.values(parts).reduce((n,part)=>n+part.indices.length/3,0),meshes};
}
