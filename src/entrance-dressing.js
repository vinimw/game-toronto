import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded} from './geo.js';
import {leafGlow} from './park-surface-finish.js';
import {foliageTiles,createFoliageAtlas,createWireTexture,createSignTexture} from './entrance-dressing-textures.js';

const wood=[0xa56f3d,0x9a6638,0xb07a45,0x94613a,0xa8723f];
const iron=0x213529,darkWood=0x6a4228,stone=0x8c867b;
const leafGreens=[0x5f8a3c,0x7aa545,0x4c7b3a,0x93b552,0x6c9442];
const keep=new Set(['position','normal','uv','color']);

// Accumulates vertex-coloured primitives into one non-indexed geometry.
function createMesher(){
  const parts=[];
  const colour=new THREE.Color(),position=new THREE.Vector3(),normal=new THREE.Vector3();
  return {
    // `ground` darkens vertices near the soil (a cheap contact shadow); `paint`
    // may replace the colour per vertex from world position and normal.
    add(source,matrix,color,{ground=null,paint=null,tone=0}={}){
      const geometry=source.index?source.toNonIndexed():source.clone();
      geometry.applyMatrix4(matrix);
      const count=geometry.attributes.position.count,colors=new Float32Array(count*3);
      colour.set(color);
      for(let i=0;i<count;i++){
        position.fromBufferAttribute(geometry.attributes.position,i);
        normal.fromBufferAttribute(geometry.attributes.normal,i);
        let r=colour.r,g=colour.g,b=colour.b;
        if(paint)[r,g,b]=paint(position,normal,[r,g,b]);
        let shade=1+tone;
        if(ground!==null)shade*=.66+.34*THREE.MathUtils.clamp((position.y-ground)/.8,0,1);
        colors.set([r*shade,g*shade,b*shade],i*3);
      }
      geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      for(const name of Object.keys(geometry.attributes))if(!keep.has(name))geometry.deleteAttribute(name);
      parts.push(geometry);
    },
    build:()=>parts.length?mergeGeometries(parts):null,
  };
}

const unit=new THREE.BoxGeometry(1,1,1);
function compose(base,[x,y,z],[rx,ry,rz]=[0,0,0],[sx,sy,sz]=[1,1,1]){
  const local=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));
  return base.clone().multiply(local);
}
const box=(mesher,base,at,size,color,context,rotation)=>mesher.add(unit,compose(base,at,rotation,size),color,context);
const cylinder=(mesher,base,at,top,bottom,height,sides,color,context)=>
  mesher.add(new THREE.CylinderGeometry(top,bottom,height,sides),compose(base,at),color,context);

function bench(mesher,base,context){
  for(let i=0;i<5;i++)box(mesher,base,[0,.46,-.18+i*.09],[1.9,.035,.075],wood[i],context);
  for(let i=0;i<3;i++)box(mesher,base,[0,.66+i*.1,-.25-i*.03],[1.9,.075,.03],wood[(i+2)%5],context,[-.22,0,0]);
  for(const x of [-.82,.82]){
    box(mesher,base,[x,.23,.2],[.05,.46,.05],iron,context);
    box(mesher,base,[x,.47,-.23],[.05,.95,.05],iron,context,[-.12,0,0]);
    box(mesher,base,[x,.69,.04],[.05,.045,.52],iron,context);
    box(mesher,base,[x,.43,-.02],[.05,.04,.5],iron,context);
  }
}

function lamp(mesher,base,context,banners){
  cylinder(mesher,base,[0,.17,0],.09,.18,.34,8,iron,context);
  cylinder(mesher,base,[0,1.9,0],.055,.07,3.1,8,iron,context);
  cylinder(mesher,base,[0,.9,0],.095,.095,.07,8,0x2c4636,context);
  cylinder(mesher,base,[0,3.5,0],.12,.2,.09,6,iron,context);
  cylinder(mesher,base,[0,3.8,0],.17,.215,.5,6,0xfbe6a9,context);
  cylinder(mesher,base,[0,4.12,0],.03,.27,.2,6,iron,context);
  cylinder(mesher,base,[0,4.28,0],.03,.03,.1,6,iron,context);
  if(banners){
    box(mesher,base,[0,3.2,0],[1.0,.04,.04],iron,context);
    for(const x of [-.38,.38]){
      box(mesher,base,[x,2.7,0],[.3,.78,.015],0x5f8d68,context);
      box(mesher,base,[x,2.78,.012],[.13,.13,.012],0xefe6c8,context,[0,0,Math.PI/4]);
    }
  }
}

function bin(mesher,base,context){
  cylinder(mesher,base,[0,.4,0],.3,.25,.8,10,0x22392a,context);
  cylinder(mesher,base,[0,.5,0],.31,.31,.06,10,0x31503c,context);
  cylinder(mesher,base,[0,.83,0],.32,.32,.06,10,0x16261d,context);
}

function sign(mesher,base,context){
  for(const x of [-1.35,1.35])box(mesher,base,[x,1.25,0],[.26,2.5,.26],darkWood,context);
  box(mesher,base,[0,2.3,0],[3.05,.22,.3],0x7a4d2d,context);
  box(mesher,base,[0,1.4,-.02],[2.5,1.4,.1],0x1d3a2b,context);
  box(mesher,base,[0,2.1,.04],[2.5,.07,.14],0x7a4d2d,context);
  box(mesher,base,[0,.7,.04],[2.5,.07,.14],0x7a4d2d,context);
  mesher.add(new THREE.ConeGeometry(2.2,.55,4).rotateY(Math.PI/4),compose(base,[0,2.8,0],[0,0,0],[1,1,.52]),0x34553b,context);
  for(let i=0;i<7;i++){
    const x=-1.0+i*.34;
    mesher.add(new THREE.IcosahedronGeometry(.17,1),compose(base,[x,.1,.55+(i%2)*.1],[0,i,0],[1,.62,.85]),
      i%3?0xa8a295:0x8f8a7e,context);
  }
}

function hash(x,y,z){
  const value=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;
  return value-Math.floor(value);
}
function rock(mesher,x,y,z,item){
  const source=new THREE.IcosahedronGeometry(1,2);
  const position=source.attributes.position;
  for(let i=0;i<position.count;i++){
    const direction=new THREE.Vector3().fromBufferAttribute(position,i).normalize();
    const bump=1+(hash(Math.round(direction.x*40),Math.round(direction.y*40),Math.round(direction.z*40))-.5)*.34;
    position.setXYZ(i,direction.x*bump,direction.y*bump,direction.z*bump);
  }
  source.computeVertexNormals();
  const scale=item.scale;
  mesher.add(source,compose(new THREE.Matrix4(),[x,y+.18*scale,z],[0,item.yaw,0],[.8*scale,.55*scale,.65*scale]),stone,{
    paint:(point,normal,[r,g,b])=>{
      const moss=THREE.MathUtils.smoothstep(normal.y,.45,.85)*.45;
      const k=.78+.3*THREE.MathUtils.clamp((point.y-y)/(.7*scale),0,1);
      return [(r*(1-moss)+.17*moss)*k,(g*(1-moss)+.3*moss)*k,(b*(1-moss)+.1*moss)*k];
    },ground:y-.3,
  });
}

// One cluster of leaf cards over a dark opaque core. Normals point away from
// the centre, so the cluster shades like a rounded mass instead of flat cards.
function bushCards(cards,solid,item,groundY,high){
  const rand=seeded(Math.round(item.x*73+item.z*41)+item.variant*7);
  const radius=item.size,height=radius*(.95+rand()*.3),centreY=groundY+height*.42;
  solid.add(new THREE.IcosahedronGeometry(1,1),compose(new THREE.Matrix4(),[item.x,centreY-.05,item.z],[0,item.yaw,0],[radius*.7,height*.48,radius*.7]),0x365a30,{ground:groundY});
  const count=Math.round((high?30:20)+radius*10);
  const add=(tile,direction,distance,size,color,roll)=>{
    const normal=direction.clone();
    const t1=Math.abs(normal.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0).cross(normal).normalize();
    const t2=normal.clone().cross(t1);
    const c=Math.cos(roll),s=Math.sin(roll);
    const a=t1.clone().multiplyScalar(c).addScaledVector(t2,s).multiplyScalar(size/2);
    const b=t2.clone().multiplyScalar(c).addScaledVector(t1,-s).multiplyScalar(size/2);
    const centre=new THREE.Vector3(item.x+direction.x*radius*distance,
      Math.max(groundY+.12,centreY+direction.y*height*.62*distance),item.z+direction.z*radius*distance);
    const shade=new THREE.Vector3(direction.x,direction.y*.75+.4,direction.z).normalize();
    const [u0,v0,u1,v1]=tile,inset=.012;
    const corners=[[-1,-1,u0+inset,v0+inset],[1,-1,u1-inset,v0+inset],[1,1,u1-inset,v1-inset],[-1,1,u0+inset,v1-inset]];
    const base=cards.positions.length/3;
    for(const [su,sv,u,v] of corners){
      cards.positions.push(centre.x+a.x*su+b.x*sv,centre.y+a.y*su+b.y*sv,centre.z+a.z*su+b.z*sv);
      cards.normals.push(shade.x,shade.y,shade.z);cards.colors.push(...color);cards.uvs.push(u,v);
    }
    cards.indices.push(base,base+1,base+2,base,base+2,base+3);
  };
  const tint=new THREE.Color();
  for(let i=0;i<count;i++){
    const theta=rand()*Math.PI*2,phi=Math.acos(1-rand()*1.12);
    const direction=new THREE.Vector3(Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta));
    tint.setHex(leafGreens[Math.floor(rand()*leafGreens.length)]);
    const light=.78+.5*(direction.y*.5+.5)+(rand()-.5)*.14;
    add(foliageTiles.leaves,direction,.78+rand()*.24,(.62+rand()*.4)*(.85+radius*.3),
      [tint.r*light,tint.g*light,tint.b*light],rand()*Math.PI*2);
  }
  if(item.flowering){
    for(let i=0;i<(high?11:7);i++){
      const theta=rand()*Math.PI*2,phi=Math.acos(1-rand()*.8);
      const direction=new THREE.Vector3(Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta));
      const pink=rand()<.18,light=.92+rand()*.1;
      add(foliageTiles.hydrangea,direction,.98+rand()*.12,.5+rand()*.22,pink?[light,light*.9,light*.94]:[light,light,light*.97],rand()*Math.PI*2);
    }
  }
}

// Ground cover: bent three-blade grass tufts and crossed flower cards.
function groundCover(raw,cards,plan,terrain){
  const rand=seeded(4242);
  const tint=new THREE.Color();
  for(const tuft of plan.tufts){
    const y=terrain.at(tuft.x,tuft.z),blades=13+Math.floor(rand()*5);
    tint.setHSL(.2+tuft.tone*.07,.42+tuft.tone*.14,.38+tuft.tone*.14);
    for(let i=0;i<blades;i++){
      const angle=tuft.yaw+i*2.399+rand()*.4,lean=angle+rand()*1.3;
      const height=(.08+rand()*.14)*tuft.scale,width=.03*tuft.scale;
      const bx=tuft.x+Math.cos(angle)*.1*tuft.scale*rand(),bz=tuft.z+Math.sin(angle)*.1*tuft.scale*rand();
      const tip=[bx+Math.cos(lean)*height*.42,y+height,bz+Math.sin(lean)*height*.42];
      const side=[-Math.sin(angle)*width,0,Math.cos(angle)*width];
      const base=raw.positions.length/3;
      raw.positions.push(bx-side[0],y-.01,bz-side[2],bx+side[0],y-.01,bz+side[2],...tip);
      for(let v=0;v<3;v++){
        raw.normals.push(0,1,0);
        const k=v<2?.55:1.12;
        raw.colors.push(tint.r*k,tint.g*k,tint.b*k);
      }
      raw.indices.push(base,base+1,base+2);
    }
  }
  const crossed=[[1,0],[0,1]];
  for(const flower of plan.flowers){
    const y=terrain.at(flower.x,flower.z),size=.66*flower.scale,tile=foliageTiles[flower.kind];
    const shade=.88+rand()*.12,tint=flower.tint??[1,1,1];
    for(const [cx,cz] of crossed){
      const ax=Math.cos(flower.yaw),az=Math.sin(flower.yaw);
      const dx=(ax*cx-az*cz)*size/2,dz=(az*cx+ax*cz)*size/2;
      const base=cards.positions.length/3,[u0,v0,u1,v1]=tile,inset=.012;
      const corners=[[-1,0,u0+inset,v0+inset],[1,0,u1-inset,v0+inset],[1,1,u1-inset,v1-inset],[-1,1,u0+inset,v1-inset]];
      for(const [s,h,u,v] of corners){
        cards.positions.push(flower.x+dx*s,y-.02+h*size,flower.z+dz*s);
        cards.normals.push(0,1,0);cards.colors.push(shade*tint[0],shade*tint[1],shade*tint[2]);cards.uvs.push(u,v);
      }
      cards.indices.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
}

const buffers=()=>({positions:[],normals:[],colors:[],uvs:[],indices:[]});
function toGeometry(buffer){
  if(!buffer.positions.length)return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(buffer.positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(buffer.normals,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(buffer.colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(buffer.uvs.length?buffer.uvs:new Array(buffer.positions.length/3*2).fill(0),2));
  if(buffer.indices.length)geometry.setIndex(buffer.indices);
  return geometry;
}

// Cards and blades are lit by their authored normals on both faces.
function fixedNormals(material){
  const previous=material.onBeforeCompile;
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.call(material,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection = 1.0;');
  };
  const key=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>'fixed-normals|'+key();
  return material;
}

// Builds the arrival dressing: 3 opaque draws (solids, foliage cards, sign)
// plus one translucent wire panel. Returns the group and its triangle count.
// Materials and canvas textures. The arrival owns its own; streamed cells
// share one set so each cell costs geometry only.
export function createDressingResources(){
  const props=fixedNormals(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.04,side:THREE.DoubleSide}));
  const foliage=fixedNormals(new THREE.MeshStandardMaterial({
    map:createFoliageAtlas(),vertexColors:true,alphaTest:.42,side:THREE.DoubleSide,roughness:.9}));
  foliage.transparent=false;leafGlow(foliage);
  const wire=new THREE.MeshStandardMaterial({map:createWireTexture(),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.7});
  const sign=new THREE.MeshStandardMaterial({map:createSignTexture(),roughness:.74});
  const all=new Set();
  for(const material of [props,foliage,wire,sign]){all.add(material);if(material.map)all.add(material.map);}
  return {props,foliage,wire,sign,all,dispose(){for(const resource of all)resource.dispose();}};
}
let sharedResources=null;
export const sharedDressingResources=()=>sharedResources??=createDressingResources();
export function releaseSharedDressingResources(){sharedResources?.dispose();sharedResources=null;}

export function buildEntranceDressing(plan,terrain,{high=true,resources=createDressingResources()}={}){
  const group=new THREE.Group();group.name='north-entrance-dressing';
  const solid=createMesher(),cards=buffers(),raw=buffers();
  const groundAt=(x,z)=>terrain.at(x,z);
  const placeBase=(x,z,yaw,lift=0)=>new THREE.Matrix4().compose(new THREE.Vector3(x,groundAt(x,z)+lift,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0)),new THREE.Vector3(1,1,1));
  let signMatrix=null;
  for(const item of plan.furniture){
    const y=Math.min(groundAt(item.x,item.z),groundAt(item.x+Math.sin(item.yaw)*.5,item.z+Math.cos(item.yaw)*.5),
      groundAt(item.x-Math.sin(item.yaw)*.5,item.z-Math.cos(item.yaw)*.5))-.02;
    const base=placeBase(item.x,item.z,item.yaw,y-groundAt(item.x,item.z)),context={ground:y};
    if(item.type==='bench')bench(solid,base,context);
    else if(item.type==='lamp')lamp(solid,base,context,item.banners);
    else if(item.type==='bin')bin(solid,base,context);
    else if(item.type==='sign'){sign(solid,base,context);signMatrix=base;}
  }
  const wire=buffers();
  for(const fence of plan.fences){
    const ya=groundAt(fence.a[0],fence.a[1]),yb=groundAt(fence.b[0],fence.b[1]);
    const middle=groundAt(fence.x,fence.z),slope=Math.atan2(yb-ya,fence.length);
    // Local +x runs along the fence from a to b.
    const base=placeBase(fence.x,fence.z,fence.yaw,middle-groundAt(fence.x,fence.z)),context={ground:middle-.05};
    const along=new THREE.Vector3(Math.cos(fence.yaw),0,-Math.sin(fence.yaw));
    for(const [rail,y] of [[0,.38],[1,.7],[2,1.02]])
      box(solid,base,[0,y,0],[fence.length,.07,.06],wood[rail+1],context,[0,0,slope]);
    for(const end of [fence.a,fence.b]){
      const yEnd=groundAt(end[0],end[1]);
      box(solid,new THREE.Matrix4(),[end[0],yEnd+.5,end[1]],[.12,1.2,.12],0x6e472a,{ground:yEnd});
    }
    const half=fence.length/2,count=wire.positions.length/3;
    for(const [s,y0] of [[-1,ya],[1,yb]]){
      const x=fence.x+along.x*half*s,z=fence.z+along.z*half*s;
      for(const [h,v] of [[.18,0],[.88,1]]){
        wire.positions.push(x,y0+h,z);wire.normals.push(0,1,0);wire.colors.push(1,1,1);
        wire.uvs.push((s+1)/2*fence.length/.12,v*.7/.12);
      }
    }
    wire.indices.push(count,count+1,count+3,count,count+3,count+2);
  }
  for(const item of plan.rocks)rock(solid,item.x,groundAt(item.x,item.z)-.05,item.z,item);
  for(const bush of plan.bushes)bushCards(cards,solid,bush,groundAt(bush.x,bush.z),high);
  groundCover(raw,cards,plan,terrain);

  const solidGeometry=(()=>{
    const main=solid.build(),extra=toGeometry(raw)?.toNonIndexed();
    main?.deleteAttribute('uv');extra?.deleteAttribute('uv');
    return main&&extra?mergeGeometries([main,extra]):main??extra;
  })();
  if(solidGeometry){
    const props=new THREE.Mesh(solidGeometry,resources.props);
    props.name='entrance-props';props.castShadow=true;props.receiveShadow=true;group.add(props);
  }

  const foliageGeometry=toGeometry(cards);
  if(foliageGeometry){
    const foliage=new THREE.Mesh(foliageGeometry,resources.foliage);
    foliage.name='entrance-foliage';foliage.receiveShadow=true;group.add(foliage);
  }
  if(signMatrix){
    const plane=new THREE.PlaneGeometry(2.38,1.34).applyMatrix4(compose(signMatrix,[0,1.4,.035]));
    const board=new THREE.Mesh(plane,resources.sign);
    board.name='entrance-sign';board.receiveShadow=true;group.add(board);
  }
  const wireGeometry=toGeometry(wire);
  if(wireGeometry){
    const mesh=new THREE.Mesh(wireGeometry,resources.wire);
    mesh.name='entrance-wire-mesh';group.add(mesh);
  }
  let triangles=0;
  group.traverse(mesh=>{if(mesh.isMesh)triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;});
  return {group,triangles,drawCalls:group.children.length,resources};
}
