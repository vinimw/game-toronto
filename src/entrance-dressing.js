import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {leafGlow} from './park-surface-finish.js';
import {createFoliageAtlas,createGroundShadowTexture,createSignTexture,createWireTexture} from './entrance-dressing-textures.js';
import {compose,createMesher} from './dressing-mesher.js';
import {bed,bench,bin,fenceBay,lamp,log,rock,sign,signpost,table} from './dressing-props.js';
import {bushCards,buffers,groundCover,toGeometry} from './dressing-foliage.js';

// Wraps a material's compile hook so several patches can stack.
function patch(material,key,apply){
  const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=(shader,renderer)=>{previous?.call(material,shader,renderer);apply(shader);};
  material.customProgramCacheKey=()=>key+'|'+previousKey();
  return material;
}
const noiseGlsl=`
  float dHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float dNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(dHash(i),dHash(i+vec2(1.,0.)),f.x),mix(dHash(i+vec2(0.,1.)),dHash(i+vec2(1.,1.)),f.x),f.y);
  }
`;
// Cards and blades are lit by their authored normals on both faces.
const fixedNormals=material=>patch(material,'dress-normals',shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection = 1.0;');
});
// World position and surface kind for the finishing passes below.
const worldVaryings=(shader,withKind)=>{
  shader.vertexShader=`varying vec3 vDressPos;varying vec2 vDressUv;${withKind?'attribute float aKind;varying float vKind;':''}\n`+
    shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vDressPos=(modelMatrix*vec4(transformed,1.)).xyz;vDressUv=uv;${withKind?'vKind=aKind;':''}`);
  shader.fragmentShader=`varying vec3 vDressPos;varying vec2 vDressUv;${withKind?'varying float vKind;':''}\n${noiseGlsl}\n`+shader.fragmentShader;
};

// Wood grain, scratched iron, speckled stone and a glowing lantern pane, all
// from the per-vertex kind and metric uvs. No textures.
const propsFinish=material=>patch(material,'dress-props',shader=>{
  worldVaryings(shader,true);
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      float kindId=floor(vKind+.5);
      if(kindId<.5){
        diffuseColor.rgb*=.9+.18*dNoise(vDressUv*vec2(2.,70.));
      }else if(kindId<1.5){
        float grain=dNoise(vec2(vDressUv.x*1.4,vDressUv.y*44.))*.55+dNoise(vec2(vDressUv.x*.35,vDressUv.y*11.))*.45;
        float knot=smoothstep(.84,.96,dNoise(vDressUv*vec2(.8,16.)+3.));
        diffuseColor.rgb*=(.76+.46*grain)*(1.-.25*knot);
      }else if(kindId<2.5){
        float speck=dNoise(vDressPos.xz*2.3+vDressPos.y*1.9)*.55+dNoise(vDressPos.xz*9.+vDressPos.y*7.)*.45;
        diffuseColor.rgb*=.76+.42*speck;
      }else if(kindId>3.5&&kindId<4.5){
        diffuseColor.rgb=mix(vec3(1.,.9,.62),vec3(1.,.97,.8),dNoise(vDressPos.xz*20.));
      }else if(kindId>5.5){
        float coat=dNoise(vDressPos.xz*14.+vDressPos.y*9.)*.55+dNoise(vDressPos.xz*43.+vDressPos.y*31.)*.45;
        diffuseColor.rgb*=.78+.42*coat;
      }`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=kindId<.5?.4:kindId<1.5?.78:kindId<2.5?.93:kindId<4.5?.3:.95;`)
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=kindId<.5?.3:0.;`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(kindId>3.5&&kindId<4.5)totalEmissiveRadiance+=vec3(1.,.84,.5)*.6;`);
});
// Large patches of light and shade across the foliage, so no two shrubs read alike.
const foliageFinish=material=>patch(material,'dress-foliage',shader=>{
  worldVaryings(shader,false);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float patchTone=dNoise(vDressPos.xz*1.1)*.6+dNoise(vDressPos.xz*4.7+vDressPos.y*2.)*.4;
    diffuseColor.rgb*=mix(vec3(.86,.95,.84),vec3(1.14,1.09,.88),patchTone);`);
});

// Materials and canvas textures. The arrival owns its own; streamed cells
// share one set so each cell costs geometry only.
export function createDressingResources(){
  const props=propsFinish(fixedNormals(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0,side:THREE.DoubleSide})));
  const foliage=new THREE.MeshStandardMaterial({
    map:createFoliageAtlas(),vertexColors:true,alphaTest:.42,side:THREE.DoubleSide,roughness:.9});
  foliage.transparent=false;fixedNormals(foliage);foliageFinish(foliage);leafGlow(foliage);
  const wire=new THREE.MeshStandardMaterial({map:createWireTexture(),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.7});
  const sign=new THREE.MeshStandardMaterial({map:createSignTexture(),roughness:.74});
  const shade=new THREE.MeshBasicMaterial({map:createGroundShadowTexture(),color:0x0d1a0a,transparent:true,opacity:.62,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  const all=new Set();
  for(const material of [props,foliage,wire,sign,shade]){all.add(material);if(material.map)all.add(material.map);}
  return {props,foliage,wire,sign,shade,all,dispose(){for(const resource of all)resource.dispose();}};
}
let sharedResources=null;
export const sharedDressingResources=()=>sharedResources??=createDressingResources();
export function releaseSharedDressingResources(){sharedResources?.dispose();sharedResources=null;}

// Soft dark ellipses on the soil under each piece: a stand-in for contact
// shadow that grounds shrubs, stones and furniture without a shadow pass.
export function groundShade(spots,terrain){
  if(!spots.length)return null;
  const positions=[],uvs=[],indices=[];
  for(const [x,z,radius] of spots){
    const base=positions.length/3;
    for(const [sx,sz,u,v] of [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]]){
      const px=x+sx*radius,pz=z+sz*radius;
      positions.push(px,terrain.at(px,pz)+.03,pz);uvs.push(u,v);
    }
    indices.push(base,base+2,base+1,base,base+3,base+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  return geometry;
}

// Builds a dressing group: solids (one draw), foliage cards (one), contact
// shade (one), plus the sign and wire panel when the plan has them.
// `shrubs` ({geometry,material}, optional) swaps every other shrub for an instance of the
// shared Devongreen model; without it, or for small shrubs, the procedural cards stay.
export const devongreenShrub=(bush,index)=>index%2===0&&bush.size>=.75;
export function buildEntranceDressing(plan,terrain,{high=true,resources=createDressingResources(),shrubs=null}={}){
  const group=new THREE.Group();group.name='north-entrance-dressing';
  const solid=createMesher(),cards=buffers(),raw=buffers(),wire=buffers(),spots=[];
  const groundAt=(x,z)=>terrain.at(x,z);
  const placeBase=(x,z,yaw,lift=0)=>new THREE.Matrix4().compose(new THREE.Vector3(x,groundAt(x,z)+lift,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0)),new THREE.Vector3(1,1,1));
  let signMatrix=null;
  const spotRadius={bench:1.15,lamp:.55,bin:.6,sign:1.9,signpost:.5,table:1.5,log:1.1};
  for(const item of plan.furniture){
    const y=Math.min(groundAt(item.x,item.z),groundAt(item.x+Math.sin(item.yaw)*.5,item.z+Math.cos(item.yaw)*.5),
      groundAt(item.x-Math.sin(item.yaw)*.5,item.z-Math.cos(item.yaw)*.5))-.02;
    const base=placeBase(item.x,item.z,item.yaw,y-groundAt(item.x,item.z)),context={ground:y};
    if(item.type==='bench')bench(solid,base,context);
    else if(item.type==='lamp')lamp(solid,base,context,item.banners);
    else if(item.type==='bin')bin(solid,base,context);
    else if(item.type==='sign'){sign(solid,base,context);signMatrix=base;}
    else if(item.type==='signpost')signpost(solid,base,context);
    else if(item.type==='table')table(solid,base,context);
    else if(item.type==='log')log(solid,base,context);
    spots.push([item.x,item.z,spotRadius[item.type],1]);
  }
  for(const fence of plan.fences){
    const ya=groundAt(fence.a[0],fence.a[1]),yb=groundAt(fence.b[0],fence.b[1]);
    const middle=groundAt(fence.x,fence.z),slope=Math.atan2(yb-ya,fence.length);
    // Local +x runs along the fence from a to b.
    const base=placeBase(fence.x,fence.z,fence.yaw,middle-groundAt(fence.x,fence.z));
    const along=new THREE.Vector3(Math.cos(fence.yaw),0,-Math.sin(fence.yaw));
    fenceBay(solid,base,fence.length,slope,{ground:middle-.05},
      [[fence.a[0],ya,fence.a[1]],[fence.b[0],yb,fence.b[1]]]);
    const half=fence.length/2,count=wire.positions.length/3;
    for(const [s,y0] of [[-1,ya],[1,yb]]){
      const x=fence.x+along.x*half*s,z=fence.z+along.z*half*s;
      for(const [h,v] of [[.16,0],[.9,1]]){
        wire.positions.push(x,y0+h,z);wire.normals.push(0,1,0);wire.colors.push(1,1,1);
        wire.uvs.push((s+1)/2*fence.length/.12,v*.74/.12);
      }
    }
    wire.indices.push(count,count+1,count+3,count,count+3,count+2);
  }
  for(const item of plan.rocks){
    rock(solid,item.x,groundAt(item.x,item.z)-.05,item.z,item);
    spots.push([item.x,item.z,item.scale*1.15,1]);
  }
  for(const item of plan.beds??[]){
    bed(solid,item.x,groundAt(item.x,item.z),item.z,item);
    spots.push([item.x,item.z,item.radius*1.25,1]);
  }
  const planted=[];
  plan.bushes.forEach((bush,index)=>{
    if(shrubs&&devongreenShrub(bush,index))planted.push(bush);
    else bushCards(cards,solid,bush,groundAt(bush.x,bush.z),high);
    spots.push([bush.x,bush.z,bush.size*1.45,1]);
  });
  groundCover(raw,cards,plan,terrain);

  const solidGeometry=(()=>{
    const main=solid.build(),extra=toGeometry(raw)?.toNonIndexed();
    return main&&extra?mergeGeometries([main,extra]):main??extra;
  })();
  if(solidGeometry){
    const props=new THREE.Mesh(solidGeometry,resources.props);
    props.name='entrance-props';props.castShadow=true;props.receiveShadow=true;group.add(props);
  }
  const shadeGeometry=groundShade(spots,terrain);
  if(shadeGeometry){
    const shade=new THREE.Mesh(shadeGeometry,resources.shade);
    shade.name='entrance-contact-shade';shade.renderOrder=1;group.add(shade);
  }
  const foliageGeometry=toGeometry(cards);
  if(foliageGeometry){
    const foliage=new THREE.Mesh(foliageGeometry,resources.foliage);
    foliage.name='entrance-foliage';foliage.receiveShadow=true;group.add(foliage);
  }
  if(planted.length){
    const instances=new THREE.InstancedMesh(shrubs.geometry,shrubs.material,planted.length),matrix=new THREE.Matrix4();
    planted.forEach((bush,index)=>{
      // A stylised hosta is about 1.4 m across: scale it up to the footprint of the shrub it replaces.
      const scale=.55+bush.size*.62;
      matrix.compose(new THREE.Vector3(bush.x,groundAt(bush.x,bush.z)-.03,bush.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0,bush.yaw,0)),new THREE.Vector3(scale,scale*(.92+(index%3)*.08),scale));
      instances.setMatrixAt(index,matrix);
    });
    instances.name='entrance-devongreen';instances.receiveShadow=true;instances.castShadow=false;
    instances.instanceMatrix.needsUpdate=true;instances.computeBoundingSphere();group.add(instances);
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
  group.traverse(mesh=>{if(mesh.isMesh)triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*(mesh.count??1);});
  return {group,triangles,drawCalls:group.children.length,resources};
}

