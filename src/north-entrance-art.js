import {configureShadowMap} from './world-shadows.js';
import * as THREE from 'three';
import {latLonToLocal} from './geo.js';
import {densify} from './high-park-terrain.js';
import {collectResources} from './scene-resources.js';
import {realPathAppearance} from './visual-settings.js';
import {warmPathTone,leafGlow} from './park-surface-finish.js';
import {entranceDressingPlan} from './entrance-dressing-plan.js';
import {buildEntranceDressing} from './entrance-dressing.js';

// Site anchor estimated from the municipal photograph and Colborne Lodge Dr.
// The six primary trees correspond to mapped OSM points; species are art choices.
const gateAnchor={lat:43.65341778,lon:-79.46520858};
export const entranceTrees=[
  [14007226918,-32.91,-95.30,'oak-31',1.33,.3],
  [14007226919,-41.83,-104.77,'maple-43',1.30,1.8],
  [14007226920,-43.50,-110.70,'oak-67',1.34,3],
  [14007226921,-31.93,-102.86,'maple-79',1.29,.5],
  [14007226922,-26.55,-101.01,'maple-43',1.24,2.1],
  [14007226923,-23.01,-99.09,'oak-31',1.26,1.4],
  [null,-5,-102,'maple-79',1.19,1.2],
  [null,5,-116,'oak-67',1.27,2.4],
  [null,1,-91,'oak-31',1.14,2.2],
  [null,-39,-124,'maple-79',.96,1.8],
  [null,-51,-111,'maple-43',1.19,3.4],
];
export const entranceTreeObstacles=entranceTrees.map(([osmId,x,z,variant,scale],index)=>({
  id:'north-tree:'+index,osmId,x,z,kind:'tree',sector:'north-entrance',
  radius:(variant.startsWith('maple')?.64:.55)*scale,height:(variant.startsWith('maple')?13.8:11.7)*scale,
}));
// Furniture and low planting at the arrival; shares one plan with the obstacles.
export const entranceDressingObstacles=world=>entranceDressingPlan(world,entranceTreeObstacles).obstacles;
const area=[-65,-168,33,-68];
const surfaceArea=[-65,-168,33,-24];
function weight(x,z){
  const lateral=THREE.MathUtils.smoothstep(Math.min(x-surfaceArea[0],surfaceArea[2]-x),0,11);
  return lateral*THREE.MathUtils.smoothstep(z-surfaceArea[1],0,11)*(1-THREE.MathUtils.smoothstep(z,-92,-24));
}

export function entranceGateBlocks(world){
  const [x,z]=latLonToLocal(gateAnchor.lat,gateAnchor.lon,world.origin);
  const anchor=new THREE.Vector3(x,world.terrain.at(x,z),z),up=new THREE.Vector3(0,1,0);
  // Block the four masonry pillars at their visual positions; the road and
  // pedestrian opening remain on the exact OSM geometry.
  return [-10.13,-5.9,5.9,10.13].map((x,i)=>{
    const half=i===0||i===3?.42:.55;
    const points=[[-half,-half],[half,-half],[half,half],[-half,half]].map(([dx,dz])=>{
      const position=new THREE.Vector3(x+dx,0,dz).applyAxisAngle(up,.24).add(anchor);
      return [position.x,position.z];
    });
    return {kind:'building',id:'north-gate-pier-'+i,points,
      minHeight:anchor.y,height:anchor.y+(half>.5?3.55:1.6)};
  });

}

export const entranceArtBounds=area;

export function entranceGate(world,model){
  const [x,z]=latLonToLocal(gateAnchor.lat,gateAnchor.lon,world.origin);
  const gate=model.clone(true);
  gate.position.set(x,world.terrain.at(x,z),z);
  gate.rotation.y=.24;
  return gate;
}

export function installEntranceArt(scene,world,sun,{models,surfaces,shared},paths){
  const originalSun=sun.position.clone(),originalTarget=sun.target.position.clone();
  const originalShadowCamera={left:sun.shadow.camera.left,right:sun.shadow.camera.right,
    top:sun.shadow.camera.top,bottom:sun.shadow.camera.bottom,near:sun.shadow.camera.near,far:sun.shadow.camera.far};
  const terrain=world.terrain;
  const originalSky=scene.background,originalFog=scene.fog.clone();
  const haze=new THREE.Color(0xdde0d6); // warm, slightly bluish aerial haze
  const root=new THREE.Group();root.name='north-entrance-art';scene.add(root);
  const materials=Object.fromEntries(Object.entries(surfaces).map(([key,maps])=>[key,
    new THREE.MeshStandardMaterial({...maps,color:key==='grass'?0xd6e3bb:0xcbd0cd,
      roughness:.94,metalness:0,side:THREE.DoubleSide,normalScale:new THREE.Vector2(.58,.58),aoMapIntensity:.62})]));
  const overlays={};
  function overlay(geometry,key){
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    if(max.x<=surfaceArea[0]||max.z<=surfaceArea[1]||min.x>=surfaceArea[2]||min.z>=surfaceArea[3])return;
    const position=geometry.attributes.position,index=geometry.index;
    const count=index?.count??position.count,vertices=[],colors=[],uv=[];
    const height=key==='grass'?.001:.045;
    for(let i=0;i<count;i+=3){
      const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j);
      const [a,b,c]=ids;
      if((position.getZ(b)-position.getZ(a))*(position.getX(c)-position.getX(a))<
         (position.getX(b)-position.getX(a))*(position.getZ(c)-position.getZ(a))) [ids[1],ids[2]]=[ids[2],ids[1]];
      const weights=ids.map(id=>weight(position.getX(id),position.getZ(id)));
      if(!weights.some(value=>value>0))continue;
      for(let j=0;j<3;j++){
        const id=ids[j],x=position.getX(id),z=position.getZ(id);
        vertices.push(x,position.getY(id)+height,z);
        const shade=key==='grass'?.88+.10*Math.cos(x*.52)*Math.sin(z*.55):1;
        colors.push(shade,shade,shade,weights[j]);
        uv.push(x/(key==='asphalt'?4:2.65),z/(key==='asphalt'?4:2.65));
      }
    }
    if(!vertices.length)return;
    if(!overlays[key]){
      const mat=materials[key].clone();
      mat.vertexColors=true;mat.transparent=true;mat.depthWrite=false;mat.polygonOffset=key!=='grass';
      mat.polygonOffsetFactor=-1;
      if(key==='asphalt'||key==='pavement')warmPathTone(mat,key==='asphalt'?1:.7);
      overlays[key]=mat;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,overlays[key]);mesh.receiveShadow=true;mesh.renderOrder=key==='grass'?1:2;root.add(mesh);
  }
  // The terrain itself supplies the shared grass finish and receives gate shadows.
  const gatePosition=latLonToLocal(gateAnchor.lat,gateAnchor.lon,world.origin);
  const gate=entranceGate(world,models['north-gate']);
  gate.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.material.name==='Masonry_PBR'){
      mesh.material=mesh.material.clone();
      Object.assign(mesh.material,surfaces.masonry,{
        color:new THREE.Color(0xb3afa1),normalScale:new THREE.Vector2(.52,.52),aoMapIntensity:.7,
      });
      mesh.material.needsUpdate=true;
    }
    mesh.castShadow=true;mesh.receiveShadow=true;
  });
  root.add(gate);
  gate.updateMatrixWorld(true);

  const gateBlocks=entranceGateBlocks(world);
  // The shared Devongreen model is optional: if it failed to load, the procedural shrubs stay.
  let shrubs=null;
  // `?shrubs=0` (dev only) restores the procedural shrubs for before/after captures.
  const procedural=import.meta.env?.DEV&&globalThis.location?.search.includes('shrubs=0');
  if(!procedural)models.devongreen?.traverse(part=>{if(part.isMesh&&!shrubs)shrubs={geometry:part.geometry,material:part.material};});
  const dressing=buildEntranceDressing(entranceDressingPlan(world,entranceTreeObstacles),terrain,{shrubs});
  root.add(dressing.group);

  const instances=new Map(),batches=[],cameraVolumes=[];
  const leafMaps=new Map();
  const hidden=new Set(),zero=new THREE.Matrix4().makeScale(.0001,.0001,.0001).setPosition(0,-500,0);
  const items=entranceTrees.map(([osmId,x,z,variant,scale,yaw],index)=>({
    id:'north-tree:'+index,osmId,x,z,variant,scale,yaw,position:new THREE.Vector3(x,terrain.at(x,z),z),
  }));
  const dummy=new THREE.Object3D();
  for(const variant of new Set(items.map(item=>item.variant))){
    const selection=items.filter(item=>item.variant===variant);
    for(const lod of ['high','balanced']){
      const model=models[variant+'-'+lod];
      model.traverse(part=>{
        if(!part.isMesh)return;
        const foliage=part.material.name.startsWith('LeafCards');
        const material=foliage?part.material.clone():part.material;
        if(foliage){
          const key=variant.split('-')[0],texture=part.material.map;
          if(leafMaps.has(key))material.map=leafMaps.get(key);
          else leafMaps.set(key,texture);
          material.alphaTest=.34;material.transparent=false;
          material.side=THREE.DoubleSide;material.depthWrite=true;leafGlow(material);
        }
        const geometry=part.matrixWorld.equals(new THREE.Matrix4())?part.geometry:part.geometry.clone().applyMatrix4(part.matrixWorld);
        const batch=new THREE.InstancedMesh(geometry,material,selection.length);
        batch.name=variant+'-'+lod+(foliage?':foliage':':bark');
        batch.castShadow=true;batch.receiveShadow=true;
        selection.forEach((tree,index)=>{
          dummy.position.copy(tree.position);dummy.scale.setScalar(tree.scale);dummy.rotation.y=tree.yaw;dummy.updateMatrix();
          const matrix=dummy.matrix.clone();
          batch.setMatrixAt(index,matrix);
          const entries=instances.get(tree.id)??[];
          entries.push({batch,index,matrix,lod,tree});
          instances.set(tree.id,entries);
        });
        batch.computeBoundingSphere();root.add(batch);batches.push(batch);
      });
    }
  }
  for(const tree of items){
    cameraVolumes.push({kind:'tree',id:tree.id,center:[tree.x,tree.position.y+2.7,tree.z],radii:[.61,2.75,.61]});
    cameraVolumes.push({kind:'tree',id:tree.id,center:[tree.x,tree.position.y+10.5,tree.z],radii:[5.8,4.6,5.8]});
  }
  let profile='high',lastFocus=null;
  const highTrees=new Set();
  function refresh(){
    const [x,z]=lastFocus??gatePosition;
    const visibleBatches=new Set();
    for(const entries of instances.values()){
      const {tree}=entries[0];
      const distance=Math.hypot(tree.x-x,tree.z-z);
      const high=profile==='high'&&distance<(highTrees.has(tree.id)?45:41);
      if(high)highTrees.add(tree.id);else highTrees.delete(tree.id);
      const visible=distance<(profile==='low'?105:165)&&!hidden.has(tree.id);
      for(const {batch,index,matrix,lod} of entries){
        const show=visible&&(high?lod==='high':lod==='balanced');
        if(show)visibleBatches.add(batch);
        batch.setMatrixAt(index,show?matrix:zero);
        batch.instanceMatrix.needsUpdate=true;
      }
    }
    for(const batch of batches)batch.visible=visibleBatches.has(batch);
    // Blend the entrance haze in and out with distance so the fog never jumps.
    const mix=1-THREE.MathUtils.smoothstep(Math.hypot(gatePosition[0]-x,gatePosition[1]-z),80,170);
    scene.fog.color.copy(originalFog.color).lerp(haze,mix);
    scene.fog.near=THREE.MathUtils.lerp(originalFog.near,60,mix);
    scene.fog.far=THREE.MathUtils.lerp(originalFog.far,430,mix);
  }
  function setDetailFocus(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z)){lastFocus=null;refresh();return;}
    if(lastFocus&&Math.hypot(lastFocus[0]-x,lastFocus[1]-z)<4)return;
    lastFocus=[x,z];refresh();
  }
  function setOccluders(ids){
    let changed=false;
    for(const id of instances.keys()){
      if(ids.has(id)===hidden.has(id))continue;
      if(ids.has(id))hidden.add(id);
      else hidden.delete(id);
      changed=true;
    }
    if(changed)refresh();
  }
  const road=world.features.find(feature=>feature.osmId===23661349);
  if(road){
    const center=densify(road.points).filter(([,z])=>z>-127&&z<-108);
    const [a,b]=[center[0],center.at(-1)];
    if(a&&b){
      const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      const half=realPathAppearance(road).width/2;
      for(const side of [-1,1]){
        const vertices=[],indices=[],uv=[];
        center.forEach(([x,z],i)=>{
          const ax=x+side*dz/length*half,az=z-side*dx/length*half;
          const bx=ax+side*dz/length*.16,bz=az-side*dx/length*.16;
          vertices.push(ax,terrain.at(ax,az)+.045,az,bx,terrain.at(bx,bz)+.16,bz);
          uv.push(i*.4,0,i*.4,.12);
          if(i){const n=i*2;indices.push(n-2,n,n-1,n-1,n,n+1);}
        });
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        geometry.setIndex(indices);geometry.computeVertexNormals();
        const curb=new THREE.Mesh(geometry,materials.pavement);
        curb.material.side=THREE.DoubleSide;curb.receiveShadow=true;root.add(curb);
      }
    }
  }
  // Crosswalk symbols come from the mapped ladder crossing at the gateway.
  const stripes=world.features.find(f=>f.tags.footway==='crossing'&&f.points.some(([x,z])=>Math.hypot(x+18.03,z+124.2)<1));
  if(stripes){
    const [x,z]=[-18.03,-124.2];
    const material=new THREE.MeshStandardMaterial({color:0xe3e4d9,roughness:.94,polygonOffset:true,polygonOffsetFactor:-2});
    const collection=new THREE.InstancedMesh(new THREE.PlaneGeometry(.29,1.9).rotateX(-Math.PI/2),material,9);
    for(let i=0;i<9;i++){
      const dx=(i-4)*.57,px=x+dx,pz=z-dx*.26;
      dummy.position.set(px,terrain.at(px,pz)+.065,pz);dummy.rotation.y=.24;dummy.scale.setScalar(1);dummy.updateMatrix();
      collection.setMatrixAt(i,dummy.matrix);
    }
    collection.receiveShadow=true;root.add(collection);
  }

  function anchorShadow(profile){
    sun.target.position.set(gatePosition[0],gate.position.y,gatePosition[1]);
    if(sun.target.parent!==scene)scene.add(sun.target);
    sun.position.set(gatePosition[0]-44,gate.position.y+63,gatePosition[1]-32);
    configureShadowMap(sun.shadow,{extent:33,near:15,far:140,size:profile==='high'?1536:1024,
      normalBias:.08,bias:-.0002,radius:2.2});
  }
  for(const [geometry,color] of paths)overlay(geometry,color===world.pathStyle.paved?'pavement':'asphalt');
  return {
    gateBlocks,cameraVolumes,
    root,
    dispose(){
      for(const resource of collectResources(root))if(!shared.has(resource))resource.dispose();
      root.removeFromParent();
      sun.castShadow=false;
      sun.shadow.dispose();sun.shadow.map=null;sun.shadow.mapPass=null;
      sun.position.copy(originalSun);sun.target.position.copy(originalTarget);
      Object.assign(sun.shadow.camera,originalShadowCamera);
      sun.shadow.camera.updateProjectionMatrix();
      scene.background=originalSky;scene.fog=originalFog;
    },
    setQuality(next){
      profile=next;
      refresh();
    },
    setDetailFocus,setOccluders,anchorShadow,
    evidence:{gate:{geographic:gateAnchor,position:gatePosition,pillars:gateBlocks.length},
      matureTreePlacements:items.map(({osmId,x,z,variant})=>({osmId,local:[x,z],variant})),
      materials:Object.keys(materials),instancedBatches:batches.length,
      dressing:{triangles:dressing.triangles,drawCalls:dressing.drawCalls}},
  };
}
