import * as THREE from 'three';
import {seeded} from './geo.js';
import {Batch,place} from './toronto-batch.js';

// Street-tree species of the Toronto scene (docs/specs/0017, iteration 4). Maples and oaks use
// High Park's own GLBs (toronto-park-edge.js); the other species of the City inventory get these
// procedural models: trunk and main limbs, and a crown of lumpy leaf clusters shaded darker
// underneath. Each model is built 10 m tall and scaled per tree from its trunk diameter.

export const TREE_KINDS=['round','vase','locust','columnar','spruce','pine'];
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

// A lumpy leaf cluster: an icosphere with its vertices pushed in and out.
function cluster(detail,rand){
  const g=new THREE.IcosahedronGeometry(1,detail);
  const p=g.attributes.position,seen=new Map();
  for(let i=0;i<p.count;i++){
    const key=`${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if(!seen.has(key))seen.set(key,.82+rand()*.3);
    const k=seen.get(key);p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k);
  }
  g.computeVertexNormals();
  return g;
}
const limb=new THREE.CylinderGeometry(.55,1,1,6,1,true).translate(0,.5,0);
const BARK=new THREE.Color(0x4a3d33),BARK_DARK=new THREE.Color(0x3a312b);

// Adds a limb from point a to point b with base radius r.
function addLimb(batch,a,b,r,color=BARK){
  const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),length=d.length();
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  const m=new THREE.Matrix4().compose(new THREE.Vector3(...a),q,new THREE.Vector3(r,length,r));
  batch.add(limb,m,color);
}
// Leaf clusters: shaded from `low` at the crown's base to `high` at its top.
function addLeaves(batch,g,[x,y,z],[sx,sy,sz],yaw,base,top,crown){
  const t=Math.max(0,Math.min(1,(y-crown[0])/(crown[1]-crown[0]||1)));
  const c=new THREE.Color(0x4b6b34).lerp(new THREE.Color(0x7d9a4c),t*.85);
  batch.add(g,place(x,y,z,yaw,[sx,sy,sz]),c);
  void base;void top;
}

function buildKind(kind,detail,seed=17){
  const rand=seeded(seed+kind.length*31),leaves=new Batch(),wood=new Batch();
  const blob=cluster(detail,rand);
  const around=(n,r,y,k=1)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2+rand()*.6;return [Math.cos(a)*r*k,y,Math.sin(a)*r*k,a];});
  if(kind==='spruce'||kind==='pine'){
    addLimb(wood,[0,0,0],[0,9.6,0],.22,BARK_DARK);
    const cone=new THREE.ConeGeometry(1,1,detail?9:6,1,true).translate(0,.5,0);
    if(kind==='spruce'){
      const tiers=detail?7:4;
      for(let i=0;i<tiers;i++){
        const y=1.4+i*(8/tiers),r=(1-i/tiers)*2.6+.35;
        wood.add(cone,place(0,y,0,rand()*6,[r,8/tiers*1.6,r]),new THREE.Color(0x2c4a35).lerp(new THREE.Color(0x3f6446),i/tiers*.6));
      }
    }else{
      // Pine: a bare lower trunk and flat tufts on a few upturned limbs.
      for(const [x,y,z] of around(detail?6:4,1.6,5.5)){
        addLimb(wood,[0,y-.6,0],[x,y+.4,z],.07,BARK_DARK);
        leaves.add(blob,place(x,y+.6,z,rand()*6,[1.3,.6,1.3]),new THREE.Color(0x35553a));
      }
      leaves.add(blob,place(0,9,0,0,[1.4,.9,1.4]),new THREE.Color(0x3d6142));
    }
    cone.dispose();
  }else if(kind==='columnar'){
    addLimb(wood,[0,0,0],[0,7,0],.16);
    for(let i=0;i<(detail?7:4);i++){const y=3.2+i*(6/(detail?7:4)),r=1.2*(1-Math.abs(i-3)/6);
      addLeaves(leaves,blob,[(rand()-.5)*.5,y,(rand()-.5)*.5],[r+.5,1.3,r+.5],rand()*6,0,0,[3,9.5]);}
  }else if(kind==='locust'){
    // Airy: slim trunk, long spreading limbs, small separate clusters and sky between them.
    addLimb(wood,[0,0,0],[0,4,0],.17);
    for(const [x,y,z] of around(detail?5:3,3,7.2)){
      addLimb(wood,[0,3.6,0],[x,y,z],.08);
      for(let k=0;k<(detail?3:2);k++)addLeaves(leaves,blob,[x*(.6+k*.25)+(rand()-.5),y+(rand()-.3)*1.4,z*(.6+k*.25)+(rand()-.5)],[1.4,1,1.4],rand()*6,0,0,[5.5,9]);
    }
  }else if(kind==='vase'){
    addLimb(wood,[0,0,0],[0,3.2,0],.22);
    for(const [x,y,z] of around(detail?5:3,2.6,7.5)){
      addLimb(wood,[0,3,0],[x,y,z],.11);
      addLeaves(leaves,blob,[x*1.15,y+.9,z*1.15],[2.1,1.5,2.1],rand()*6,0,0,[6,10]);
    }
    addLeaves(leaves,blob,[0,8.8,0],[2.2,1.3,2.2],0,0,0,[6,10]);
  }else{ // round
    addLimb(wood,[0,0,0],[0,4.2,0],.2);
    for(const [x,y,z] of around(3,1.3,5.6))addLimb(wood,[0,3.8,0],[x,y,z],.09);
    const n=detail?7:4;
    for(const [x,y,z] of around(n,2,5.6))addLeaves(leaves,blob,[x,y+(rand()-.5),z],[2,1.8,2],rand()*6,0,0,[4,9.5]);
    addLeaves(leaves,blob,[0,8,0],[2.4,1.9,2.4],0,0,0,[4,9.5]);
    addLeaves(leaves,blob,[0,6.4,0],[2.6,2,2.6],0,0,0,[4,9.5]);
  }
  blob.dispose();
  // Merge wood (fixed colour) and leaves (flagged `leaf`: tinted by the instance colour).
  const a=leaves.geometry(),b=wood.geometry(),g=new THREE.BufferGeometry();
  for(const name of ['position','normal','color']){
    const x=a.attributes[name],y=b.attributes[name],merged=new Float32Array(x.array.length+y.array.length);
    merged.set(x.array);merged.set(y.array,x.array.length);g.setAttribute(name,new THREE.BufferAttribute(merged,x.itemSize));
  }
  const leaf=new Float32Array(a.attributes.position.count+b.attributes.position.count);leaf.fill(1,0,a.attributes.position.count);
  g.setAttribute('leaf',new THREE.BufferAttribute(leaf,1));
  a.dispose();b.dispose();g.computeBoundingSphere();
  return g;
}

// Foliage takes the instance colour; bark keeps its own.
export function treeMaterial(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float leaf;')
      .replace('#include <color_vertex>','vColor=vec4(1.0);\n#ifdef USE_COLOR\nvColor.rgb*=color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=mix(vec3(1.0),instanceColor.rgb,leaf);\n#endif');
  };
  material.customProgramCacheKey=()=>'toronto-species-tree';
  return material;
}

const NEAR_GEOMETRY=new Map(),FAR_GEOMETRY=new Map();
export function treeGeometry(kind,far=false){
  const cache=far?FAR_GEOMETRY:NEAR_GEOMETRY;
  if(!cache.has(kind))cache.set(kind,buildKind(kind,far?0:1));
  return cache.get(kind);
}
// Model kinds drawn procedurally; maples and oaks fall back to `round` until the GLBs arrive.
export const proceduralKind=kind=>kind==='maple'||kind==='oak'?'round':kind;

const TINTS={round:[1,1,1],vase:[.95,1.02,.95],locust:[1,1.06,.88],columnar:[1,1.06,.9],spruce:[1,1,1],pine:[1,1,1]};
// Instanced species trees: one InstancedMesh per kind and detail.
export function buildSpeciesTrees(trees,{far=()=>false,quality='high'}={}){
  const root=new THREE.Group();root.name='toronto:species-trees';
  const material=treeMaterial(),groups=new Map(),pose=new THREE.Matrix4(),colour=new THREE.Color();
  for(const tree of trees){
    const kind=proceduralKind(treeKind(tree)),key=kind+(far(tree)||quality==='low'?':far':'');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(tree);
  }
  let triangles=0;
  for(const [key,list] of groups){
    const [kind,lod]=key.split(':'),geometry=treeGeometry(kind,lod==='far');
    const mesh=new THREE.InstancedMesh(geometry,material,list.length);
    mesh.name='toronto:trees:'+key;
    list.forEach((tree,i)=>{
      const rand=seeded(Number(tree.id)%2147483647+3),h=treeHeight(tree)*(.92+rand()*.16);
      const s=h/10,wide=.9+rand()*.25;
      pose.copy(place(tree.x,0,tree.z,rand()*Math.PI*2,[s*wide,s,s*wide]));
      mesh.setMatrixAt(i,pose);
      const [r,g,b]=TINTS[kind],v=.88+rand()*.22;
      if(purpleLeaved(tree))colour.setRGB(.95,.6,.7);else colour.setRGB(r*v,g*v,b*v);
      mesh.setColorAt(i,colour);
    });
    mesh.castShadow=quality==='high'&&lod!=='far';mesh.receiveShadow=true;mesh.computeBoundingSphere();
    root.add(mesh);
    triangles+=geometry.attributes.position.count/3*list.length;
  }
  return {root,triangles,count:trees.length,dispose(){root.removeFromParent();for(const m of root.children)m.dispose();material.dispose();}};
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
