import * as THREE from 'three';
import {nearSegment,pointInPolygon,seeded} from './geo.js';
import {leafGlow} from './park-surface-finish.js';
import {corridors} from './park-corridor-trees.js';
import {cherryHill} from './cherry-hill-manifest.js';
import {entranceArtBounds} from './north-entrance-art.js';
import {collectResources,disposeScene} from './scene-resources.js';
import {pathWidth,realPathAppearance} from './visual-settings.js';
import {mapleBounds} from './maple-garden.js';
import {southernLandmarks} from './high-park-south.js';

const CELL=160;
const VARIANTS=['maple-43','maple-79','oak-31','oak-67'];
const inBounds=([x,z],[a,b,c,d])=>x>=a&&x<c&&z>=b&&z<d;
const boundsOf=points=>[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),
  Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];

function insideOrNear(point,feature,radius=0){
  if(pointInPolygon(point,feature.points))return true;
  const ring=feature.points;
  for(let i=1;i<ring.length;i++)if(nearSegment(point,ring[i-1],ring[i])<radius)return true;
  return false;
}

function spatialIndex(segments,cell=24,padding=0){
  const index=new Map();
  for(const item of segments){
    const [ax,az,bx,bz]=item.bounds;
    for(let x=Math.floor((ax-padding)/cell);x<=Math.floor((bx+padding)/cell);x++)
      for(let z=Math.floor((az-padding)/cell);z<=Math.floor((bz+padding)/cell);z++){
        const key=x+':'+z,list=index.get(key)??[];list.push(item);index.set(key,list);
      }
  }
  return point=>index.get(Math.floor(point[0]/cell)+':'+Math.floor(point[1]/cell))??[];
}

/** Art-only tree layout sampled inside OSM woodland polygons, in projected metres. */
export function createForestPlacements(world,{target=1700,seed=74219}={}){
  if(world.mode!=='osm'||world.dataset!=='high-park-expanded')return [];
  const rand=seeded(seed),[minX,minZ,maxX,maxZ]=world.bbox;
  const woods=world.features.filter(f=>f.kind==='green'&&
    (f.tags?.natural==='wood'||f.tags?.landuse==='forest')).map(feature=>({feature,bounds:boundsOf(feature.points)}));
  const pathSegments=world.features.filter(f=>f.kind==='path').flatMap(feature=>feature.points.slice(1).map((b,index)=>{
    const a=feature.points[index],width=Math.max(pathWidth(feature),realPathAppearance(feature).width);
    return {a,b,clearance:width/2+2.1,bounds:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]};
  }));
  const nearPath=spatialIndex(pathSegments,24,16);
  const walkAnchors=[];
  for(const feature of world.features.filter(f=>f.kind==='path'&&['footway','path','pedestrian','cycleway'].includes(f.tags?.highway)))
    for(let i=1;i<feature.points.length;i++){
      const a=feature.points[i-1],b=feature.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(1,Math.ceil(length/46));
      for(let step=0;step<=steps;step++)walkAnchors.push([a[0]+(b[0]-a[0])*step/steps,a[1]+(b[1]-a[1])*step/steps]);
    }
  const obstacles=[...world.features.filter(f=>['building','water','sport'].includes(f.kind)),...southernLandmarks]
    .map(feature=>({feature,bounds:boundsOf(feature.points)}));
  const nearObstacle=spatialIndex(obstacles,24,3);
  const obstructed=(point,radius)=>nearObstacle(point).some(({feature})=>insideOrNear(point,feature,radius));
  const pathBlocked=point=>nearPath(point).some(({a,b,clearance})=>nearSegment(point,a,b)<clearance);
  const protectedBounds=[entranceArtBounds,mapleBounds,cherryHill.bounds,[-111,739,-55,799],...corridors.map(item=>item.bounds)];
  const grid=new Map(),placements=[];
  const step=7.1,cell=7.2;
  const occupied=(x,z)=>{
    const gx=Math.floor(x/cell),gz=Math.floor(z/cell);
    for(let ix=gx-1;ix<=gx+1;ix++)for(let iz=gz-1;iz<=gz+1;iz++)
      for(const item of grid.get(ix+':'+iz)??[])if(Math.hypot(item.x-x,item.z-z)<item.spacing)return true;
    return false;
  };
  // Trees mapped in OSM stand where they really are. They keep to the open walking surface, the
  // buildings and the areas with their own art; the procedural bosque then fills around them.
  const mapped=[];
  for(const point of world.points??[]){
    if(point.type!=='tree')continue;
    const {x,z}=point,at=[x,z];
    if(x<minX+3||x>maxX-3||z<minZ+3||z>maxZ-3||protectedBounds.some(bounds=>inBounds(at,bounds)))continue;
    if(obstructed(at,.6)||nearPath(at).some(({a,b,clearance})=>nearSegment(at,a,b)<clearance-1.5))continue;
    const pick=seeded(Math.abs(point.osmId)%2147483000+11),tags=point.tags??{};
    // Broadleaf crowns use the maple and oak models; conifers and willows have none yet and borrow the oaks.
    const kind=tags.genus==='Acer'?'maple':tags.leaf_type==='needleleaved'||tags.genus==='Salix'||tags.genus==='Quercus'?'oak':pick()<.5?'maple':'oak';
    const variant=kind==='maple'?(pick()<.56?0:1):(pick()<.55?2:3);
    const crown=Number(tags.diameter_crown),scale=Number.isFinite(crown)&&crown>0?THREE.MathUtils.clamp(crown/9.5,.8,1.6):.95+pick()*.5;
    const item={id:`osm-tree:${point.osmId}`,x,z,variant,scale,yaw:pick()*Math.PI*2,spacing:5,cluster:-1,osmId:point.osmId};
    mapped.push(item);
    const key=Math.floor(x/cell)+':'+Math.floor(z/cell),list=grid.get(key)??[];list.push(item);grid.set(key,list);
  }
  placements.push(...mapped);
  // Cluster centers are chosen by rejection sampling across all mapped woods,
  // so large polygons receive proportionally more groups without filling lawns.
  let centerAttempts=0,groups=0;
  const centers=[];
  while(groups<142&&centerAttempts<24000&&placements.length<target+mapped.length){
    centerAttempts++;
    let x,z;
    if(walkAnchors.length&&rand()<.76){
      const [ax,az]=walkAnchors[Math.floor(rand()*walkAnchors.length)],angle=rand()*Math.PI*2,distance=8+rand()*45;
      x=ax+Math.cos(angle)*distance;z=az+Math.sin(angle)*distance;
    }else{x=minX+rand()*(maxX-minX);z=minZ+rand()*(maxZ-minZ);}
    const zone=woods.find(({bounds,feature})=>inBounds([x,z],bounds)&&pointInPolygon([x,z],feature.points));
    if(!zone||protectedBounds.some(bounds=>inBounds([x,z],bounds)))continue;
    if(centers.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<34))continue;
    if(obstructed([x,z],2.5)||pathBlocked([x,z]))continue;
    const clusterSize=14+Math.floor(rand()*14),radius=13+rand()*18;
    const dominant=rand()<.56?'maple':'oak';
    let added=0,attempt=0;
    while(added<clusterSize&&attempt<clusterSize*22&&placements.length<target+mapped.length){
      attempt++;
      const angle=rand()*Math.PI*2,reach=Math.sqrt(rand())*radius;
      const tx=x+Math.cos(angle)*reach,tz=z+Math.sin(angle)*reach;
      if(tx<minX+4||tx>maxX-4||tz<minZ+4||tz>maxZ-4||
        protectedBounds.some(bounds=>inBounds([tx,tz],bounds)))continue;
      const polygon=woods.find(({bounds,feature})=>inBounds([tx,tz],bounds)&&pointInPolygon([tx,tz],feature.points));
      if(!polygon||obstructed([tx,tz],2.1)||pathBlocked([tx,tz])||occupied(tx,tz))continue;
      const broadleaf=rand()<.21,kind=broadleaf?(dominant==='maple'?'maple':'oak'):dominant;
      const variant=kind==='maple'?(rand()<.56?0:1):(rand()<.55?2:3);
      const item={id:`forest:${placements.length}`,x:tx,z:tz,variant,
        scale:.92+rand()*.55,yaw:rand()*Math.PI*2,
        spacing:step*(.84+rand()*.28),cluster:groups};
      placements.push(item);
      const key=Math.floor(tx/cell)+':'+Math.floor(tz/cell),list=grid.get(key)??[];
      list.push(item);grid.set(key,list);added++;
    }
    if(added>=Math.max(7,Math.floor(clusterSize*.35))){groups++;centers.push([x,z]);}
  }
  return placements;
}

export function forestSectors(placements){
  const sectors=new Map();
  for(const tree of placements){
    const x=Math.floor(tree.x/CELL)*CELL,z=Math.floor(tree.z/CELL)*CELL,key=`${x}:${z}`;
    const trees=sectors.get(key)??[];trees.push(tree);sectors.set(key,trees);
  }
  return [...sectors].map(([key,trees])=>{
    const [x,z]=key.split(':').map(Number);
    return {id:`high-park:forest:${key}`,bounds:[x,z,x+CELL,z+CELL],trees};
  });
}

export async function buildForestSector(world,trees,quality,signal){
  const {acquireEnvironmentAsset}=await import('./environment-assets.js');
  signal.throwIfAborted();
  const lod=quality==='high'?'high':'balanced';
  const groups=new Map(VARIANTS.map((variant,index)=>[index,trees.filter(tree=>tree.variant===index)]));
  const leases=new Map();
  for(const [variant,selection] of groups)if(selection.length)
    leases.set(variant,acquireEnvironmentAsset(VARIANTS[variant]+'-'+lod+'.glb'));
  const release=()=>leases.forEach(lease=>lease.release());
  signal.addEventListener('abort',release,{once:true});
  const root=new THREE.Group();root.name='high-park:forest-sector';
  const shared=new Set();
  try{
    const models=await Promise.all([...leases].map(async([variant,lease])=>[variant,await lease.ready]));
    signal.throwIfAborted();
    const pose=new THREE.Object3D(),matrix=new THREE.Matrix4(),tint=new THREE.Color();
    for(const [variant,model] of models){
      const selection=groups.get(variant);
      for(const resource of collectResources(model))shared.add(resource);
      model.updateMatrixWorld(true);
      model.traverse(part=>{
        if(!part.isMesh)return;
        const leaf=part.material.name?.startsWith('LeafCards');
        const material=leaf?part.material.clone():part.material;
        if(leaf){material.alphaTest=.33;material.transparent=false;material.side=THREE.DoubleSide;leafGlow(material);}
        // High quality doubles the leaf cards (second copy, turned and slightly smaller) for fuller crowns.
        const copies=leaf&&quality==='high'?2:1;
        const batch=new THREE.InstancedMesh(part.geometry,material,selection.length*copies);
        batch.name='forest:'+VARIANTS[variant]+':'+lod;batch.castShadow=true;batch.receiveShadow=false; // dappled light under the canopy
        for(let i=0;i<selection.length*copies;i++){
          const tree=selection[i%selection.length],second=i>=selection.length;
          pose.position.set(tree.x,world.terrain.at(tree.x,tree.z),tree.z);
          pose.rotation.y=tree.yaw+(second?1.9:0);
          const scale=tree.scale*(quality==='high'?1:.96)*(second?.93:1);
          pose.scale.setScalar(scale);pose.updateMatrix();
          batch.setMatrixAt(i,matrix.multiplyMatrices(pose.matrix,part.matrixWorld));
          const variation=.91+(i%7)*.018;
          batch.setColorAt(i,tint.setRGB(variation,variation*1.015,variation*.94));
        }
        batch.instanceMatrix.needsUpdate=true;
        if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
        batch.computeBoundingSphere();root.add(batch);
      });
    }
    return {root,shared,treeIds:trees.map(tree=>tree.id),dispose(){
      root.removeFromParent();disposeScene(root,shared);release();
    }};
  }catch(error){disposeScene(root,shared);release();throw error;}
  finally{signal.removeEventListener('abort',release);}
}
