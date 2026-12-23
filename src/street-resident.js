import {TIM_HORTONS_RESIDENTS} from './tim-hortons-residents.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {assets} from './asset-fetch.js';
import {assetUrl} from './asset-url.js';
import {Batch,place} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {collectResources,disposeScene} from './scene-resources.js';

// Spec 0117: fictional set dressing; the geography and the existing frontage stay unchanged.
export const STREET_RESIDENT=Object.freeze({sector:'toronto:26:-32',x:5332.9,z:-6352.5,yaw:-1.35,height:1.10});
export const RESIDENT_ASSET='assets/characters/street-resident.glb';
export const residentPlacements=sector=>TIM_HORTONS_RESIDENTS.filter(p=>p.sector===sector);
export const residentBytes=sector=>residentPlacements(sector).length?assets.load(RESIDENT_ASSET):Promise.resolve(null);
export async function parseResident(bytes){
  if(!bytes)return null;
  const {scene}=await new GLTFLoader().parseAsync(bytes,assetUrl('assets/characters/'));
  scene.name='street-resident:person';return scene;
}

export function disposeResident(root){
  const images=new Set([...collectResources(root)].filter(r=>r.isTexture).map(t=>t.image));
  disposeScene(root);
  for(const image of images)image?.close?.();
}

export function residentProps(quality='high'){
  const batch=new Batch(),detail=quality==='low'?12:24,owned=[];
  const own=g=>(owned.push(g),g);
  const box=own(new THREE.BoxGeometry(1,1,1));
  const rounded=own(new RoundedBoxGeometry(1,1,1,quality==='low'?1:2,.09));
  const cylinder=own(new THREE.CylinderGeometry(1,1,1,detail));
  const torus=own(new THREE.TorusGeometry(1,.055,4,detail));
  const add=(g,at,size,color,yaw=0,pitch=0,roll=0)=>batch.add(g,place(...at,yaw,size,pitch,roll),color);
  const seam=(points,radius,color,segments=24)=>{
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const g=new THREE.TubeGeometry(path,quality==='low'?Math.ceil(segments/2):segments,radius,4,false);
    batch.add(g,new THREE.Matrix4(),color);g.dispose();
  };
  // Four uneven sheets, worn edges and scored folds. Keep the support under the feet almost flat.
  const card=(cx,cz,w,d,angle,seed)=>{
    const n=8,m=6,c=Math.cos(angle),s=Math.sin(angle);
    const point=(i,j)=>{
      const u=(i/n-.5)*w,v=(j/m-.5)*d,edge=Math.max(Math.abs(i/n-.5),Math.abs(j/m-.5))*2;
      return [cx+u*c+v*s,.005+edge**5*(.003+.002*Math.sin(i*3+j*7+seed)),cz-u*s+v*c];
    };
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const color=new THREE.Color((i+j+seed)%4?0xb29871:0xae936c).multiplyScalar(.99+.012*Math.sin(i*13+j*17+seed));
      batch.quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),color,[0,1,0]);
    }
    // Corrugated edge: the dark liner and small flutes along the exposed front edge.
    for(let i=0;i<24;i++){
      const u=(i/24-.5)*w,v=d*.5;
      add(box,[cx+u*c+v*s,.003,cz-u*s+v*c],[w/24*.5,.004,.006],0x7b6547,angle);
    }
    seam([[-w*.35,.012,0],[0,.013,0],[w*.35,.012,0]].map(([u,y,v])=>[cx+u*c+v*s,y,cz-u*s+v*c]),.0015,0x927955,8);
  };
  card(-.24,.10,.85,1.0,.045,1);card(.41,.12,.69,.94,-.035,2);
  // Canvas shoulder bag, side pockets, folded flap, webbing and stitched edges.
  add(rounded,[.59,.195,-.16],[.31,.37,.21],0x6c624b,-.10);
  add(rounded,[.58,.322,-.105],[.33,.12,.22],0x81745a,-.10,.12);
  for(const side of [-1,1]){
    add(rounded,[.59+side*.095,.135,-.028],[.13,.15,.045],0x75694f,-.10);
    add(box,[.59+side*.092,.24,-.001],[.024,.16,.009],0x4d4c3c,-.10);
    add(box,[.59+side*.092,.173,.006],[.034,.027,.012],0x9b8b67,-.10);
    seam([[.59+side*.145,.09,-.13],[.59+side*.145,.30,-.13]],.002,0x9c8c69,8);
  }
  seam([[.49,.36,-.18],[.51,.435,-.18],[.65,.435,-.18],[.70,.34,-.18]],.012,0x514c3b);
  seam([[.44,.28,-.16],[.34,.18,-.23],[.37,.04,-.11],[.52,.04,-.09]],.007,0x5a5642);
  // Rolled wool blanket: front-facing spiral, soft fabric body and two retaining bands.
  add(cylinder,[.66,.112,.185],[.111,.31,.111],0x697462,0,Math.PI/2);
  const spiral=[];
  for(let i=0;i<=96;i++){
    const t=i/96,theta=t*Math.PI*6,r=.008+t*.094;
    spiral.push([.66+Math.cos(theta)*r,.112+Math.sin(theta)*r,.344]);
  }
  seam(spiral,.0055,0x3f4c3d,96);
  for(const z of [.075,.285])add(torus,[.66,.112,z],[.113,.113,.113],0x4c5848);
  // Takeaway cup: tapered paper wall, sleeve, rolled rim, raised lid and drinking slot.
  const profile=[[0,0],[.035,0],[.037,.006],[.046,.135],[.048,.140],[.045,.145],[0,.145]].map(([r,y])=>new THREE.Vector2(r,y));
  const cup=own(new THREE.LatheGeometry(profile,detail));
  add(cup,[.59,.012,.44],[1,1,1],0xede4d2);
  const sleeve=own(new THREE.CylinderGeometry(.0435,.039,.068,detail));
  add(sleeve,[.59,.075,.44],[1,1,1],0xa68861);
  add(cylinder,[.59,.158,.44],[.051,.012,.051],0xd8d7ca);
  add(cylinder,[.59,.168,.44],[.045,.009,.045],0xeeeade);
  add(torus,[.59,.164,.44],[.049,.049,.049],0xf1eee4,0,Math.PI/2);
  add(box,[.59,.173,.464],[.018,.002,.005],0x6a685b,-.08);
  for(const g of owned)g.dispose();
  // Fine woven/paper grain: one tiny procedural texture shared by the merged props.
  const pixels=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const i=(y*128+x)*4,n=((x*374761393+y*668265263)>>>0)%11;
    const value=243+n+((x%4===0||y%4===0)?0:2);
    pixels[i]=pixels[i+1]=pixels[i+2]=value;pixels[i+3]=255;
  }
  const grain=new THREE.DataTexture(pixels,128,128);grain.name='resident:cloth-and-paper-grain';
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(3,3);grain.colorSpace=THREE.SRGBColorSpace;
  grain.generateMipmaps=true;grain.minFilter=THREE.LinearMipmapLinearFilter;grain.magFilter=THREE.LinearFilter;grain.needsUpdate=true;
  const mesh=new THREE.Mesh(batch.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,map:grain,roughness:.94}));
  mesh.name='street-resident:belongings';mesh.receiveShadow=true;mesh.castShadow=quality!=='low';
  return mesh;
}

export function buildStreetResident(model,quality='high',placement=STREET_RESIDENT,props=null){
  const {x,z,yaw}=placement;
  const id=placement.id&&placement.id!==524113889?`tim-hortons:resident:${placement.id}`:'yonge:broadway-resident';
  const mesh=new THREE.Group();mesh.name=id;
  mesh.position.set(x,groundY(x,z)+.14,z);mesh.rotation.y=yaw;
  mesh.add(props??residentProps(quality));
  if(model){
    model.position.y=.018;
    model.traverse(o=>{if(o.isMesh){o.castShadow=quality!=='low';o.receiveShadow=true;}});
    mesh.add(model);
  }
  let triangles=0;mesh.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  return {mesh,triangles,obstacles:[{id,x,z,radius:.78,height:1.15,kind:'furniture'}],
    dispose(){mesh.removeFromParent();disposeResident(mesh);}};
}

export const residentTestSpawn=()=>({id:'tim-hortons-resident',landmark:'tim-hortons-resident',label:'Tim Hortons · seated resident',
  position:[5329.6,-6353.3],yaw:Math.atan2(-(STREET_RESIDENT.x-5329.6),-(STREET_RESIDENT.z+6353.3))+.30});

// One decoded character and one prop mesh per sector; clones share GPU resources.
export function buildStreetResidents(sector,model,quality='high'){
  const placements=residentPlacements(sector);if(!placements.length)return null;
  const mesh=new THREE.Group();mesh.name='tim-hortons:residents:'+sector;
  const props=residentProps(quality),obstacles=[];let triangles=0;
  for(const [i,placement] of placements.entries()){
    const instance=buildStreetResident(i?model?.clone(true):model,quality,placement,i?props.clone():props);
    mesh.add(instance.mesh);obstacles.push(...instance.obstacles);triangles+=instance.triangles;
  }
  return {mesh,obstacles,triangles,dispose(){mesh.removeFromParent();disposeResident(mesh);}};
}
