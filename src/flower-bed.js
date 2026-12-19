// Spec 0076 (V10): the planted beds of Centre Island drawn with the user's 3D flower bed (assets/mini-garden, a Hunyuan lily bed of
// 0.67 m once its border is cropped). Two levels so the whole island stays cheap:
//  - the nearest tiles use the model (NEAR), a ring of cheaper relief tiles (a 16x16 grid raised where the picture is pink, 512 triangles)
//    reaches MID metres, and beyond that the carpet is all there is;
//  - every bed is a "carpet": a flat textured polygon (the model seen from above, tiled), always visible;
//  - the tiles of the model itself (6.6k triangles each, instanced) stand on the carpet within NEAR metres of the player, the nearest
//    MAX of them, re-chosen when she has moved TILE_STEP metres.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {assetUrl} from './asset-url.js';

export const BED_SIZE=.67,TILE_SCALE=2,CELL=BED_SIZE*TILE_SCALE,NEAR=16,MAX=72,MID=50,MID_MAX=700,TILE_STEP=2.5,LIFT=.08,MID_LIFT=.1;
const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,zi]=ring[i],[xj,zj]=ring[j];if((zi>p[1])!==(zj>p[1])&&p[0]<(xj-xi)*(p[1]-zi)/(zj-zi)+xi)hit=!hit;}return hit;};

// Tile centres and turns (multiples of 90°, seeded) for one bed.
export function bedTiles(ring,seed=1){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),tiles=[];
  let s=seed>>>0||1;const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  for(let x=Math.min(...xs)+CELL/2;x<Math.max(...xs);x+=CELL)for(let z=Math.min(...zs)+CELL/2;z<Math.max(...zs);z+=CELL)
    // A tile is placed only when its whole square (a hand inside its edge) lies in the bed, so no flower spills over the edging;
    // the edge strip that is left is the flat carpet.
    if([[0,0],[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[0,1],[-1,0],[1,0]].every(([i,j])=>inside([x+i*(CELL/2+.04),z+j*(CELL/2+.04)],ring)))
      tiles.push({x,z,turn:Math.floor(rand()*4)*Math.PI/2});
  return tiles;
}

// A relief tile: a grid whose height follows the flowers of the top picture (pink and white rise, green stays low).
export function reliefTile(image,n=16){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=n+1;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,n+1,n+1);
  const px=ctx.getImageData(0,0,n+1,n+1).data,height=(i,j)=>{const k=(j*(n+1)+i)*4,r=px[k],g=px[k+1],b=px[k+2];return Math.max(0,Math.min(1,(r-g)/90+.25))*.16+.02;};
  const pos=[],uv=[],index=[],w=BED_SIZE;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){pos.push((i/n-.5)*w,height(i,j),(j/n-.5)*w);uv.push(i/n,j/n);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;index.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();return g;
}

export function createFlowerField({beds,at,carpetGeometry,parent}){
  const group=new THREE.Group();group.name='toronto:flower-beds';parent.add(group);
  const all=[];
  for(const bed of beds)for(const t of bedTiles(bed.ring,bed.seed))all.push(t);
  let carpetTexture=null,carpetMaterial=null,tile=null,mesh=null,mid=null,midGeometry=null,midMaterial=null,last=null,gone=false;
  const own=[];
  for(const bed of beds){
    const geometry=carpetGeometry(bed.ring);if(!geometry)continue;
    carpetMaterial??=new THREE.MeshLambertMaterial({color:0x6a5238}); // until the picture arrives: bare soil
    const carpet=new THREE.Mesh(geometry,carpetMaterial);carpet.name='toronto:flower-carpet';carpet.receiveShadow=true;group.add(carpet);own.push(geometry);
  }
  const m4=new THREE.Matrix4(),quat=new THREE.Quaternion(),yAxis=new THREE.Vector3(0,1,0),vec=new THREE.Vector3(),scale=new THREE.Vector3(TILE_SCALE,TILE_SCALE,TILE_SCALE);
  const reselect=pos=>{
    if(!pos||(!mesh&&!mid))return;
    const near=[];
    for(const t of all){const d=Math.hypot(t.x-pos.x,t.z-pos.z);if(d<MID)near.push([d,t]);}
    near.sort((a,b)=>a[0]-b[0]);
    let nh=0,nm=0;
    for(const [d,t] of near){
      if(mesh&&d<NEAR&&nh<MAX){m4.compose(vec.set(t.x,at(t.x,t.z)+LIFT,t.z),quat.setFromAxisAngle(yAxis,t.turn),scale);mesh.setMatrixAt(nh++,m4);}
      else if(mid&&nm<MID_MAX){m4.compose(vec.set(t.x,at(t.x,t.z)+MID_LIFT,t.z),quat.setFromAxisAngle(yAxis,t.turn),scale);mid.setMatrixAt(nm++,m4);}
    }
    if(mesh){mesh.count=nh;mesh.instanceMatrix.needsUpdate=true;}
    if(mid){mid.count=nm;mid.instanceMatrix.needsUpdate=true;}
  };
  // The files: the carpet picture first (cheap), then the model (not in Node: no DOM, the tests draw the carpet only).
  const browser=typeof document!=='undefined';
  if(browser)new THREE.TextureLoader().load(assetUrl('assets/mini-garden/flower-bed-top.jpg'),texture=>{
    if(gone){texture.dispose();return;}
    texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;
    carpetTexture=texture;if(carpetMaterial){carpetMaterial.map=texture;carpetMaterial.color.set(0xffffff);carpetMaterial.needsUpdate=true;}
    // The relief ring: the same picture on a bumpy tile (one tile's picture is the carpet's, so the two agree).
    midGeometry=reliefTile(texture.image);
    const mapTile=texture.clone();mapTile.wrapS=mapTile.wrapT=THREE.ClampToEdgeWrapping;mapTile.needsUpdate=true;
    midMaterial=new THREE.MeshLambertMaterial({map:mapTile});
    mid=new THREE.InstancedMesh(midGeometry,midMaterial,MID_MAX);mid.count=0;mid.frustumCulled=false;mid.name='toronto:flower-relief-tiles';
    mid.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mid);last=null;
  },undefined,()=>{});
  if(browser)new GLTFLoader().load(assetUrl('assets/mini-garden/flower-bed.glb'),gltf=>{
    if(gone)return;
    let source=null;gltf.scene.traverse(o=>{if(o.isMesh&&!source)source=o;});
    if(!source)return;
    // Re-centre the model on its footprint, with the soil at y=0, then draw it instanced.
    const geometry=source.geometry.clone();geometry.rotateX(0);geometry.computeBoundingBox();
    const box=geometry.boundingBox;geometry.translate(-(box.min.x+box.max.x)/2,-box.min.y,-(box.min.z+box.max.z)/2);
    const material=source.material;material.side=THREE.DoubleSide;
    tile=geometry;mesh=new THREE.InstancedMesh(geometry,material,MAX);mesh.count=0;mesh.frustumCulled=false;mesh.name='toronto:flower-bed-tiles';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);last=null;
  },undefined,()=>{});
  return {
    group,tiles:all.length,
    update(position){
      if(!position||(!mesh&&!mid))return;
      const [x,z]=Array.isArray(position)?position:[position.x,position.z];
      if(last&&Math.hypot(x-last.x,z-last.z)<TILE_STEP)return;
      last={x,z};reselect(last);
    },
    dispose(){
      gone=true;group.removeFromParent();for(const g of own)g.dispose();
      carpetMaterial?.dispose();carpetTexture?.dispose();tile?.dispose();mesh?.dispose();mid?.dispose();midGeometry?.dispose();midMaterial?.map?.dispose();midMaterial?.dispose();
    }
  };
}
