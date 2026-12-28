import {buildTimHortonsStores} from './tim-hortons.js';
import {buildBeaverTailsStand} from './beavertails-stand.js'; // Spec 0223
import {residentBytes,parseResident,disposeResident,buildStreetResidents} from './street-resident.js';
import {buildStreets,streetObstacles,streetPlan} from './city-streets.js';
import {createStreetFooting} from './street-footing.js';
import {placeStation,stationMassing,stationModelKey} from './high-park-station.js';
import {entranceGate,entranceTrees} from './north-entrance-art.js';
import {EDGE_VARIANTS,buildEdgeForest,parkEdgeObstacles,parkEdgeTrees,selectEdgeTrees} from './toronto-park-edge.js';
import {buildParkSign,parkSign} from './toronto-park-sign.js';
import {activeGround,groundY,setActiveGround} from './toronto-ground.js';
import {buildPortal} from './portal-arch.js';
import {GATE_AURA,insideAura} from './regions.js';
import {streetFootprint,buildStreetSurfaces,buildStreetFurniture,furniturePlan,furnitureObstacles,woodTrees,setBenchTrees,setBenchBearings} from './toronto-street-art.js';
import {buildRiverdaleView} from './riverdale-view.js';
import {buildRiverdalePark} from './riverdale-park.js';
import {atSunset,nearSunset} from './sunset.js'; // spec 0114, 0119
import {buildTorontoBuildings,planBuilding} from './toronto-buildings.js';
import {corridorPolyline} from './toronto-city.js';
import {buildAmbientTraffic} from './ambient-traffic.js'; // Spec 0185
import {tickSignals} from './traffic-signals.js'; // Spec 0196
import {buildTraffic,trafficPlan,quayTrafficPlan,avenueTrafficPlan,splitAvenuePlan,crossingTrafficPlan,yongeTrafficPlan,spadinaTrafficPlan,carDistance,parkedObstacles} from './toronto-traffic.js';
import * as THREE from 'three';
import {buildTorontoContext,sceneTrees,treeObstacles,houseBatch} from './toronto-context.js';
import {createSectorStreaming,sectorId,sectorDistance,paceTowardsUnbuilt} from './toronto-sectors.js';
import {buildTtcStations} from './toronto-stations.js';
import {buildSpeciesTrees,TREE_PACK_KEY} from './toronto-tree-models.js';
import {buildCorridorSectorStepped} from './toronto-corridor.js';
import {buildSkyline} from './toronto-skyline.js';
import {buildLandmarks,landmarkObstacles,landmarkCameraVolumes} from './toronto-landmarks.js';
import {shopById,shopCameraVolumes,shopPatioObstacles} from './village-shops.js';
import {buildSpans} from './toronto-spans.js';
import {crossingObstacles,deckCeiling,underBridge} from './landmark-crossings.js';
import {buildTrenches} from './trenches.js';
import {buildMetroPortals,metroRegistry} from './metro.js';
import {portalZones} from './portal-zones.js';
import {createStreetcarService} from './streetcar-service.js';
import {createBusService} from './bus/bus-service.js'; // Spec 0204
import {createFerryService} from './ferry-service.js';
import {groundTile} from './toronto-ground.js';
import {createWaterfront} from './toronto-waterfront.js';
import {frontStreetPlan} from './front-street.js';
import {buildGardiner,isElevatedRoad} from './toronto-gardiner.js';

// Art of the real Toronto scene (docs/specs/0015, revision "cena Toronto"): OSM
// street finish, the High Park main gate and the High Park Station exterior. The
// scene is small (about 360 × 220 m), so everything is built on arrival; the two
// GLBs load once, with plain volumes shown until they are ready. It exposes the
// subset of the streaming interface the scene manager and the frame loop call.
export function torontoCityArt(scene,world,physicalObstacles,cameraObstacles=[]){
  // Spec 0018: the HRDEM ground (map-loader.js) for every builder; flat when it is missing.
  const ground=world.city?.ground??null;setActiveGround(ground);
  const grounded={...world,terrain:ground??{at:()=>0}};
  // Spec 0018: kerbs, lamps and docks over the whole playable box (was the 0015 block only).
  const plan=streetPlan(world,world.city?.area);
  // Spec 0109: what is drawn over the ground, for her feet; the playable squares add theirs as they are built.
  if(world.city&&ground){world.city.footing=createStreetFooting();world.city.footing.add('scene',world.bbox,streetFootprint(world,plan.kerbs));
    world.city.footing.cover('scene',world.bbox,world.features.filter(f=>f.kind==='green'&&f.points?.length>2).map(f=>({points:f.points,height:0,grass:true})));}
  let quality='high',streets=null,surfaces=null,furniture=null,buildings=null,station=null,gate=null,disposed=false;
  // Spec 0017: Toronto street furniture and building art, all from the same OSM snapshot.
  const canopies=world.features.filter(f=>f.kind==='canopy'&&f.visual!=='ttc-station').map(f=>f.points);
  const furnishing={...furniturePlan(world,plan,canopies,corridorPolyline(world),portalZones(metroRegistry(world.city))),lamps:plan.lamps,docks:plan.docks};
  const obstacles=[...streetObstacles(plan),...furnitureObstacles(furnishing)];
  // Iteration 2 of spec 0017: illustrative traffic; parked cars only where OSM maps parallel parking.
  // Spec 0115: with the overview file, its Bloor routes run the whole street, the cars spread along it and drawn only around her.
  const streetTraffic=trafficPlan(world),wholeBloor=streetTraffic.sources.some(s=>s.spacing);
  obstacles.push(...parkedObstacles(streetTraffic.parked));
  let traffic=null,edgeModels=null,treePack=null;
  // Iteration 3: City of Toronto street trees inside the scene are solid; the surroundings are a backdrop.
  // Trees already drawn by the park edge (0016), the entrance and the OSM wood keep their place.
  const taken=[...parkEdgeTrees(world.city?.parkEdge,world.features),...entranceTrees.map(t=>({x:t[1],z:t[2]})),...woodTrees(world)]
    .filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.z));
  const streetTrees=sceneTrees(world.city?.streetTrees??[],corridorPolyline(world),obstacles,taken);
  obstacles.push(...treeObstacles(streetTrees.kept));
  // Spec 0018: what is global (streets, paint, furniture, traffic, collision) is built once; the
  // rest is built by sector as the character walks (toronto-sectors.js).
  // Spec 0018: Keele and Dundas West exteriors, with their pavilions and piers solid.
  const ttc=buildTtcStations(world,'high');scene.add(ttc.root);obstacles.push(...ttc.obstacles);
  const cityBuildings=world.features.filter(f=>f.kind==='building'&&f.visual!=='station'&&f.visual!=='ttc-station');
  const centre=points=>[points.reduce((t,p)=>t+p[0],0)/points.length,points.reduce((t,p)=>t+p[1],0)/points.length];
  const bySector=(items,at)=>{const out=new Map();for(const item of items){const id=sectorId(...at(item));if(!out.has(id))out.set(id,[]);out.get(id).push(item);}return out;};
  const housePlans=new Set(cityBuildings.filter(f=>planBuilding(f,world)?.type==='house'));
  const sectorBuildings=bySector(cityBuildings.filter(f=>!housePlans.has(f)),f=>centre(f.points));
  const sectorHouses=bySector([...housePlans].map(f=>({osmId:f.osmId,building:f.tags?.building??'house',
    levels:Number.parseFloat(f.tags?.['building:levels'])||null,roofShape:f.tags?.['roof:shape'],points:f.points})),h=>centre(h.points));
  const sectorTrees=bySector(streetTrees.kept,t=>[t.x,t.z]);
  const sectors=world.city?.sectors?.length?world.city.sectors:[{id:'toronto:scene',bounds:world.bbox,status:'playable',context:null}];
  const sectorById=new Map(sectors.map(s=>[s.id,s]));
  const emptyContext={buildings:[],roads:[],walks:[],woods:[],trees:[]};
  const loadContext=async sector=>{
    if(!sector.context)return emptyContext;
    const {assets}=await import('./asset-fetch.js');
    const data=JSON.parse(new TextDecoder().decode(await assets.load(sector.context)));
    // Spec 0072: motorway ways are the Gardiner module's (deck and ground ramps).
    // Spec 0114: the Don Valley Parkway lies on the ground.
    if(world.city?.waterfront&&!atSunset(sector.bounds[0],sector.bounds[1]))for(const key of ['roads','edge'])if(data[key])data[key]=data[key].filter(road=>!isElevatedRoad(road));
    return data;
  };
  // One step per frame (spec 0018): a sector never costs one long frame while she walks.
  // A task boundary, not requestAnimationFrame: hidden tabs pause rAF and would stall the loading screen.
  const nextFrame=()=>new Promise(resolve=>setTimeout(resolve,0));
  // Spec 0019: a playable corridor sector is a whole street block of the walk, built from its file.
  const corridorStations=world.city?.corridorStations??[],unionBuilding=world.city?.corridor?.unionBuilding??null;
  const overhead=new Set((world.city?.landmarks?.landmarks??[]).flatMap(l=>l.overhead??[])); // spec 0043
  const buildCorridor=async(sector,data,timing,bytes)=>{
    await nextFrame();
    const residentModel=await parseResident(bytes);
    if(disposed){if(residentModel)disposeResident(residentModel);return null;}
    let built;
    try{built=await buildCorridorSectorStepped(nextFrame,world,data,quality,{material:world.city?.groundMaterial,stations:corridorStations,unionBuilding,overhead,residentModel});}
    catch(error){if(residentModel)disposeResident(residentModel);throw error;}
    Object.assign(timing,built.timing);
    if(disposed){built.dispose();return null;}
    for(const o of built.obstacles)physicalObstacles.add(o);
    cameraObstacles.push(...built.cameraObstacles);
    if(treePack)built.attachTreePack(treePack);
    scene.add(built.root);
    return {sector,root:built.root,timing,corridor:true,context:null,attachTreePack:pack=>built.attachTreePack(pack),get stats(){return built.stats;},
      dispose(){for(const o of built.obstacles)physicalObstacles.remove(o.id);
        for(const c of built.cameraObstacles){const i=cameraObstacles.indexOf(c);if(i>=0)cameraObstacles.splice(i,1);}
        built.dispose();}};
  };
  const buildSector=async(sector,{data,fetchMs,residentBytes:bytes})=>{
    const timing={fetch:fetchMs};let mark=performance.now();
    const lap=name=>{const now=performance.now();timing[name]=Math.round(now-mark);mark=now;};
    if(disposed)return null;
    if(data.playable)return buildCorridor(sector,data,timing,bytes);
    const root=new THREE.Group();root.name='toronto:sector:'+sector.id;
    const parts=[];let context=null;
    const residentObstacles=[];
    const handle={sector,root,timing,get context(){return context;},
      get stats(){return {buildings:buildings.length,houses:houses.length,...(context?.stats??{})};},
      dispose(){root.removeFromParent();for(const o of residentObstacles)physicalObstacles.remove(o.id);for(const part of parts)part.dispose();}};
    const own=sector.id==='toronto:scene';
    const buildings=own?cityBuildings.filter(f=>!housePlans.has(f)):sectorBuildings.get(sector.id)??[];
    const houses=own?[...sectorHouses.values()].flat():sectorHouses.get(sector.id)??[];
    try{
      const model=await parseResident(bytes);
      if(model){const residents=buildStreetResidents(sector.id,model,quality);
        if(residents){root.add(residents.mesh);parts.push(residents);residentObstacles.push(...residents.obstacles);for(const o of residents.obstacles)physicalObstacles.add(o);}
        else disposeResident(model);}
      // Spec 0198: the Tim Hortons storefronts of this sector.
      const timStores=buildTimHortonsStores(sector.id,quality);
      if(timStores){root.add(timStores.root);parts.push(timStores);residentObstacles.push(...timStores.obstacles);for(const o of timStores.obstacles)physicalObstacles.add(o);}
      // Spec 0223: the BeaverTails stand on Centre Island.
      const beaverTails=buildBeaverTailsStand(sector.id);
      if(beaverTails){root.add(beaverTails.root);parts.push(beaverTails);residentObstacles.push(...beaverTails.obstacles);for(const o of beaverTails.obstacles)physicalObstacles.add(o);}
      // Spec 0019: the detailed ground of this sector (the far ground is coarse).
      const tileGeometry=ground&&world.city?.groundMaterial?groundTile(ground,sector.bounds):null;
      if(tileGeometry){const tile=new THREE.Mesh(tileGeometry,world.city.groundMaterial);tile.position.y=-.1;tile.receiveShadow=true;tile.name='toronto:ground-tile';root.add(tile);parts.push({dispose:()=>tileGeometry.dispose()});}
      if(buildings.length){await nextFrame();mark=performance.now();const built=buildTorontoBuildings(world,buildings,quality);root.add(built.root);parts.push(built);lap('buildings');}
      if(houses.length){await nextFrame();mark=performance.now();const built=houseBatch(houses,quality);root.add(built.root);parts.push(built);lap('houses');}
      await nextFrame();mark=performance.now();
      context=buildTorontoContext(world,quality,{data,sceneTreesKept:own?[...streetTrees.kept,...[...mappedTrees.values()].flat()]:[...sectorTrees.get(sector.id)??[],...mappedTrees.get(sector.id)??[]]});lap('context');if(context)timing.contextParts=context.timing;
      if(context){root.add(context.root);parts.push(context);if(edgeModels)context.attachParkModels(edgeModels);if(treePack)context.attachTreePack(treePack);lap('attach');}
    }catch(error){handle.dispose();throw error;}
    if(disposed){handle.dispose();return null;}
    scene.add(root);
    return handle;
  };
  const streaming=createSectorStreaming(sectors,buildSector,{
    prepare:async sector=>{
      const started=performance.now();
      const [data,bytes]=await Promise.all([loadContext(sector),residentBytes(sector.id)]);
      return {data,residentBytes:bytes,fetchMs:Math.round(performance.now()-started)};
    }}); // spec 0101
  const contexts=()=>streaming.handles().map(h=>h.context).filter(Boolean);
  const sectorSummary=()=>{const handles=streaming.handles();const sum=key=>handles.reduce((t,h)=>t+(h.stats[key]??0),0);
    return {active:handles.length,buildings:sum('buildings'),houses:sum('houses')+sum('small'),contextBuildings:sum('others'),trees:sum('trees'),packTrees:sum('packTrees'),parkModelsDrawn:sum('parkModelsDrawn'),triangles:sum('triangles'),speciesTriangles:sum('speciesTriangles'),parkTriangles:sum('parkTriangles'),parkModelTrees:sum('parkModelTrees')};};
  const buildStreetArt=()=>{
    streets?.dispose();surfaces?.dispose();furniture?.dispose();traffic?.clearObstacles(physicalObstacles);traffic?.dispose();
    streets=buildStreets(grounded,plan,quality,{furniture:false,kerbTop:.13});scene.add(streets.root);
    surfaces=buildStreetSurfaces(world,quality,plan.paint);scene.add(surfaces.root);
    furniture=buildStreetFurniture(world,furnishing,quality);scene.add(furniture.root);
    traffic=buildTraffic(world,quality,{plan:streetTraffic,...(wholeBloor?{cars:84,warm:5,scatter:true,drawRadius:420}:{})});scene.add(traffic.root);
  };
  buildStreetArt();
  const skyline=world.city?.skyline?buildSkyline(world.city.skyline):null;if(skyline)scene.add(skyline.root);
  const evening=Boolean(import.meta.env?.DEV&&new URLSearchParams(globalThis.location?.search).has('evening'));
  const landmarks=world.city?.landmarks?buildLandmarks(world.city.landmarks,{groundY,evening}):null;if(landmarks)scene.add(landmarks.root);
  // Spec 0114: Riverdale Park, its view and its sunset.
  // Built the first time she is there: the rest of the city does not pay for it.
  const riverdaleData=ground?world.city?.riverdale??null:null;let riverdale=null;
  if(riverdaleData)setBenchBearings(riverdaleData.benches);
  const syncRiverdale=position=>{
    const near=Boolean(riverdaleData&&position)&&nearSunset(...position); // Spec 0119: a little before the light changes
    if(near&&!riverdale){
      const roads=(world.city.overview?.roads??[]).filter(r=>!r.walk&&r.points?.some(p=>atSunset(...p)));
      riverdale={park:buildRiverdalePark(riverdaleData,{spans:ground.spans,roads}),view:buildRiverdaleView(riverdaleData,quality)};
      scene.add(riverdale.park.root,riverdale.view.root);for(const obstacle of riverdale.park.obstacles)physicalObstacles.add(obstacle);
    }
    if(!riverdale)return;
    riverdale.view.root.visible=riverdale.park.root.visible=near;
    if(near)riverdale.view.sync(id=>streaming.isActive(id)); // a square that is built takes its far trees and roofs away
  };
  world.city?.sunset?.attach({skyline,landmarks});
  scene.userData.dayNight?.attach({skyline,landmarks}); // Spec 0153
  // Spec 0043: `?evening` (dev only) is a still preview of the landmarks' lighting at dusk: the same
  // lights dimmed and a dusk sky. Not a day/night cycle; the game itself stays in daylight.
  if(evening&&!scene.userData.dayNight){const dusk=new THREE.Color(0x2a3350);scene.background=dusk;scene.userData.citySky?.dome.removeFromParent();if(scene.fog)scene.fog.color=dusk;
    scene.traverse(o=>{if(o.isHemisphereLight)o.intensity*=.28;if(o.isDirectionalLight)o.intensity*=.12;});}
  // Spec 0019: the metro portals' auras at the stations' main entrances.
  const portals=buildMetroPortals(metroRegistry(world.city),groundY);scene.add(portals.root);
  let skylineSync=0;
  const massing=stationMassing(grounded);scene.add(massing.root);
  // High Park seen from the street (spec 0016): the park's trees at the park's positions, solid
  // at the trunk inside the scene, and the brick HIGH PARK sign beside the gate.
  const edgeTrees=parkEdgeTrees(world.city?.parkEdge,world.features);
  obstacles.push(...parkEdgeObstacles(edgeTrees,world.bbox));
  const sign=buildParkSign();sign.root.position.y+=groundY(parkSign.x,parkSign.z);scene.add(sign.root);obstacles.push(...sign.obstacles);
  // The bluish aura in the gate's arch: touching it offers the way into High Park (regions.js).
  const aura=buildPortal({box:GATE_AURA,variant:'park',label:'High Park'});aura.root.position.y+=groundY(...GATE_AURA.center);scene.add(aura.root);
  let lastTick=performance.now();
  let forest=null;
  // Other mapped trees (natural=tree) keep a plain trunk and crown; the entrance trees are drawn with the park models.
  const entranceIds=new Set(entranceTrees.map(tree=>tree[0]).filter(Boolean));
  const mapped=[...(world.city?.points??[]).filter(point=>point.type==='tree'&&!entranceIds.has(point.osmId)),...woodTrees(world)];
  // Spec 0017: the same species models as the street trees (OSM species/genus/leaf_type), drawn
  // with the Handpainted Tree Pack once it loads (iteration 5).
  // Spec 0018: drawn by sector with the street trees (they were one global, fully detailed batch).
  const mappedTrees=bySector(mapped.map(m=>({id:m.osmId,x:m.x,z:m.z,species:m.tags?.species??m.tags?.genus??'',leaf:m.tags?.leaf_type,dbh:null,inScene:true,source:m.wood?'wood':'osm'})),t=>[t.x,t.z]);
  for(const tree of mapped)obstacles.push({id:'toronto-tree:'+tree.osmId,sector:'toronto-trees',kind:'tree',x:tree.x,z:tree.z,radius:.24,height:6});
  // Spec 0043: the landmarks' footprints are solid (their models only add detail above them).
  obstacles.push(...landmarkObstacles(world.city?.landmarks),...shopPatioObstacles(world.city?.landmarks?.landmarks),...crossingObstacles(world.city?.landmarks));
  cameraObstacles.push(...shopCameraVolumes(world.city?.landmarks?.landmarks,(x,z)=>ground?.at(x,z)??0)); // spec 0109
  cameraObstacles.push(...landmarkCameraVolumes(world.city?.landmarks,(x,z)=>ground?.at(x,z)??0,l=>shopById(l.id)?.fronts)); // the boom stops at landmark walls too
  // Spec 0043 (revisão 10): the vertical cuts (retaining walls, the Lower Simcoe underpass).
  const deckAbove=deckCeiling(world.city?.landmarks,ground?(x,z)=>ground.at(x,z):null);
  // Spec 0072: the cutting's walls open where a bridge deck crosses them.
  const landmarkDeck=underBridge(world.city?.landmarks?.landmarks,1);
  const openWall=(x,z)=>Boolean(landmarkDeck?.(x,z))||Boolean(ground?.spans?.contains(x,z,.5));
  // ...and stop under its surface (the wall stays below it, as the abutment).
  const wallCeiling=(x,z)=>ground?.spans?.contains(x,z,.5)?ground.spans.at(x,z)+.25:deckAbove(x,z);
  const bridges=ground?.spans?.decks.length?buildSpans(ground.spans,ground.land):null;
  const trenches=ground?.trenches?.length?buildTrenches(ground.trenches,{groundMaterial:world.city?.groundMaterial,ceiling:wallCeiling,open:openWall,onStreet:ground.onStreet}):null;
  if(trenches){scene.add(trenches.root);obstacles.push(...trenches.obstacles);}
  // Spec 0072: the lake and the waterfront, and the Gardiner lifted off the ground.
  const waterfront=world.city?.waterfront&&ground?.water?createWaterfront(world.city.waterfront,{ground,water:ground.water,surfaces:world.city.waterSurfaces}):null;
  // Spec 0076 (V10): the planted trees of the islands use the same species models as every other tree (oak, maple, birch-like, spruce, pine).
  if(waterfront?.islandTrees?.length){
    const SPECIES={broadleaf:['oak','maple','oak','honey locust sp'],birch:['serviceberry'],conifer:['spruce','white pine'],willow:['elm']};
    const extra=bySector(waterfront.islandTrees.map((t,i)=>{
      const options=SPECIES[t.kind]??SPECIES.broadleaf,species=options[i%options.length];
      return {id:'island-tree:'+i,x:t.x,z:t.z,species,leaf:t.kind==='conifer'?'needleleaved':'broadleaved',dbh:Math.round(18+t.scale*16),inScene:true,source:'osm'};
    }),t=>[t.x,t.z]);
    for(const [id,list] of extra)mappedTrees.set(id,[...(mappedTrees.get(id)??[]),...list]);
    setBenchTrees(waterfront.islandTrees);
  }
  // Spec 0074 (V8): the ferry: the vessel, the terminals' auras, where the boat lies.
  const standY=(x,z)=>world.city?.waterSurfaces?.height(x,z)??groundY(x,z);
  const ferry=world.city?.waterfront?.island&&ground?.water?createFerryService({scene,city:world.city,ground,groundY,standY,waterY:ground.water.level,quality}):null;
  const gardiner=world.city?.waterfront&&ground?buildGardiner(world.city.waterfront,{ground,roads:world.city.overview?.roads??[]}):null;
  // Spec 0072: cars on Queens Quay West, moved and drawn only while she is at the waterfront.
  const quayPlan=waterfront&&world.city.waterfront.drives?.length?quayTrafficPlan(world.city.waterfront.drives):null;
  let quay=null,tramsOnQuay=null;
  const buildQuay=level=>{
    quay?.clearObstacles(physicalObstacles);quay?.dispose();quay=null;
    if(!quayPlan?.routes.length)return;
    quay=buildTraffic(world,level,{plan:quayPlan,cars:40,warm:240,prefix:'toronto-quay-car:',name:'toronto:quay-traffic'});quay.setTrams(tramsOnQuay);scene.add(quay.root);
  };
  buildQuay(quality);
  const atQuay=([x,z])=>x>5100&&x<7500&&z>1000&&z<2200;
  // Spec 0096: a few cars on Eglinton Ave (W and E), built the first time she comes within 350 m of it (the warm-up fills the
  // whole avenue, so it is not paid at start), moved and drawn only while she is near.
  // Spec 0099: the same on St Clair Ave, whose cars run beside the streetcar.
  let clearLane=null; // spec 0129
  const coveredLines=[]; // Spec 0185: where the cars of the named streets drive, so the ambient cars leave those streets to them
  const avenueOf=(plan,{cars,prefix,name})=>{
    if(!plan?.routes.length)return null;
    for(const r of plan.routes)coveredLines.push(r.points);
    // Spec 0109: Yonge and Sheppard are two streets: near either of them counts.
    const probe=(plan.signals?[0,1].map(k=>plan.routes.find(r=>r.phase===k)):[plan.routes[0]]).flatMap(r=>r?.points.filter((_,i)=>i%40===0)??[]);let built=null,level=quality,near=false,check=0;
    const drop=()=>{built?.clearObstacles(physicalObstacles);built?.dispose();built=null;};
    const build=()=>{drop();built=buildTraffic(world,level,{plan,cars,warm:2,scatter:true,drawRadius:420,prefix,name});built.setClear(clearLane);scene.add(built.root);};
    return {
      get stats(){return built?.stats??null;},
      get cars(){return near&&built?built.traffic.cars:[];}, // spec 0197: what the street sounds listen to
      update(dt,position,now){
        if(position&&now-check>500){check=now;near=probe.some(p=>Math.abs(p[0]-position[0])<350&&Math.abs(p[1]-position[1])<350&&Math.hypot(p[0]-position[0],p[1]-position[1])<350);if(near&&!built)build();}
        if(!built)return;built.root.visible=near;
        if(near&&position){built.update(dt,position);built.syncObstacles(physicalObstacles,position);}else built.clearObstacles(physicalObstacles);
      },
      setClear(fn){built?.setClear(fn);},
      setQuality(next){level=next;if(built)build();},
      dispose:drop,
    };
  };
  const line=world.city?.streetcar??null;
  const avenue=avenueOf(world.city?.overview?.drives?.length?avenueTrafficPlan(world.city.overview.drives):null,{cars:96,prefix:'toronto-avenue-car:',name:'toronto:avenue-traffic'});
  const stClair=avenueOf(line?splitAvenuePlan(line.data.carriageways):null,{cars:48,prefix:'toronto-stclair-car:',name:'toronto:stclair-traffic'});
  const sheppard=avenueOf(world.city?.overview?.crossDrives?.length?crossingTrafficPlan(world.city.overview.crossDrives):null,{cars:112,prefix:'toronto-sheppard-car:',name:'toronto:sheppard-traffic'}); // spec 0109
  const yonge=avenueOf(world.city?.overview?.yongeDrives?.length?yongeTrafficPlan(world.city.overview.yongeDrives):null,{cars:84,prefix:'toronto-yonge-car:',name:'toronto:yonge-traffic'}); // spec 0127
  const front=avenueOf(world.city?.corridor?frontStreetPlan():null,{cars:28,prefix:'toronto-front-car:',name:'toronto:front-traffic'}); // spec 0113
  // Spec 0099: the 512 St Clair streetcar. She steps off only where she can stand.
  const streetcar=line?createStreetcarService({scene,line,quality,obstacles:physicalObstacles,canStand:([x,z])=>!physicalObstacles.query(x,z,.38)}):null;
  // Spec 0138: Spadina Ave: cars on its two carriageways and the 510 between them. On Queens Quay the 510 crosses the street's cars on its way to the
  // loop and back: they wait for it, and it waits for one still on the track.
  const spadinaLine=world.city?.spadina??null,QUAY_CROSSING=[5855,1585,5985,1645];
  const spadina=avenueOf(spadinaLine?spadinaTrafficPlan(spadinaLine.data):null,{cars:88,prefix:'toronto-spadina-car:',name:'toronto:spadina-traffic'});
  // Spec 0185: the quiet flow on every other street. Its network is a window of the map around her; it drives only where a street surface is built.
  coveredLines.push(...streetTraffic.routes.map(r=>r.points),...(quayPlan?.routes??[]).map(r=>r.points));
  const ambient=buildAmbientTraffic(world,{quality,obstacles:physicalObstacles,
    streets:{covered:coveredLines,tracks:(world.city?.streetcarLines??[]).flatMap(l=>[l.data.route,l.data.axis].filter(Boolean))},
    drivable:(x,z)=>Boolean(streaming.handleAt?.(x,z)?.corridor)&&!world.city?.waterSurfaces?.blocked(x,z)});
  if(ambient)scene.add(ambient.root);
  if(ambient&&import.meta.env?.DEV)globalThis.torontoAmbient=ambient; // dev only: the review scripts read the cars (spec 0196)
  const onTrack=(x,z)=>x>QUAY_CROSSING[0]&&x<QUAY_CROSSING[2]&&z>QUAY_CROSSING[1]&&z<QUAY_CROSSING[3]&&Boolean(quay?.root.visible)&&quay.traffic.cars.some(c=>Math.abs(c.x-x)<6&&Math.abs(c.z-z)<6&&carDistance(c,[x,z])<1.55);
  const spadinaCar=spadinaLine?createStreetcarService({scene,line:spadinaLine,quality,obstacles:physicalObstacles,canStand:([x,z])=>!physicalObstacles.query(x,z,.38),count:12,id:'spadina-streetcar',crossing:{box:QUAY_CROSSING,blocked:onTrack}}):null;
  // Spec 0204: the Union Station <-> Coca-Cola Coliseum bus: the two stops with their buses (the ride is the game's, like the farewell car).
  const bus=createBusService({scene,obstacles:physicalObstacles,quality});
  if(spadinaCar)tramsOnQuay=()=>spadinaCar.onCrossing();
  quay?.setTrams(tramsOnQuay);
  if(waterfront){scene.add(waterfront.root);obstacles.push(...waterfront.obstacles);cameraObstacles.push(...waterfront.cameraObstacles);}
  if(gardiner){scene.add(gardiner.root);obstacles.push(...gardiner.obstacles);world.city.gardinerWalker=gardiner.walker;} // spec 0072: walkable deck
  if(bridges){scene.add(bridges.root);obstacles.push(...bridges.obstacles);cameraObstacles.push(...bridges.cameraObstacles);if(bridges.walker)world.city.bridgeWalker=bridges.walker;} // Spec 0187: she walks under the Nordheimer deck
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
    packLease.ready.then(pack=>{if(disposed)return;treePack=pack;for(const context of contexts())context.attachTreePack(pack);
      for(const h of streaming.handles())if(h.corridor)h.attachTreePack(pack);})
      .catch(error=>console.warn('Toronto: tree pack unavailable.',error));
    // Street maples and oaks (spec 0017, iteration 4) use the same park models.
    // Spec 0018: sectors load later, so all four park variants are requested up front.
    const used=[...new Set([...edgeTrees.map(tree=>tree.variant),...(quality==='low'?[]:[0,1,2,3])])];
    const treeLeases=used.map(variant=>[variant,acquireEnvironmentAsset(EDGE_VARIANTS[variant]+'-balanced.glb')]);
    leases.push(stationLease,gateLease,...treeLeases.map(([,lease])=>lease));
    const [stationModel,gateModel,...treeModels]=await Promise.all([stationLease.ready,gateLease.ready,...treeLeases.map(([,lease])=>lease.ready)]);
    if(disposed)return;
    edgeModels=new Map(used.map((variant,index)=>[variant,treeModels[index]]));
    buildForest();
    for(const context of contexts())context.attachParkModels(edgeModels);
    station=placeStation(grounded,stationModel);scene.add(station.root);massing.root.visible=false;
    for(const obstacle of station.obstacles)physicalObstacles.add(obstacle);
    gate=entranceGate(grounded,gateModel);gate.name='toronto:high-park-gate';scene.add(gate);
  })();
  ready.catch(error=>console.warn('Toronto: station or gate models unavailable.',error));
  const state=()=>({station:station?'detailed':'massing',gate:gate?'detailed':'pending',streets:streets?'active':'pending',
    parkEdge:{trees:edgeTrees.length,drawn:forest?.trees??0,triangles:forest?.triangles??0,signTriangles:sign.triangles},
    plan:{kerbRuns:plan.kerbs.length,crosswalks:plan.paint.length,signals:plan.poles.length,lamps:plan.lamps.length,docks:plan.docks.length},
    surfaces:surfaces?.stats??null,traffic:traffic?.stats??null,ambientTraffic:ambient?.stats??null,quayTraffic:quay?.stats??null,avenueTraffic:avenue?.stats??null,stClairTraffic:stClair?.stats??null,sheppardTraffic:sheppard?.stats??null,yongeTraffic:yonge?.stats??null,frontTraffic:front?.stats??null,spadinaTraffic:spadina?.stats??null,streetcar:streetcar?.stats??null,spadinaStreetcar:spadinaCar?.stats??null,furniture:furniture?.stats??null,
    sectors:sectorSummary(),skyline:skyline?{...skyline.stats,placeholders:skyline.placeholders}:null,landmarks:landmarks?.stats()??null,metroPortals:portals.count,waterfront:waterfront?.stats()??null,streetTreesDropped:streetTrees.dropped.length});
  let frozen=false,away=0;
  return {
    setFrozen(value){frozen=Boolean(value);},
    // Spec 0129: `fn(x,z)` true where no moving car may be (the farewell car's lane, ahead of it); null puts the traffic back.
    setClearLane(fn){clearLane=fn;for(const t of [traffic,quay,avenue,stClair,sheppard,front,spadina,ambient])t?.setClear(fn);},
    // Spec 0129: for the farewell car: whether a square of the city exists at all, and the distance to a car on the road at a point.
    sectorExists:id=>sectors.some(s=>s.id===id),
    // Spec 0197: the moving cars within `radius` metres (a square) of a point, for the street sounds: {key, x, z, dx, dz, v}.
    carsNear(x,z,radius){
      const out=[],take=(tag,cars)=>{for(const c of cars??[])if(Math.abs(c.x-x)<radius&&Math.abs(c.z-z)<radius)out.push({key:tag+c.id,x:c.x,z:c.z,dx:c.dx,dz:c.dz,v:c.v});};
      take('t',traffic?.traffic.cars);take('q',quay?.traffic.cars);take('m',ambient?.root.visible?ambient.sim?.cars:null);
      for(const [tag,source] of [['a',avenue],['c',stClair],['s',sheppard],['y',yonge],['f',front],['p',spadina]])take(tag,source?.cars);
      return out;
    },
    carAt(x,z,radius){const hit=physicalObstacles.query(x,z,radius);return hit?.obstacle.kind==='car'?hit.distance:null;},
    update(position,velocity,_view,frame){
      // Spec 0129: while the farewell ride is paused the clocks of the scene stand still: no traffic, streetcar or water moves.
      const real=performance.now();
      if(frozen){away+=real-lastTick;lastTick=real;}
      const now=real-away,dt=frozen?0:Math.min(.1,(real-lastTick)/1000);if(!frozen)lastTick=real;
      tickSignals(dt); // spec 0196: the one clock of every traffic light, read by the cars and by the shader of the heads
      aura.update(dt,position??null);portals.update(dt,position??null);
      traffic?.update(dt,position??null);traffic?.syncObstacles(physicalObstacles,position??null);
      if(quay){
        const near=Boolean(position)&&atQuay(position);quay.root.visible=near;
        if(near){quay.update(dt,position);quay.syncObstacles(physicalObstacles,position);}else quay.clearObstacles(physicalObstacles);
      }
      avenue?.update(dt,position??null,now);stClair?.update(dt,position??null,now);sheppard?.update(dt,position??null,now);yonge?.update(dt,position??null,now);front?.update(dt,position??null,now);spadina?.update(dt,position??null,now);ambient?.update(dt,position??null,frame?.camera??null);streetcar?.update(dt,position??null);spadinaCar?.update(dt,position??null);bus.update(dt,position??null);
      if(position)streaming.update(position,velocity);
      const sunset=world.city?.sunset;sunset?.update(position,frame?.camera??null);
      // Spec 0122: the day's sky is not drawn once the sunset covers it whole.
      if(scene.userData.citySky)scene.userData.citySky.dome.visible=!(sunset?.active&&(sunset.amount??1)>=1);
      waterfront?.update(position??null,now/1000);
      ferry?.update(dt,position??null);
      landmarks?.update(position);
      if(frame?.camera)landmarks?.skyline(frame.camera.position.toArray(),scene.fog?.color??null);
      if(skyline&&now-skylineSync>250){skylineSync=now;skyline.sync(id=>streaming.handleAt?.(...id.split(':').slice(1).map(v=>Number(v)*200+100))?.corridor===true);
        syncRiverdale(position);}
    },
    ferry,streetcar,spadinaCar,bus,
    async prime(){await ready.catch(()=>{});},
    async primeSurroundings(spawn,{report}={}){
      // Spec 0018: every sector within the load radius of the spawn is built before the screen opens.
      const wanted=sectors.filter(s=>sectorDistance(spawn,s.bounds)<=260),total=wanted.length+1;
      let done=0;report?.({done,total});syncRiverdale(spawn);
      await Promise.all([ready.catch(()=>{}),...wanted.map(s=>streaming.load(s,'prime').then(()=>report?.({done:++done,total,sector:s.id})))]);
      waterfront?.prime(spawn);
      report?.({done:total,total,sector:'toronto:station'});
    },
    async primeArrival(){await ready.catch(()=>{});return {ready:Boolean(station&&gate&&forest),...state()};},
    landmarkState:()=>null,
    // Spec 0019: where she may stand: the 0018 box, or a playable sector that is built.
    walkable(x,z){const h=streaming.handleAt?.(x,z);return Boolean(h&&h.corridor)&&!world.city?.waterSurfaces?.blocked(x,z);},
    sectorReady:id=>streaming.isActive?.(id)??false,
    // Spec 0101: a playable square of the city that is still on its way (she waits at its edge).
    sectorLoading:(x,z)=>{const id=sectorId(x,z);return Boolean(streaming.isLoading(id)&&sectorById.get(id)?.corridor);},
    // Spec 0208: the share of her pace to keep while she walks `heading` ([dx, dz]): the nearer a street block that is still being built lies ahead
    // (within PACE_REACH metres), the slower, down to PACE_MIN. A fast test speed (up to 15x) outran the builds and she hit the cut edge of the street.
    pace:(position,heading)=>paceTowardsUnbuilt(position,heading,id=>Boolean(sectorById.get(id)?.corridor&&streaming.isLoading(id))),
    landmarkBounds:()=>null,
    setQuality(profile){if(profile===quality)return;quality=profile;waterfront?.setQuality(profile);riverdale?.view.setQuality(profile);buildStreetArt();buildQuay(profile);avenue?.setQuality(profile);ambient?.setQuality(profile);stClair?.setQuality(profile);sheppard?.setQuality(profile);yonge?.setQuality(profile);front?.setQuality(profile);spadina?.setQuality(profile);streetcar?.setQuality(profile);spadinaCar?.setQuality(profile);buildForest();streaming.rebuild();},
    city:state,
    stats:()=>({sectors:[
      ...streaming.stats().sectors,
      {id:'toronto:streets',state:streets?'active':'idle'},
      {id:'toronto:high-park-station',state:station?'active':'loading'},
      {id:'toronto:high-park-gate',state:gate?'active':'loading'},
      {id:'toronto:high-park-edge',state:forest?'active':'loading'},
    ],streaming:(({sectors,...rest})=>rest)(streaming.stats()),visiblePopInCount:0,lateActivationCount:0,city:state()}),
    dispose(){
      disposed=true;if(activeGround()===ground)setActiveGround(null);
      for(const obstacle of obstacles)physicalObstacles.remove(obstacle.id);
      if(station){for(const obstacle of station.obstacles)physicalObstacles.remove(obstacle.id);station.dispose();}
      gate?.removeFromParent();ferry?.dispose();waterfront?.dispose();gardiner?.dispose();bridges?.dispose();ttc.dispose();skyline?.dispose();riverdale?.park.dispose();riverdale?.view.dispose();landmarks?.dispose();portals.dispose();streets?.dispose();massing.dispose();forest?.dispose();sign.dispose();aura.dispose();
      surfaces?.dispose();traffic?.clearObstacles(physicalObstacles);traffic?.dispose();quay?.clearObstacles(physicalObstacles);quay?.dispose();ambient?.dispose();avenue?.dispose();stClair?.dispose();sheppard?.dispose();yonge?.dispose();front?.dispose();spadina?.dispose();streetcar?.dispose();spadinaCar?.dispose();bus.dispose();streaming.dispose();furniture?.dispose();
      for(const lease of leases)lease.release();
    },
  };
}

