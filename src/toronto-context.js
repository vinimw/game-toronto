import * as THREE from 'three';
import {nearSegment,seeded} from './geo.js';
import {Batch,place,tintedMaterial,acquireTexture} from './toronto-batch.js';
import {normalizeRing,centroid} from './building-shape.js';
import {buildTorontoBuildings,brickWindowsTexture} from './toronto-buildings.js';
import {buildStreetSurfaces} from './toronto-street-art.js';
import {inventorySidewalks} from './toronto-sidewalks.js';
import {buildSpeciesTrees,treeKind,treeHeight,thinTrees,purpleLeaved} from './toronto-tree-models.js';
import {addPlinth,groundGrade} from './toronto-ground.js';
import {buildEdgeForest,EDGE_VARIANTS} from './toronto-park-edge.js';

// Surroundings of the Toronto scene (docs/specs/0017, iteration 3): the OSM buildings,
// streets, sidewalks and woods of a larger extract, plus the City of Toronto street trees,
// drawn as a backdrop around the playable box. Houses get their OSM walls and a gable roof
// over the outline's oriented rectangle; other buildings reuse the scene's builder.

const HOUSES=new Set(['house','detached','semidetached_house','terrace','bungalow']);
const SMALL=new Set(['garage','garages','shed','carport','hut','roof']);
const CONIFER=/spruce|pine|fir\b|cedar|hemlock|juniper|yew|larch|cypress|arborvitae/i;
const insideRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// Minimum-area rectangle aligned to one of the outline's edges.
export function orientedRectangle(ring){
  let best=null;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(l<.5)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],v=[-u[1],u[0]];
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(const [x,z] of ring){const pu=x*u[0]+z*u[1],pv=x*v[0]+z*v[1];u0=Math.min(u0,pu);u1=Math.max(u1,pu);v0=Math.min(v0,pv);v1=Math.max(v1,pv);}
    const area=(u1-u0)*(v1-v0);
    if(!best||area<best.area)best={area,u,v,u0,u1,v0,v1};
  }
  if(!best)return null;
  // Long axis first: the ridge runs along it.
  if(best.u1-best.u0<best.v1-best.v0){const {u,v,u0,u1,v0,v1}=best;best={...best,u:v,v:[-u[0],-u[1]],u0:v0,u1:v1,v0:-u1,v1:-u0};}
  const at=(pu,pv)=>[best.u[0]*pu+best.v[0]*pv,best.u[1]*pu+best.v[1]*pv];
  return {...best,length:best.u1-best.u0,width:best.v1-best.v0,at};
}

// What the backdrop keeps for a quality profile (Low: only the first ring around the playable box).
// Spec 0018: `data` is one sector's surroundings file (buildings, roads, walks, woods, trees).
export function contextPlan(world,quality='high',data=world.city?.context){
  if(!data?.buildings)return null;
  const context=data;
  const [w,n,e,s]=world.bbox,centre=[(w+e)/2,(n+s)/2];
  const reach=quality==='low'?120:Infinity,ring=([x,z])=>Math.max(w-x,x-e,n-z,z-s,0);
  const near=point=>ring(point)<=reach;
  const near2=points=>points.some(near);
  const buildings=context.buildings.filter(b=>near(centroid(b.points)));
  const trees=context.trees.filter(t=>t.inScene||near([t.x,t.z]));
  // Trees inside the playable box are solid; the ones on the walk to the station stay out.
  return {context,centre,reach,ring,bbox:data.bbox??data.bounds??world.bbox,
    houses:buildings.filter(b=>HOUSES.has(b.building)&&(b.levels??2)<=3),
    small:buildings.filter(b=>SMALL.has(b.building)),
    others:buildings.filter(b=>!HOUSES.has(b.building)&&!SMALL.has(b.building)||HOUSES.has(b.building)&&(b.levels??2)>3),
    roads:context.roads.filter(r=>near2(r.points)),walks:context.walks.filter(r=>near2(r.points)),
    woods:context.woods,trees};
}

// `trees`: the City street trees inside the playable box (spec 0018: `streetTrees` of the scene
// file), or a plan whose trees carry `inScene`.
export function sceneTrees(trees,keepClear=[],obstacles=[],taken=[]){
  const kept=[],dropped=[];
  // Obstacles indexed by cell: the box holds about two thousand trees since spec 0018.
  const cells=new Map(),key=(x,z)=>Math.floor(x/8)+':'+Math.floor(z/8);
  for(const o of obstacles){const k=key(o.x,o.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(o);}
  const nearObstacles=(x,z)=>{const out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...(cells.get(key(x+i*8,z+j*8))??[]));return out;};
  const takenCells=new Map();
  for(const o of taken){const k=key(o.x,o.z);if(!takenCells.has(k))takenCells.set(k,[]);takenCells.get(k).push(o);}
  const nearTaken=(x,z)=>{const out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...(takenCells.get(key(x+i*8,z+j*8))??[]));return out;};
  for(const tree of (Array.isArray(trees)?trees:trees.trees.filter(t=>t.inScene))){
    const taken=nearTaken(tree.x,tree.z);
    const obstacles=nearObstacles(tree.x,tree.z);
    if(taken.some(o=>Math.hypot(o.x-tree.x,o.z-tree.z)<3)){dropped.push(tree);continue;}
    const onWalk=keepClear.some((q,i)=>i&&nearSegment([tree.x,tree.z],keepClear[i-1],q)<1.3);
    const onThing=obstacles.some(o=>Math.hypot(o.x-tree.x,o.z-tree.z)<(o.radius??Math.hypot(o.halfX??0,o.halfZ??0))+.5);
    (onWalk||onThing?dropped:kept).push(tree);
  }
  // Iterations 4 and 6: fewer trees, keeping the bigger trunk where two stand within 5 m (was 3.5 m).
  const thinned=thinTrees(kept,5,taken);
  return {kept:thinned.kept,dropped:[...dropped,...thinned.dropped]};
}
export const treeObstacles=trees=>trees.map(t=>({id:'toronto-street-tree:'+t.id,sector:'toronto-trees',kind:'tree',x:t.x,z:t.z,radius:Math.min(.45,.18+(t.dbh??20)/250),height:7}));

// Trees inside OSM woods outside the playable box: a sparse jittered grid away from walks.
export function contextWoodTrees(plan,world,quality='high'){
  const [w,n,e,s]=world.bbox,spacing=quality==='low'?22:quality==='balanced'?18:15,out=[];
  const walks=plan.walks;
  for(const wood of plan.woods){
    const rand=seeded(wood.osmId%100000+7),xs=wood.points.map(p=>p[0]),zs=wood.points.map(p=>p[1]);
    for(let x=Math.min(...xs);x<Math.max(...xs);x+=spacing)for(let z=Math.min(...zs);z<Math.max(...zs);z+=spacing){
      const p=[x+(rand()-.5)*spacing*.8,z+(rand()-.5)*spacing*.8];
      if(p[0]>=w-2&&p[0]<=e+2&&p[1]>=n-2&&p[1]<=s+2)continue;
      if((plan.ring?plan.ring(p):0)>plan.reach||!insideRing(p,wood.points))continue;
      if(walks.some(r=>r.points.some((q,i)=>i&&nearSegment(p,r.points[i-1],q)<2.5)))continue;
      out.push({source:'wood',id:wood.osmId*1000+out.length,x:p[0],z:p[1],dbh:25+rand()*40,species:rand()<.2?'pine':'oak'});
    }
  }
  return out;
}

const WALLS=[[.78,.46,.37],[.70,.40,.33],[.62,.40,.34],[.86,.72,.55],[.92,.88,.80],[.80,.80,.76],[.66,.36,.30],[.74,.62,.50]];
const ROOFS=[0x4a4744,0x5a4a3e,0x3b3d40,0x6b5a4a,0x55565a,0x7a4a3a];
export function buildHouses(plan,quality){
  const walls=new Batch(),solid=new Batch(),roofs=new Batch();
  for(const house of [...plan.houses,...plan.small]){
    const ring=normalizeRing(house.points);if(!ring||ring.length<3)continue;
    const rect=orientedRectangle(ring);if(!rect)continue;
    const rand=seeded(house.osmId%2147483647),small=SMALL.has(house.building);
    // Spec 0018: level on the highest ground under the house, with a plinth down the slope.
    const grade=groundGrade(ring);Batch.lift=grade.high;
    if(grade.high-grade.low>.05)addPlinth((...q)=>solid.quad(...q),ring,grade.high-grade.low+.3,new THREE.Color(0x7d7468));
    const levels=small?1:house.levels??2,eave=small?2.6:levels*3+.45;
    const tint=new THREE.Color(...WALLS[Math.floor(rand()*WALLS.length)]).multiplyScalar(.94+rand()*.12);
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
      const normal=[(b[1]-a[1])/l,-(b[0]-a[0])/l],bays=Math.max(1,Math.round(l/3)),u1=bays/2,vb=eave/6;
      const target=small||l<2.5?solid:walls;
      if(target===walls)walls.quad([a[0],0,a[1]],[b[0],0,b[1]],[b[0],eave,b[1]],[a[0],eave,a[1]],tint,[normal[0],0,normal[1]],[[0,0],[u1,0],[u1,vb],[0,vb]]);
      else solid.quad([a[0],0,a[1]],[b[0],0,b[1]],[b[0],eave,b[1]],[a[0],eave,a[1]],tint.clone().multiplyScalar(.9),[normal[0],0,normal[1]]);
    }
    const roof=new THREE.Color(ROOFS[Math.floor(rand()*ROOFS.length)]);
    const over=.35,{u0,u1,v0,v1,at}=rect,y=(p,h)=>[p[0],h,p[1]];
    if(small||house.roofShape==='flat'||rect.width>16){
      const tri=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
      for(const [i,j,k] of tri)roofs.tri(y(ring[i],eave),y(ring[j],eave),y(ring[k],eave),roof.clone().multiplyScalar(1.1),[0,1,0]);
      continue;
    }
    // Gable: ridge along the long axis, eaves overhanging the rectangle.
    const ridge=eave+rect.width*.5*(.55+rand()*.3),vm=(v0+v1)/2;
    const A=at(u0-over,v0-over),B=at(u1+over,v0-over),C=at(u1+over,v1+over),D=at(u0-over,v1+over);
    const R0=at(u0-over,vm),R1=at(u1+over,vm);
    roofs.quad(y(A,eave-.15),y(B,eave-.15),y(R1,ridge),y(R0,ridge),roof,[...[rect.v[0]*-1,1,rect.v[1]*-1]]);
    roofs.quad(y(D,eave-.15),y(C,eave-.15),y(R1,ridge),y(R0,ridge),roof.clone().multiplyScalar(.92),[rect.v[0],1,rect.v[1]]);
    // Gable end walls on the rectangle's short sides.
    const g0=[at(u0,v0),at(u0,v1),at(u0,vm)],g1=[at(u1,v0),at(u1,v1),at(u1,vm)];
    solid.tri(y(g0[0],eave),y(g0[1],eave),y(g0[2],ridge),tint.clone().multiplyScalar(.95),[-rect.u[0],0,-rect.u[1]]);
    solid.tri(y(g1[0],eave),y(g1[1],eave),y(g1[2],ridge),tint.clone().multiplyScalar(.95),[rect.u[0],0,rect.u[1]]);
    // Front porch roof or chimney on some houses.
    if(rand()<.35){const c=at(u1-1,v0+rect.width*.25);solid.add(new THREE.BoxGeometry(.7,1.6,.7),place(c[0],ridge-.3,c[1]),new THREE.Color(.55,.33,.28));}
  }
  Batch.lift=0;
  return {walls,solid,roofs};
}

// Houses as three merged meshes (walls with the brick-and-windows texture, plain parts, roofs).
// Spec 0018: also used for the playable box's own houses, one batch per sector.
export function houseBatch(houses,quality='high'){
  const {walls,solid,roofs}=buildHouses({houses:houses.filter(h=>!SMALL.has(h.building)),small:houses.filter(h=>SMALL.has(h.building))},quality);
  const root=new THREE.Group();root.name='toronto:houses';
  const lease=acquireTexture('brick-windows',quality==='low'?256:512,brickWindowsTexture),texture=lease.texture,disposers=[()=>lease.release()];
  const meshes=[[walls,tintedMaterial(texture)],[solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9})],[roofs,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95})]];
  for(const [batch,material] of meshes){
    if(batch.empty){material.dispose();continue;}
    const geometry=batch.geometry(),mesh=new THREE.Mesh(geometry,material);
    mesh.receiveShadow=true;mesh.castShadow=quality==='high';mesh.name='toronto:context-houses';root.add(mesh);
    disposers.push(()=>{geometry.dispose();material.dispose();});
  }
  return {root,triangles:walls.triangles+solid.triangles+roofs.triangles,
    dispose(){root.removeFromParent();for(const d of disposers)d();}};
}

export function buildTorontoContext(world,quality='high',{sceneTreesKept=[],data}={}){
  const plan=contextPlan(world,quality,data);
  if(!plan)return null;
  const root=new THREE.Group();root.name='toronto:context';
  const disposers=[],timing={};let mark=performance.now();
  const lap=name=>{const now=performance.now();timing[name]=Math.round(now-mark);mark=now;};
  // Streets and sidewalks with the scene's own surfaces and lane paint.
  const roadFeatures=[...plan.roads.map(r=>({kind:'path',osmId:r.osmId,tags:{...r,points:undefined},points:r.points})),
    ...plan.walks.map(r=>({kind:'path',osmId:r.osmId,tags:{...r,points:undefined},points:r.points}))];
  // Spec 0018: missing sidewalks of the surroundings' streets, as in the scene (buildings stop them).
  roadFeatures.push(...inventorySidewalks({features:[...roadFeatures,...plan.context.buildings.map(b=>({kind:'building',points:b.points}))],bbox:plan.bbox}).features);
  const surfaces=buildStreetSurfaces({features:roadFeatures,bbox:plan.bbox,clips:[world.bbox,world.city?.area]},quality);
  surfaces.root.position.y=-.012;root.add(surfaces.root);disposers.push(()=>surfaces.dispose());lap('surfaces');
  // Other buildings: the scene's builder with the context streets as frontage.
  const others=plan.others.map(b=>({kind:'building',osmId:b.osmId,tags:{building:b.building,...(b.levels?{'building:levels':String(b.levels)}:{}),...(b.name?{name:b.name}:{})},points:b.points}));
  const buildings=buildTorontoBuildings({features:roadFeatures,city:{points:[],buildingParts:[]}},others,quality==='high'?'balanced':quality);
  root.add(buildings.root);disposers.push(()=>buildings.dispose());lap('buildings');
  // Houses.
  const houses=houseBatch([...plan.houses,...plan.small],quality);
  root.add(houses.root);disposers.push(()=>houses.dispose());lap('houses');
  // Trees: City street trees and OSM trees around, thinned (iterations 4–5: High keeps 5 m in the
  // first 150 m ring and 10 m beyond, Balanced and Low 6 m and 12 m), the scene's own solid ones,
  // and the woods. All are drawn with the Handpainted Tree Pack (iteration 5) once it loads, except
  // maples and oaks near the walk, which get High Park's GLBs (iteration 4).
  const [bw,bn,be,bs]=world.bbox,ring=t=>Math.max(bw-t.x,t.x-be,bn-t.z,t.z-bs,0);
  const [cx,cz]=[(bw+be)/2,(bn+bs)/2];
  const quadrant=t=>t.inScene?'scene':Math.abs(t.x-cx)>Math.abs(t.z-cz)?(t.x>cx?'e':'w'):(t.z>cz?'s':'n');
  // Iteration 6: fewer trees for performance (was 5/10 and 6/12).
  const [nearSpacing,farSpacing]=quality==='high'?[7,14]:[8,16];
  const woodTrees=contextWoodTrees(plan,world,quality);lap('woods');
  const around=plan.trees.filter(t=>!t.inScene);
  const near=thinTrees(around.filter(t=>ring(t)<=150),nearSpacing,sceneTreesKept);
  const far=thinTrees(around.filter(t=>ring(t)>150),farSpacing,near.kept);
  const all=[...sceneTreesKept,...near.kept,...far.kept,...woodTrees];
  // Balanced (and mobile) keep the High Park GLBs and the detailed pack trees to the playable scene;
  // High draws them out to 150 m around it.
  const reach=quality==='high'?150:0;
  const parkModel=t=>quality!=='low'&&t.source!=='wood'&&['maple','oak'].includes(treeKind(t))&&(t.inScene||ring(t)<=reach);
  const glbTrees=all.filter(parkModel);
  // Spec 0018: the OSM woods inside the playable box (643 trees near Keele) are impostors below High.
  const farTree=t=>t.inScene?t.source==='wood'&&quality!=='high':ring(t)>reach||t.source==='wood'&&ring(t)>Math.min(60,reach);
  const species=buildSpeciesTrees(all.filter(t=>!parkModel(t)),{far:farTree,quality,chunk:quadrant});
  root.add(species.root);disposers.push(()=>species.dispose());lap('trees');
  let parkForest=null;
  disposers.push(()=>parkForest?.dispose());
  const attachParkModels=models=>{
    if(parkForest||!glbTrees.length||!models)return;
    const heights=new Map([...models].map(([variant,model])=>[variant,new THREE.Box3().setFromObject(model).max.y||10]));
    const placed=glbTrees.map(t=>{
      const rand=seeded(Number(t.id)%2147483647+3),maple=treeKind(t)==='maple';
      const variant=maple?(Number(t.id)%3===0?1:0):(Number(t.id)%2?2:3);
      if(!models.has(variant))return null;
      return {x:t.x,z:t.z,variant,yaw:rand()*Math.PI*2,scale:treeHeight(t)*(.92+rand()*.16)/heights.get(variant),tint:purpleLeaved(t)?[.78,.42,.5]:null};
    }).filter(Boolean);
    parkForest=buildEdgeForest(placed,models);parkForest.root.name='toronto:street-trees-park-models';
    root.add(parkForest.root);
  };
  root.userData={system:'toronto-context',representation:'OSM surroundings and City of Toronto street trees; house roofs and colours are illustrative'};
  return {root,plan,timing,attachParkModels,attachTreePack:pack=>species.attach(pack),glbVariants:[...new Set(glbTrees.map(t=>treeKind(t)==='maple'?[0,1]:[2,3]).flat())],
    get stats(){return {houses:plan.houses.length,small:plan.small.length,others:plan.others.length,roads:plan.roads.length,walks:plan.walks.length,
      trees:all.length,parkModelTrees:glbTrees.length,parkModelsDrawn:parkForest?.trees??0,speciesTrees:species.count,thinnedAway:near.dropped.length+far.dropped.length,woodTrees:woodTrees.length,
      packTrees:species.count,packAttached:species.attached,speciesTriangles:species.triangles,parkTriangles:parkForest?.triangles??0,
      triangles:houses.triangles+buildings.stats.triangles,drawCalls:root.children.length+buildings.root.children.length+surfaces.root.children.length-2};},
    dispose(){root.removeFromParent();for(const d of disposers)d();}};
}
