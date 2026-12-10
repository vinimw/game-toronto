import {buildStreets,streetObstacles,streetPlan} from './city-streets.js';
import {placeStation,stationMassing,stationModelKey} from './high-park-station.js';
import {entranceGate,entranceTrees} from './north-entrance-art.js';
import {EDGE_VARIANTS,buildEdgeForest,parkEdgeObstacles,parkEdgeTrees,selectEdgeTrees} from './toronto-park-edge.js';
import {buildParkSign} from './toronto-park-sign.js';
import {buildGateAura} from './gate-aura.js';
import {GATE_AURA,insideAura} from './regions.js';
import {buildStreetSurfaces,buildStreetFurniture,furniturePlan,furnitureObstacles,woodTrees} from './toronto-street-art.js';
import {buildTorontoBuildings} from './toronto-buildings.js';
import {corridorPolyline} from './toronto-city.js';
import {buildTraffic,trafficPlan,parkedObstacles} from './toronto-traffic.js';
import {buildTorontoContext,contextPlan,sceneTrees,treeObstacles} from './toronto-context.js';
import {buildSpeciesTrees,TREE_PACK_KEY} from './toronto-tree-models.js';

// Art of the real Toronto scene (docs/specs/0015, revision "cena Toronto"): OSM
// street finish, the High Park main gate and the High Park Station exterior. The
// scene is small (about 360 × 220 m), so everything is built on arrival; the two
// GLBs load once, with plain volumes shown until they are ready. It exposes the
// subset of the streaming interface the scene manager and the frame loop call.
export function torontoCityArt(scene,world,physicalObstacles){
  const flat={...world,terrain:{at:()=>0}};
  const plan=streetPlan(world);
  let quality='high',streets=null,surfaces=null,furniture=null,buildings=null,station=null,gate=null,disposed=false;
  // Spec 0017: Toronto street furniture and building art, all from the same OSM snapshot.
  const canopies=world.features.filter(f=>f.kind==='canopy').map(f=>f.points);
  const furnishing={...furniturePlan(world,plan,canopies,corridorPolyline(world)),lamps:plan.lamps,docks:plan.docks};
  const obstacles=[...streetObstacles(plan),...furnitureObstacles(furnishing)];
  // Iteration 2 of spec 0017: illustrative traffic; parked cars only where OSM maps parallel parking.
  obstacles.push(...parkedObstacles(trafficPlan(world).parked));
  let traffic=null,context=null,edgeModels=null,treePack=null;
  // Iteration 3: City of Toronto street trees inside the scene are solid; the surroundings are a backdrop.
  // Trees already drawn by the park edge (0016), the entrance and the OSM wood keep their place.
  const taken=[...parkEdgeTrees(world.city?.parkEdge,world.features),...entranceTrees.map(t=>({x:t[1],z:t[2]})),...woodTrees(world)]
    .filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.z));
  const fullContext=contextPlan(world,'high');
  const streetTrees=fullContext?sceneTrees(fullContext,corridorPolyline(world),obstacles,taken):{kept:[],dropped:[]};
  obstacles.push(...treeObstacles(streetTrees.kept));
  const cityBuildings=world.features.filter(f=>f.kind==='building'&&f.visual!=='station');
  const buildStreetArt=()=>{
    streets?.dispose();surfaces?.dispose();furniture?.dispose();buildings?.dispose();traffic?.clearObstacles(physicalObstacles);traffic?.dispose();context?.dispose();
    streets=buildStreets(world,plan,quality,{furniture:false,kerbTop:.13});scene.add(streets.root);
    surfaces=buildStreetSurfaces(world,quality);scene.add(surfaces.root);
    furniture=buildStreetFurniture(world,furnishing,quality);scene.add(furniture.root);
    buildings=buildTorontoBuildings(world,cityBuildings,quality);scene.add(buildings.root);
    traffic=buildTraffic(world,quality);scene.add(traffic.root);
    context=buildTorontoContext(world,quality,{sceneTreesKept:streetTrees.kept});if(context)scene.add(context.root);
    if(edgeModels)context?.attachParkModels(edgeModels);
    if(treePack)context?.attachTreePack(treePack);
  };
  buildStreetArt();
  const massing=stationMassing(world);scene.add(massing.root);
  // High Park seen from the street (spec 0016): the park's trees at the park's positions, solid
  // at the trunk inside the scene, and the brick HIGH PARK sign beside the gate.
  const edgeTrees=parkEdgeTrees(world.city?.parkEdge,world.features);
  obstacles.push(...parkEdgeObstacles(edgeTrees,world.bbox));
  const sign=buildParkSign();scene.add(sign.root);obstacles.push(...sign.obstacles);
  // The bluish aura in the gate's arch: touching it offers the way into High Park (regions.js).
  const aura=buildGateAura(GATE_AURA);scene.add(aura.root);
  let lastTick=performance.now();
  let forest=null;
  // Other mapped trees (natural=tree) keep a plain trunk and crown; the entrance trees are drawn with the park models.
  const entranceIds=new Set(entranceTrees.map(tree=>tree[0]).filter(Boolean));
  const mapped=[...(world.city?.points??[]).filter(point=>point.type==='tree'&&!entranceIds.has(point.osmId)),...woodTrees(world)];
  // Spec 0017: the same species models as the street trees (OSM species/genus/leaf_type), drawn
  // with the Handpainted Tree Pack once it loads (iteration 5).
  const trees=buildSpeciesTrees(mapped.map(m=>({id:m.osmId,x:m.x,z:m.z,species:m.tags?.species??m.tags?.genus??'',leaf:m.tags?.leaf_type,dbh:null})),{quality});
  for(const tree of mapped)obstacles.push({id:'toronto-tree:'+tree.osmId,sector:'toronto-trees',kind:'tree',x:tree.x,z:tree.z,radius:.24,height:6});
  if(mapped.length)scene.add(trees.root);
  for(const obstacle of obstacles)physicalObstacles.add(obstacle);
  const leases=[];
  const buildForest=()=>{
    forest?.dispose();forest=null;
    if(!edgeModels)return;
    forest=buildEdgeForest(selectEdgeTrees(edgeTrees,quality),edgeModels);scene.add(forest.root);
  };
  const ready=(async()=>{
    const {acquireEnvironmentAsset,acquireEntranceGate}=await import('./environment-assets.js');
    if(disposed)return;
    const stationLease=acquireEnvironmentAsset(stationModelKey),gateLease=acquireEntranceGate(),packLease=acquireEnvironmentAsset(TREE_PACK_KEY);
    leases.push(packLease);
    packLease.ready.then(pack=>{if(disposed)return;treePack=pack;trees.attach(pack);context?.attachTreePack(pack);})
      .catch(error=>console.warn('Toronto: pacote de árvores indisponível.',error));
    // Street maples and oaks (spec 0017, iteration 4) use the same park models.
    const used=[...new Set([...edgeTrees.map(tree=>tree.variant),...(context?.glbVariants??[])])];
    const treeLeases=used.map(variant=>[variant,acquireEnvironmentAsset(EDGE_VARIANTS[variant]+'-balanced.glb')]);
    leases.push(stationLease,gateLease,...treeLeases.map(([,lease])=>lease));
    const [stationModel,gateModel,...treeModels]=await Promise.all([stationLease.ready,gateLease.ready,...treeLeases.map(([,lease])=>lease.ready)]);
    if(disposed)return;
    edgeModels=new Map(used.map((variant,index)=>[variant,treeModels[index]]));
    buildForest();
    context?.attachParkModels(edgeModels);
    station=placeStation(world,stationModel);scene.add(station.root);massing.root.visible=false;
    for(const obstacle of station.obstacles)physicalObstacles.add(obstacle);
    gate=entranceGate(flat,gateModel);gate.name='toronto:high-park-gate';scene.add(gate);
  })();
  ready.catch(error=>console.warn('Toronto: modelos da estação ou do portão indisponíveis.',error));
  const state=()=>({station:station?'detailed':'massing',gate:gate?'detailed':'pending',streets:streets?'active':'pending',
    parkEdge:{trees:edgeTrees.length,drawn:forest?.trees??0,triangles:forest?.triangles??0,signTriangles:sign.triangles},
    plan:{kerbRuns:plan.kerbs.length,crosswalks:plan.paint.length,signals:plan.poles.length,lamps:plan.lamps.length,docks:plan.docks.length},
    surfaces:surfaces?.stats??null,traffic:traffic?.stats??null,context:context?{...context.stats,streetTreesDropped:streetTrees.dropped.length}:null,furniture:furniture?.stats??null,buildings:buildings?.stats??null});
  return {
    update(position){
      const now=performance.now(),dt=Math.min(.1,(now-lastTick)/1000);lastTick=now;
      if(position)aura.setTouching(insideAura(position));aura.tick(dt);
      traffic?.update(dt,position??null);traffic?.syncObstacles(physicalObstacles,position??null);
    },
    async prime(){await ready.catch(()=>{});},
    async primeSurroundings(spawn,{report}={}){
      report?.({done:0,total:1});
      await ready.catch(()=>{});
      report?.({done:1,total:1,sector:'toronto:station'});
    },
    async primeArrival(){await ready.catch(()=>{});return {ready:Boolean(station&&gate&&forest),...state()};},
    landmarkState:()=>null,
    landmarkBounds:()=>null,
    setQuality(profile){if(profile===quality)return;quality=profile;buildStreetArt();buildForest();},
    city:state,
    stats:()=>({sectors:[
      {id:'toronto:streets',state:streets?'active':'idle'},
      {id:'toronto:high-park-station',state:station?'active':'loading'},
      {id:'toronto:high-park-gate',state:gate?'active':'loading'},
      {id:'toronto:high-park-edge',state:forest?'active':'loading'},
    ],visiblePopInCount:0,lateActivationCount:0,city:state()}),
    dispose(){
      disposed=true;
      for(const obstacle of obstacles)physicalObstacles.remove(obstacle.id);
      if(station){for(const obstacle of station.obstacles)physicalObstacles.remove(obstacle.id);station.dispose();}
      gate?.removeFromParent();streets?.dispose();massing.dispose();forest?.dispose();sign.dispose();aura.dispose();
      trees.dispose();surfaces?.dispose();traffic?.clearObstacles(physicalObstacles);traffic?.dispose();context?.dispose();furniture?.dispose();buildings?.dispose();
      for(const lease of leases)lease.release();
    },
  };
}

