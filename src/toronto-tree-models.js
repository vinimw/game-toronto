import * as THREE from 'three';
import {seeded} from './geo.js';
import {groundY} from './toronto-ground.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bareTrees,splitLeafGroups,hasLeafSplit,leafMaterialOf} from './tree-season.js'; // spec 0183

// Street-tree species of the Toronto scene (docs/specs/0017). Maples and oaks near the walk use
// High Park's own GLBs (toronto-park-edge.js); every other tree uses the "Handpainted Tree Pack"
// by rudolfs (CC-BY-4.0, iteration 5): public/assets/north-entrance/toronto-tree-pack.glb, built by
// tools/art/build_toronto_tree_pack.mjs. Each tree is scaled to its height from the trunk diameter.

export const TREE_PACK_KEY='toronto-tree-pack.glb';
export const TREE_KINDS=['round','vase','maple','oak','locust','columnar','spruce','pine'];
const CONIFER=/spruce|pine|fir\b|cedar|hemlock|juniper|yew|larch|cypress|arborvitae/i;

// Which drawing a tree of the City inventory (or OSM) gets.
export function treeKind(tree){
  const s=(tree.species??'').toLowerCase();
  if(tree.leaf==='needleleaved'||CONIFER.test(s))return /pine/.test(s)?'pine':'spruce';
  if(/maple/.test(s))return 'maple';
  if(/\boak\b|^oak/.test(s))return 'oak';
  if(/ginkgo|pear|columnar|fastigiata|hornbeam/.test(s))return 'columnar';
  if(/locust|coffee|serviceberry|lilac/.test(s))return 'locust';
  if(/elm|ash|zelkova|hackberry/.test(s))return 'vase';
  return 'round';
}
export const purpleLeaved=tree=>/crimson|royal red|schwedler|purple|copper/i.test(tree.species??'');

// Pack models for each kind: near (several shapes) and far/Low. Far broadleaf trees are
// impostors (`name@far`): the pack model rendered once into a picture on two crossed planes.
export const PACK_MODELS={
  round:{near:['oak_green_1','oak_green_2'],far:['oak_green_1@far']},
  vase:{near:['oak_green_2','oak_green_1'],far:['oak_green_1@far']},
  maple:{near:['oak_green_1','oak_green_2'],far:['oak_green_1@far']},
  oak:{near:['oak_green_2','oak_green_1'],far:['oak_green_2@far']},
  locust:{near:['birch_green_2','birch_green_3','birch_green_1'],far:['birch_green_1@far']},
  columnar:{near:['birch_green_3','birch_green_2'],far:['birch_green_3@far']},
  pine:{near:['pine_1','pine_2','pine_3'],far:['pine_1','pine_2','pine_3']},
  spruce:{near:['spruce_2','spruce_3'],far:['spruce_2','spruce_3']},
};
export function packModel(tree,far=false){
  const options=PACK_MODELS[treeKind(tree)]?.[far?'far':'near']??PACK_MODELS.round.near;
  return options[Math.abs(Number(tree.id)||Math.round(tree.x*7+tree.z*13))%options.length];
}

// The pack's hand-painted atlases are dark under our sun: brighten them, a little greener.
const LIT=new WeakMap();
function lit(material){
  if(!LIT.has(material)){const m=material.clone();m.color.setRGB(1.45,1.6,1.3);LIT.set(material,m);}
  return LIT.get(material);
}

// Impostor of a pack tree: rendered once (side view, our sun) with a throwaway renderer, then
// drawn on two crossed planes: 4 triangles instead of 700–1,700. Cached per pack.
const IMPOSTORS=new WeakMap();
function impostor(pack,name){
  if(!IMPOSTORS.has(pack))IMPOSTORS.set(pack,new Map());
  const cache=IMPOSTORS.get(pack);
  if(cache.has(name))return cache.get(name);
  const model=pack.getObjectByName(name);
  if(!model||typeof document==='undefined'){cache.set(name,null);return null;}
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());
  const width=Math.max(size.x,size.z),height=box.max.y,W=256,H=Math.min(512,Math.round(W*height/width/32)*32||256);
  const scene=new THREE.Scene(),copy=model.clone(true);
  copy.traverse(part=>{if(part.isMesh)part.material=lit(part.material);});
  copy.position.set(-(box.min.x+box.max.x)/2,0,-(box.min.z+box.max.z)/2);
  scene.add(copy,new THREE.HemisphereLight(0xeef4ff,0x6b7a52,1.5));
  const sun=new THREE.DirectionalLight(0xfff1d6,2.2);sun.position.set(.5,1,1);scene.add(sun);
  const camera=new THREE.OrthographicCamera(-width/2,width/2,height,0,.1,100);camera.position.set(0,0,50);camera.lookAt(0,0,0);
  camera.position.y=0;camera.updateProjectionMatrix();
  let texture=null;
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  try{
    renderer.setSize(W,H,false);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.render(scene,camera);
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    canvas.getContext('2d').drawImage(renderer.domElement,0,0);
    texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;
  }finally{renderer.dispose();renderer.forceContextLoss();}
  const planes=[0,Math.PI/2].map(angle=>new THREE.PlaneGeometry(width,height).translate(0,height/2,0).rotateY(angle));
  const geometry=mergeGeometries(planes);planes.forEach(g=>g.dispose());
  // Light is baked into the picture (a lit material would darken the back faces); fog still applies.
  const material=new THREE.MeshBasicMaterial({map:texture,alphaTest:.5,side:THREE.DoubleSide,color:new THREE.Color(.9,.9,.88)});
  material.userData.snowImpostor=true; // spec 0172
  // spec 0183: in the snow theme the far tree is bare: its green and gold leaf pixels are dropped and the grey trunk and boughs stay.
  material.onBeforeCompile=shader=>{
    shader.uniforms.uBare=bareTrees;
    shader.fragmentShader='uniform float uBare;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      if(uBare>.5){float hi=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b),lo=min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);if(hi>.02&&(hi-lo)/hi>.22)discard;}`);
  };
  material.customProgramCacheKey=()=>'tree-impostor-bare';
  const result={geometry,material,height};
  cache.set(name,result);return result;
}

// Instanced pack trees. Nothing is drawn until `attach(pack)` gives the loaded pack (the asset
// manager owns its geometry and materials; only the instanced meshes are ours).
// `chunk` splits the instances (e.g. by quadrant) so the trees behind the camera are culled.
export function buildSpeciesTrees(trees,{far=()=>false,quality='high',chunk=()=>''}={}){
  const root=new THREE.Group();root.name='toronto:species-trees';
  let triangles=0,attached=false;
  const pose=new THREE.Matrix4(),matrix=new THREE.Matrix4(),colour=new THREE.Color(),unit=new THREE.Matrix4();
  const place=(mesh,list,height,partMatrix)=>list.forEach((tree,i)=>{
    const rand=seeded(Math.abs(Number(tree.id)||1)%2147483647+3),s=treeHeight(tree)*(.92+rand()*.16)/height;
    pose.makeRotationY(rand()*Math.PI*2).scale(new THREE.Vector3(s,s,s)).setPosition(tree.x,groundY(tree.x,tree.z),tree.z);
    mesh.setMatrixAt(i,matrix.multiplyMatrices(pose,partMatrix));
    const v=.9+rand()*.15;mesh.setColorAt(i,colour.setRGB(v,v,v*.97));
  });
  const attach=pack=>{
    if(attached||!pack)return;attached=true;
    pack.updateMatrixWorld(true);
    const groups=new Map();
    for(const tree of trees){
      const key=packModel(tree,quality==='low'||far(tree))+'|'+chunk(tree);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(tree);
    }
    for(const [key,list] of groups){
      const [name,lod]=key.split('|')[0].split('@'),model=pack.getObjectByName(name);
      if(!model)continue;
      if(lod==='far'){
        const flat=impostor(pack,name);
        if(flat){
          const mesh=new THREE.InstancedMesh(flat.geometry,flat.material,list.length);
          mesh.name='toronto:trees:'+key;place(mesh,list,flat.height,unit);
          mesh.computeBoundingSphere();root.add(mesh);triangles+=4*list.length;
          continue;
        }
      }
      const height=new THREE.Box3().setFromObject(model).max.y||8;
      const near=quality==='high'&&!list.some(far);
      model.traverse(part=>{
        if(!part.isMesh)return;
        // spec 0183: a broadleaf tree is drawn in two groups, bark and leaf cards; while it snows the leaf material is not drawn.
        const material=lit(part.material),split=hasLeafSplit(name)?splitLeafGroups(part.geometry,name):null;
        const mesh=new THREE.InstancedMesh(part.geometry,split?[material,leafMaterialOf(material)]:material,list.length);
        mesh.name='toronto:trees:'+key;place(mesh,list,height,part.matrixWorld);
        mesh.castShadow=near;mesh.receiveShadow=true;mesh.computeBoundingSphere();
        root.add(mesh);
        const g=part.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3*list.length;
      });
    }
  };
  return {root,count:trees.length,attach,get attached(){return attached;},get triangles(){return triangles;},
    dispose(){root.removeFromParent();for(const m of root.children)m.dispose();root.clear();}};
}

// Height from the trunk diameter at breast height (cm); young street trees stay small.
export function treeHeight(tree){
  const dbh=Math.max(6,Math.min(110,tree.dbh??30));
  return Math.min(20,4.5+dbh*.2);
}

// Fewer trees: keep the bigger trunk where two stand closer than `spacing` metres.
export function thinTrees(trees,spacing,taken=[]){
  const cell=spacing,grid=new Map(),key=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
  const put=t=>{const k=key(t.x,t.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t);};
  for(const t of taken)put(t);
  const kept=[],dropped=[];
  for(const tree of [...trees].sort((a,b)=>(b.dbh??0)-(a.dbh??0)||Number(a.id)-Number(b.id))){
    const cx=Math.floor(tree.x/cell),cz=Math.floor(tree.z/cell);let close=false;
    for(let i=-1;i<=1&&!close;i++)for(let j=-1;j<=1&&!close;j++)for(const o of grid.get((cx+i)+':'+(cz+j))??[])if(Math.hypot(o.x-tree.x,o.z-tree.z)<spacing){close=true;break;}
    if(close){dropped.push(tree);continue;}
    kept.push(tree);put(tree);
  }
  return {kept,dropped};
}
