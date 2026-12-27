import {sinkUnderRamps} from './streetcar-tunnel.js';
import {createCharacterShadow} from './world-shadows.js';
import {createSunset} from './sunset.js';
import {createCitySky,CITY_SKY} from './city-sky.js'; // Spec 0122
import {createDayNight} from './day-night.js'; // Spec 0153
import {gameClock} from './game-clock.js';
import {corridorTreeObstacles} from './park-corridor-trees.js';
import {cherryPlacements} from './cherry-hill-art.js';
import {createObstacleGrid} from './world-obstacles.js';
import {southernBlocks} from './high-park-south.js';
import {zooFenceObstacles} from './high-park-zoo.js';
import {barrierObstacles} from './park-barriers.js';
import {buildingPlacement,addBuildingFoundation} from './building-grounding.js';
import {mapleWay,mapleGardenBase} from './maple-garden.js';
import {cafeWay,trainFootprints} from './grenadier-stop.js';
import {tennisBlocks} from './park-sports.js';
import {buildPortal} from './portal-arch.js';
import {volleyballNets,buildVolleyballNets} from './beach-volleyball.js'; // Spec 0131
import {woodbineArt,sandTexture,foamTexture} from './woodbine-art.js';
import {pondWater} from './grenadier-pond.js';
import {buildWaterEdge,smoothOutline} from './water-edge.js';
import {hillSurface,cherrySky} from './cherry-hill-surfaces.js';
import {cherryHill} from './cherry-hill-manifest.js';
import {resolveMemoryPoints} from './memories.js';
import {addMemoryMarkers} from './memory-markers.js';
import * as THREE from 'three';
import {createWalkTest, buildingHeight} from './movement.js';
import {nearSegment,seeded,pointInPolygon} from './geo.js';
import {createGridIndex,pointsBounds} from './spatial-index.js';
import {findLandmark} from './landmarks.js';
import {buildDemoCafe} from './demo-cafe.js';
import {plantPark} from './park-vegetation.js';
import {addPathBatches,terrainTexture,worldUVs,addGrassDetail} from './park-surfaces.js';
import {pathWidth,realPathAppearance} from './visual-settings.js';
import {STANDS} from './hot-dog-stand.js'; // Spec 0211
import {entranceDressingObstacles,entranceGateBlocks,entranceTreeObstacles} from './north-entrance-art.js';
import {highParkStreaming} from './high-park-streaming.js';
import {torontoCityArt} from './toronto-scene.js';
import {planBuilding} from './toronto-buildings.js';
import {torontoDrawsPath,isCarRoad,roadHalf,walkHalf} from './toronto-street-art.js';
import {facingEdges,setbackObstacles,insetFacades} from './facade-setback.js';
import {metroRegistry} from './metro.js';
import {stationBase,ttcStationPlans} from './toronto-stations.js';
import {terrainBuildingBatches} from './terrain-buildings.js';
import {makeFacadeBuilding} from './building-facade.js';
import {setFacadeDetail} from './facade-shader.js';
import {addTerrainChunks,densify} from './high-park-terrain.js';
import {coarseGroundGeometry,borderLevel,drapeMesh,patchApron} from './toronto-ground.js';
import {standingSurface} from './landmark-crossings.js';
import {parkEnvironment} from './park-environment.js';
import {createForestPlacements} from './park-forest.js';
const material=c=>new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide});
function flat(points,height,color){
  const s=new THREE.Shape(); points.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();
  const m=new THREE.Mesh(new THREE.ShapeGeometry(s),material(color)); m.rotation.x=-Math.PI/2; m.position.y=height; m.receiveShadow=true; return m;
}
// Low hipped roof with a wide eave over a footprint: the Zoo shelters read as
// timber buildings instead of flat boxes. The pitch and overhang are illustrative.
function hipRoof(points,height,color){
  const ring=points.length>1&&points[0][0]===points.at(-1)[0]&&points[0][1]===points.at(-1)[1]?points.slice(0,-1):points;
  const cx=ring.reduce((sum,p)=>sum+p[0],0)/ring.length,cz=ring.reduce((sum,p)=>sum+p[1],0)/ring.length;
  const eave=ring.map(([x,z])=>{const dx=x-cx,dz=z-cz,l=Math.hypot(dx,dz)||1;return [x+dx/l*.55,z+dz/l*.55];});
  const rise=Math.min(1.5,Math.max(.6,Math.min(...ring.map(([x,z])=>Math.hypot(x-cx,z-cz)))*.42));
  const positions=[];
  eave.forEach((a,i)=>{const b=eave[(i+1)%eave.length];positions.push(a[0],height-.08,a[1],b[0],height-.08,b[1],cx,height+rise,cz);});
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  const roof=new THREE.Mesh(geometry,material(color));roof.castShadow=true;roof.receiveShadow=true;return roof;
}
// The six OSM footprints inside the Zoo are single-storey animal barns and
// shelters (the 2016 master plan shows low timber shelters; the rebuilt llama
// building is a log cabin). Their identities per footprint stay unverified.
const zooShelters=new Set([225522402,225522403,225522404,225522405,225522406,225522407]);
const contextHeight=f=>zooShelters.has(f.osmId)?3.3:buildingHeight(f.tags);
function makeBuilding(f,index){
  const rand=seeded(91+index*23);
  const points=f.points;
  if(points.length<3)return null;
  const s=new THREE.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();
  const h=contextHeight(f);
  const zooContext=zooShelters.has(f.osmId);
  // Only Zoo shelters and the café keep their bespoke treatment (docs/specs/0004).
  const priority=zooContext||[43806358,174188410,125699285,225522407,287897795,318032889,808436226,225522399].includes(f.osmId);
  // Everything else gets inferred roofs and a procedural facade (docs/specs/0004).
  if(!zooContext&&f.osmId!==cafeWay){const generic=makeFacadeBuilding(f,h,index);if(generic)return generic;}
  const color=zooContext?new THREE.Color(0x704f3c):f.osmId===cafeWay?new THREE.Color(0x90634f):new THREE.Color().setHSL(.065+rand()*.045,.18+rand()*.13,.30+rand()*.14);
  const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:1,steps:1}),new THREE.MeshLambertMaterial({color}));
  mesh.rotation.x=-Math.PI/2;mesh.receiveShadow=true;mesh.castShadow=false;
  mesh.userData={osmId:f.osmId,system:'osm-context-building',representation:'generic footprint extrusion; facade colors are approximate'};
  const roof=zooContext?hipRoof(points,h,0x586650):flat(points,h+.04,0x62635c); const group=new THREE.Group();group.userData={...mesh.userData};group.add(mesh,roof);
  // Only conspicuous context buildings on the principal walks. Openings are
  // an illustrative facade treatment, not a measured architectural survey.
  if(priority){
    group.userData.representation=zooContext
      ?'Mapped Zoo context building; timber finish is illustrative; individual structure identity unverified'
      :'OSM footprint and tagged height; approximate facade rhythm, roof coping and muted masonry';
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
      if(length<1)continue;
      if(zooContext){
        // Log courses under the hipped roof instead of storey windows.
        for(let course=.45;course<h-.2;course+=.45){
          const log=new THREE.Mesh(new THREE.BoxGeometry(length,.07,.06),material(0x5a3e2b));
          log.position.set((ax+bx)/2,course,(az+bz)/2);log.rotation.y=-Math.atan2(dz,dx);group.add(log);
        }
        continue;
      }
      const coping=new THREE.Mesh(new THREE.BoxGeometry(length,.18,.14),material(0x55594e));
      coping.position.set((ax+bx)/2,h-.12,(az+bz)/2);coping.rotation.y=-Math.atan2(dz,dx);group.add(coping);
      const count=Math.floor(length/3.5),levels=Math.max(1,Math.floor(h/3.2));
      for(let level=0;level<levels;level++)for(let window=0;window<count;window++){
        const t=(window+1)/(count+1),panel=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.1,.07),material(0x5d716e));
        panel.position.set(ax+dx*t,1.85+level*3.2,az+dz*t);panel.rotation.y=-Math.atan2(dz,dx);group.add(panel);
      }
    }
  }
  return group;
}
// Spec 0131: the beach's trails are wider than the park's default presentation (the Waterfront Trail is a shared 3.5 m path; footpaths are ~2.6 m).
function widenBeachPath(feature){
  const t=feature.tags??{};if(t.width||t.footway==='crossing'||t.footway==='sidewalk')return feature;
  const width=t.highway==='cycleway'?'3.6':t.highway==='path'&&/Trail/.test(t.name??'')?'3.6':t.highway==='footway'||t.highway==='path'?'2.6':null;
  return width?{...feature,tags:{...t,width}}:feature;
}
export function buildWorld(scene,world,portals=[],evidence){
  const real=world.mode==='osm',environment=parkEnvironment(world),{style}=environment;
  // Spec 0083 (revisão 4): the facade setback of the corridor also on the Bloor St W blocks of the first area (spec 0018):
  // a street-facing wall stands FACADE_GAP behind its sidewalk (the ground there is lawn already); station doors keep theirs.
  if(world.dataset==='toronto-city'&&!world.facadesSetBack){
    world.facadesSetBack=true;
    const streets=world.features.filter(f=>isCarRoad(f)&&f.tags?.highway!=='service').map(r=>({points:r.points,half:roadHalf(r)}));
    const alleys=world.features.filter(f=>isCarRoad(f)&&f.tags?.highway==='service').map(r=>({points:r.points,half:roadHalf(r)}));
    const sidewalks=world.features.filter(f=>f.kind==='path'&&f.tags?.footway==='sidewalk');
    const movable=world.features.filter(f=>f.kind==='building'&&!['train_station','roof'].includes(f.tags?.building));
    insetFacades(movable,sidewalks,streets,walkHalf,{exempt:metroRegistry(world.city).map(s=>s.entrance).filter(Boolean),alleys});
  }
  scene.background=new THREE.Color(style.sky);scene.fog=new THREE.Fog(style.sky,...style.fog);
  // Spec 0019: the corridor's towers read kilometres away; the fog thins accordingly.
  if(world.dataset==='toronto-city'&&world.city?.corridor)scene.fog=new THREE.Fog(style.sky,style.fog[0]*2.4,3600);
  if(world.dataset==='toronto-city'||world.dataset==='woodbine-beach')scene.fog.color.setHex(CITY_SKY.horizon); // Spec 0122: far streets fade into the horizon of the sky
  const hemi=new THREE.HemisphereLight(style.hemisphere.sky,style.hemisphere.ground,style.hemisphere.strength);scene.add(hemi);
  const sun=new THREE.DirectionalLight(style.sun.color,style.sun.strength);sun.position.set(...style.sun.position);scene.add(sun);
  if(world.dataset==='toronto-city'||world.dataset==='woodbine-beach')scene.userData.citySky=createCitySky(scene,sun.position); // its sun stands where the light comes from
  const characterShadow=createCharacterShadow(scene,sun,world.terrain?new THREE.Vector3(-44,63,-32):null);
  const timed=world.dataset==='toronto-city'||world.dataset==='woodbine-beach'; // Spec 0153: the clock's light, over the city's sky
  if(world.city?.riverdale)world.city.sunset=createSunset(scene,{hemi,sun,shadow:characterShadow},timed?{base:()=>scene.userData.dayNight?.state??null,weight:()=>scene.userData.dayNight?.sunsetWeight??1}:{}); // spec 0116
  if(timed)scene.userData.dayNight=createDayNight({scene,hemi,sun,shadow:characterShadow,sky:scene.userData.citySky,clock:gameClock,sunset:world.city?.sunset??null});
  const {terrain}=world;
  // Spec 0018: the Toronto scene's HRDEM ground (not world.terrain, which drives the park's own art).
  const ground=world.dataset==='toronto-city'?world.city?.ground??null:null;
  const texture=terrainTexture(real);
  const hill=terrain&&world.cherryEnabled!==false;
  if(terrain){
    scene.background=cherrySky();
    // Keep distant woodland legible on the long north–south sightlines.
    scene.fog=new THREE.Fog(0xd6ddd2,190,980);
  }
  if(!terrain){
    // Spec 0019: the Toronto corridor runs 7 km east of the origin; the far plane covers it all.
    const groundGeometry=new THREE.PlaneGeometry(ground?24000:8000,ground?24000:8000);
    worldUVs(groundGeometry,true,real);
    const plane=new THREE.Mesh(groundGeometry,new THREE.MeshLambertMaterial({color:style.ground,map:texture}));
    plane.rotation.x=-Math.PI/2;plane.position.y=ground?borderLevel(ground)-.6:-.1;plane.receiveShadow=true;scene.add(plane);
    // Spec 0131: a lake to the horizon lies within centimetres of the plane; depth units (not metres) keep them apart at any distance.
    if(world.dataset==='woodbine-beach')Object.assign(plane.material,{polygonOffset:true,polygonOffsetFactor:3,polygonOffsetUnits:3});
    if(ground){
      plane.position.x=3400;
      // Spec 0019: the detailed ground is one tile per streamed sector (toronto-scene.js); this
      // coarse copy (32 m, just under it) is the ground seen beyond them.
      const geometry=coarseGroundGeometry(ground,4);
      for(const line of world.city?.streetcarLines??[])sinkUnderRamps(geometry,line,32); // spec 0099
      worldUVs(geometry,false,real);
      const mesh=new THREE.Mesh(geometry,plane.material);mesh.position.y=-.1;mesh.name='toronto:ground-far';mesh.receiveShadow=false;
      mesh.userData={system:'toronto-ground',source:'HRDEM 2 m DTM averaged to 8 m (Natural Resources Canada, OGL – Canada)'};
      scene.add(mesh);
      // Spec 0109: the detached patches (Yonge & Sheppard) have their own far ground and an apron around it.
      for(const patch of ground.patches??[])for(const [kind,shape] of [['far',coarseGroundGeometry(patch,4)],['apron',patchApron(patch)]]){
        worldUVs(shape,false,real);
        const far=new THREE.Mesh(shape,plane.material);far.position.y=-.1;far.name=`toronto:ground-${kind}:${patch.name}`;far.userData=mesh.userData;scene.add(far);
      }
      addGrassDetail(plane.material,{worldMap:true}); // spec 0076: open lawns get blades and patches
      world.city.groundMaterial=plane.material;
    }
  }
  const greens=world.features.filter(f=>f.kind==='green'),paths=world.features.filter(f=>f.kind==='path'||f.kind==='rail');
  const buildings=world.features.filter(f=>f.kind==='building'),sourceWaters=world.features.filter(f=>f.kind==='water');
  // Small ponds get rounded outlines; the mapped polygons still drive collision.
  const waters=terrain?sourceWaters.map(water=>({...water,points:smoothOutline(water.points)})):sourceWaters;
  if(terrain)addTerrainChunks(scene,terrain,[...world.features.filter(f=>f.kind==='sport'),...greens],style,texture,waters);
  if(terrain){
    const garden=greens.find(feature=>feature.osmId===mapleWay);
    if(garden)scene.add(mapleGardenBase(world,garden));
  }else for(const feature of greens){
    const wooded=feature.tags?.landuse==='forest'||(real&&feature.tags?.natural==='wood');
    const height=real&&feature.tags?.landuse==='grass'?-.021:real&&wooded?-.023:-.025;
    const mesh=flat(feature.points,height,wooded?style.woodland:style.meadow);
    worldUVs(mesh.geometry,true,real);mesh.material.map=texture;
    if(ground)drapeMesh(mesh,ground,6);
    scene.add(mesh);
    evidence?.polygon(sourceWaters.find(item=>item.osmId===feature.osmId)??feature,mesh);
  }
  // Spec 0131: sand (beach polygons, the wet band, the foam and the clear shallows along the waterline), just over the lawn and the lake.
  if(!terrain){
    // Woodbine's sand is grey-beige and the lake blue-grey (colours taken from photos of the beach); the park's sand is warmer.
    const beachLook=world.dataset==='woodbine-beach',sandColor=beachLook?0xd3c8b4:style.sand,wetColor=beachLook?0xa89c88:style.wetSand;
    const looks={wet_sand:{y:-.008,color:wetColor},foam:{y:.026,color:0xffffff,opacity:.9,foam:true},swell:{y:.025,color:0xffffff,opacity:.7,foam:true},shallows:{y:.024,color:beachLook?0x86b2c6:0x6fcfd0,opacity:.11}};
    const sandMap=world.dataset==='woodbine-beach'?sandTexture():null,foamMap=sandMap?foamTexture():null;
    for(const feature of world.features.filter(f=>f.kind==='sand')){
      const surface=feature.tags?.surface,look=looks[surface]??{y:-.014,color:sandColor},mesh=flat(feature.points,look.y,look.color);
      worldUVs(mesh.geometry,true,real);mesh.material.map=look.foam?foamMap:look.opacity?null:(sandMap??texture);
      if(mesh.material.map&&sandMap)mesh.material.map.repeat.set(5.2,5.2);
      if(look.opacity){mesh.material.transparent=true;mesh.material.opacity=look.opacity;mesh.material.depthWrite=false;}
      const level=look.opacity?-4:look.y<-.01?-2:-3;
      Object.assign(mesh.material,{polygonOffset:true,polygonOffsetFactor:level,polygonOffsetUnits:level});
      mesh.name='osm-sand:'+feature.osmId+(surface?':'+surface:'');scene.add(mesh);
    }
  }
  if(world.dataset==='woodbine-beach')scene.add(buildVolleyballNets(volleyballNets(world.features)).root);
  let entrance=null,quality='high',detailFocus=[];
  const forestTrees=terrain&&world.dataset==='high-park-expanded'?createForestPlacements(world):[];
  if(hill){
    let grass;
    for(const mesh of scene.children.filter(object=>object.name==='terrain-chunk')){
      mesh.geometry.computeBoundingBox();
      const {min,max}=mesh.geometry.boundingBox;
      if(min.x>=-142||max.x<=-273||min.z>=890||max.z<=700)continue;
      grass??=hillSurface(mesh.material,'ground');
      mesh.material=grass;
    }
  }
  const pathLayers=[];
  const ponds=[];
  waters.forEach(feature=>{
    const mesh=flat(feature.points,terrain?.waterLevel(feature.points)??.02,style.water);
    if(terrain){
      const base=mesh.material,pond=pondWater(base);ponds.push(pond);mesh.material=pond.material;base.dispose();
    }
    if(terrain)scene.add(buildWaterEdge({points:feature.points,level:terrain.waterLevel(feature.points),terrain,osmId:feature.osmId}));
    if(world.dataset==='woodbine-beach')Object.assign(mesh.material,{polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    mesh.name='osm-water:'+feature.osmId;mesh.userData={osmId:feature.osmId,system:'osm-water-surface'};
    scene.add(mesh);
    evidence?.polygon(sourceWaters.find(item=>item.osmId===feature.osmId)??feature,mesh);
  });
  // Toronto scene: asphalt, sidewalks and paint are drawn by toronto-street-art.js (spec 0017).
  const drawnPaths=world.dataset==='toronto-city'?paths.filter(feature=>!torontoDrawsPath(feature)):world.dataset==='woodbine-beach'?paths.filter(feature=>feature.tags?.boardwalk!=='yes').map(widenBeachPath):paths; // Woodbine's planks are drawn by woodbine-art.js
  const routeMeshes=terrain||ground?drawnPaths.map(feature=>({...feature,points:densify(feature.points)})):drawnPaths;
  // Spec 0187: a trail under a bridge deck lies on the land beneath it; only the deck's own paths (`bridge`) lie on the deck.
  const standGround=ground?.standOn?{...ground,at:ground.standOn}:null,onDeckPath=f=>f.tags?.bridge&&f.tags.bridge!=='no';
  const drawPaths=(list,under)=>addPathBatches(scene,list,style,pathWidth,texture,evidence?.strip,real,under??terrain??ground??undefined,world.entranceEnabled?((geometry,color)=>pathLayers.push([geometry,color])):null,
    hill?((feature,base)=>feature.osmId===cherryHill.trailId&&(base?hillSurface(base,'path'):true)):null);
  if(standGround){drawPaths(routeMeshes.filter(f=>!onDeckPath(f)),standGround);drawPaths(routeMeshes.filter(onDeckPath));}
  else drawPaths(routeMeshes);
  let vegetation,cameraOccluders=new Set();
  const activeSakuraArts=new Set();
  const furniture=[],cameraObstacles=[],clearings=[];
  const buildingPlacements=[];
  function captureBuildingBounds(model,record){
    record.roofRise=model.userData?.roofRise??0;record.roofExtent=model.userData?.roofExtent;
    if(!world.captureBuildingBounds)return;
    const bounds=new THREE.Box3().setFromObject(model,true);
    if(!bounds.isEmpty())record.renderedWorldBounds={min:bounds.min.toArray(),max:bounds.max.toArray()};
  }
  const landmarks=[],buildingBatches=terrain?terrainBuildingBatches(scene):null;
  let streaming=terrain?highParkStreaming(scene,world,sun,style,pathLayers,art=>{
    if(entrance)cameraVolumes.splice(cameraVolumes.length-entrance.cameraVolumes.length);
    entrance=art;
    if(art){
      cameraVolumes.push(...art.cameraVolumes);
      art.setQuality(quality);
      art.setDetailFocus(...detailFocus);
    }
  },(feature,index,placement)=>{
    const model=makeBuilding(feature,index);
    model.position.y=placement.floor;
    addBuildingFoundation(model,feature.points,placement,world.steppedGrounding===false?null:terrain);
    captureBuildingBounds(model,buildingPlacements[index]);
    return model;
  },{
    getSeasonalTreePlacements:()=>vegetation?.seasonalTreePlacements??[],
    setSeasonalFallbackVisible:visible=>vegetation?.setSeasonalFallbackVisible?.(visible),
    forestTrees,
    getPhysicalObstacles:()=>physicalObstacles,
    setForestFallbackVisible:(ids,visible)=>vegetation?.setForestFallbackVisible?.(ids,visible),
    onSakuraArt:(art,active)=>{
      if(active){activeSakuraArts.add(art);art.setOccluders(cameraOccluders);}
      else activeSakuraArts.delete(art);
    },
  }):null;
  buildings.forEach((feature,index)=>{
    const definition=findLandmark(world,feature);
    const placement=buildingPlacement(ground?{...world,terrain:ground}:world,feature),{floor}=placement;
    const record={feature,placement,height:contextHeight(feature)};
    buildingPlacements.push(record);
    const blocker={kind:'building',id:feature.osmId??null,points:feature.points,minHeight:terrain||ground?placement.bottom:floor};
    // Spec 0131: Woodbine's buildings are batched by woodbine-art.js (the Toronto generator); only their blocker stays here.
    if(world.dataset==='woodbine-beach'){cameraObstacles.push({...blocker,height:contextHeight(feature)+floor});return;}
    // The station's exterior is its own model (src/high-park-station.js, Toronto scene).
    if(feature.visual==='station'){cameraObstacles.push({...blocker,height:floor+(feature.stationPart==='head-house'?5.6:4.6)});return;}
    // Toronto scene (spec 0017): buildings are merged by toronto-buildings.js; houses keep the shared generator.
    const toronto=world.dataset==='toronto-city'?planBuilding(feature,world):null;
    if(toronto&&toronto.type!=='house'){
      record.height=toronto.totalHeight;record.torontoType=toronto.type;
      cameraObstacles.push({...blocker,height:toronto.totalHeight+floor});
      return;
    }
    // Spec 0018: Toronto houses are batched by sector (toronto-scene.js); only their blocker stays here.
    if(toronto){record.torontoType='house';cameraObstacles.push({...blocker,height:contextHeight(feature)+floor});return;}
    if(world.mode==='demo'&&feature.visual==='park-cafe'){
      const cafe=buildDemoCafe(feature);
      scene.add(cafe.group);furniture.push(...cafe.obstacles);
      cameraObstacles.push({...blocker,height:cafe.ridge});
    }else if(definition){
      const model=definition.build(feature);
      model.group.position.y+=floor;
      addBuildingFoundation(model.group,feature.points,placement,world.steppedGrounding===false?null:terrain);scene.add(model.group);
      record.height=model.height;
      record.entrances=model.entrances;
      captureBuildingBounds(model.group,record);
      landmarks.push({definition,model});
      evidence?.polygon(feature,model.roof);
      cameraObstacles.push({...blocker,height:model.height+floor});
      if(model.forecourt)clearings.push(model.forecourt);
    }else{
      const mesh=streaming?.add(feature,index,placement)?null:makeBuilding(feature,index);
      if(mesh){
        mesh.position.y=floor;
        addBuildingFoundation(mesh,feature.points,placement,world.steppedGrounding===false?null:terrain);
        captureBuildingBounds(mesh,record);
        if(buildingBatches)buildingBatches.add(mesh,feature.points[0]);
        else {
          scene.add(mesh);
          if(evidence){
            // Inferred roofs overhang the footprint, so review evidence for them
            // uses the OSM outline itself; bespoke buildings still report their roof.
            const generic=Boolean(mesh.userData.roofShape);
            const outline=generic?flat(feature.points,0,0x000000):mesh.children[1];
            evidence.polygon(feature,outline);
            if(generic){outline.geometry.dispose();outline.material.dispose();}
          }
        }
      }
      cameraObstacles.push({...blocker,height:contextHeight(feature)+floor});
    }
  });
  buildingBatches?.attach();
  const ttcPlans=ground?ttcStationPlans(world):null;
  for(const canopy of world.features.filter(f=>f.kind==='canopy'))
    {const ttc=canopy.stationId&&ttcPlans?.find(p=>p.id===canopy.stationId);const base=ttc?stationBase(ttc,ground):ground?ground.grade(canopy.points).high:0;cameraObstacles.push({kind:'canopy',id:canopy.osmId,points:canopy.points,minHeight:base+(canopy.minHeight??3.45),height:base+(canopy.height??4.1)});}
  if(world.entranceEnabled)furniture.push(...entranceGateBlocks(world));
  // Toronto scene: the same masonry piers of the park's main gate, on flat ground.
  if(world.dataset==='toronto-city')furniture.push(...entranceGateBlocks({...world,terrain:ground??{at:()=>0}}));
  if(terrain)furniture.push(...tennisBlocks(world),...trainFootprints(world),...southernBlocks(world));
  cameraObstacles.push(...furniture);
  const collisionFeatures=furniture.length?[...world.features,...furniture]:world.features;
  const collisionTrace=[];
  const debugCollisions=import.meta.env?.DEV&&new URLSearchParams(globalThis.location?.search).has('collision-debug');
  const physicalObstacles=createObstacleGrid();
  if(world.dataset==='toronto-city')streaming=torontoCityArt(scene,world,physicalObstacles,cameraObstacles);
  const beachArt=world.dataset==='woodbine-beach'?woodbineArt(scene,world,{physicalObstacles,quality:'balanced'}):null;
  if(beachArt)scene.userData.disposeRegionArt=beachArt.dispose;
  // Spec 0019: with the corridor the walk spans every sector; outside the 0018 box she may stand
  // only on a playable corridor sector that is built (an unbuilt one blocks, never an empty void).
  const corridor=world.dataset==='toronto-city'&&world.city?.corridor&&world.city?.sectors?.length;
  const box=world.bbox||[-1000,-1000,1000,1000];
  const extent=corridor?world.city.sectors.reduce((b,s)=>[Math.min(b[0],s.bounds[0]),Math.min(b[1],s.bounds[1]),Math.max(b[2],s.bounds[2]),Math.max(b[3],s.bounds[3])],[...box]):box;
  const inBox=(x,z,r)=>x>box[0]+r&&x<box[2]-r&&z>box[1]+r&&z<box[3]-r;
  const area=corridor?(x,z,r)=>inBox(x,z,r)||[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dz])=>inBox(x+dx,z+dz,0)||streaming.walkable(x+dx,z+dz)):undefined;
  const canWalk=createWalkTest(collisionFeatures,extent,{area,environment:physicalObstacles,onReject:debugCollisions?event=>{if(event.current)collisionTrace.push(event);if(collisionTrace.length>500)collisionTrace.shift();}:undefined});
  for(const {model} of landmarks)model.decorate?.({canWalk,paths});
  if(furniture.length&&!real)clearings.push([60,114.5,10]);
  // The Maple Leaf Garden middle is open lawn and flower beds: no planted trees inside its walls.
  if(world.dataset==='high-park-expanded')for(const stand of STANDS)clearings.push([stand.x,stand.z,4.5]); // Spec 0211: no tree grows at a cart
  if(world.dataset==='high-park-expanded')for(const [x,z] of [[-139,1022],[-150,1010],[-128,1010],[-150,1036],[-128,1036]])clearings.push([x,z,14]);
  // Spec 0131: no tree grows on the beach itself (the park polygon that holds it is wider than the sand).
  const sands=world.features.filter(f=>f.kind==='sand'&&f.tags?.surface!=='wet_sand'),onSand=point=>sands.some(f=>pointInPolygon(point,f.points));
  vegetation=world.vegetation===false?{trees:0,cameraVolumes:[],setQuality(){}}:
    plantPark(scene,world,portals,(point,radius)=>!canWalk(point[0],point[1],radius)||onSand(point),clearings,environment,forestTrees);
  for(const obstacle of vegetation.physicalObstacles??[])physicalObstacles.add(obstacle);
  if(world.entranceEnabled)for(const obstacle of [...entranceTreeObstacles,...entranceDressingObstacles(world)])physicalObstacles.add(obstacle);
  if(world.dataset==='high-park-expanded')for(const obstacle of corridorTreeObstacles(world))physicalObstacles.add(obstacle);
  if(world.dataset==='high-park-expanded'&&terrain)for(const obstacle of zooFenceObstacles())physicalObstacles.add(obstacle);
  if(world.dataset==='high-park-expanded'&&terrain)for(const obstacle of barrierObstacles(world))physicalObstacles.add(obstacle);
  // Spec 0083 (revisão 3): the facade setback of the corridor sectors also along the Bloor St W blocks of the Toronto
  // scene's first area (spec 0018): street-facing walls keep her FACADE_CLEARANCE away; station doors stay free.
  if(world.dataset==='toronto-city'){
    const roads=world.features.filter(f=>isCarRoad(f)&&f.tags?.highway!=='service').map(r=>({points:r.points,half:roadHalf(r)}));
    const entrances=metroRegistry(world.city).map(s=>s.entrance).filter(Boolean);
    for(const obstacle of setbackObstacles('toronto-0018',facingEdges(world.features.filter(f=>f.kind==='building').map(f=>f.points),roads),{entrances}))physicalObstacles.add(obstacle);
  }
  if(hill)for(const [index,tree] of cherryPlacements(world).entries())physicalObstacles.add({
    id:'cherry-hill:tree:'+index,sector:'cherry-hill',kind:'tree',x:tree.x,z:tree.z,radius:.31*tree.scale,height:5*tree.scale,
  });
  const {trees,cameraVolumes,vegetationMetrics}=vegetation;
  const setCameraOccluders=ids=>{
    cameraOccluders=new Set(ids);
    vegetation.setCameraOccluders?.(cameraOccluders);entrance?.setOccluders(cameraOccluders);
    for(const art of activeSakuraArts)art.setOccluders(cameraOccluders);
  };
  const setDetailFocus=real?(x,z)=>{
    detailFocus=[x,z];
    vegetation.setDetailFocus?.(x,z);
    entrance?.setDetailFocus(x,z);
    for(const {model} of landmarks)model.setFocus?.(x,z);
  }:undefined;
  function setQuality(profile){
    quality=profile;
    setFacadeDetail(profile);
    for(const pond of ponds)pond.setQuality(profile);
    streaming?.setQuality(profile);
    vegetation.setQuality(profile);
    entrance?.setQuality(profile);
    for(const {definition,model} of landmarks)
      model.setDetail(definition.detail[profile]??definition.detail.balanced);
  }
  const regionId=scene.name.startsWith('region:')?scene.name.slice('region:'.length):null;
  const memoryPoints=resolveMemoryPoints(regionId,world,canWalk);
  const animateMarkers=addMemoryMarkers(scene,memoryPoints,terrain,(x,z)=>standAt?.(x,z)??terrain?.at(x,z)); // spec 0152: `standAt` is defined further down
  const animateMemoryMarkers=(clock,...player)=>{animateMarkers(clock,...player);for(const pond of ponds)pond.update(clock);beachArt?.update(clock);};
  // Spec 0116: in the real park the way back to Toronto is a plain circle of touch; it gets a ring portal (glow, column of light and
  // the name), so the exit reads as a way out like the gate does from the city. Drawn only; the interaction circle is unchanged.
  const exitPortals=world.mode==='osm'?portals.filter(portal=>!portal.aura).map(portal=>{
    const [px,pz]=portal.position,drawn=buildPortal({box:{center:[px,pz],yaw:0,halfAlong:portal.radius,halfAcross:portal.radius,height:.1},variant:'ring',radius:portal.radius,label:portal.label,beacon:world.dataset!=='woodbine-beach'});
    drawn.root.position.y=terrain?.at(px,pz)??0;drawn.root.name='portal:'+portal.id;scene.add(drawn.root);return drawn;
  }):[];
  const updatePortals=(dt,position)=>{for(const p of exitPortals)p.update(dt,position);};
  for(const portal of world.mode==='osm'?[]:portals){
    const gate=new THREE.Group();gate.name=portal.id;gate.position.set(portal.position[0],0,portal.position[1]);
    const gateMaterial=material(0x85664c);
    for(const x of [-1.7,1.7]){
      const post=new THREE.Mesh(new THREE.BoxGeometry(.22,3.3,.22),gateMaterial);post.position.set(x,1.65,0);gate.add(post);
    }
    const lintel=new THREE.Mesh(new THREE.BoxGeometry(3.6,.35,.25),gateMaterial);lintel.position.y=3.3;gate.add(lintel);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.04,6,32),material(0xdba872));ring.rotation.x=-Math.PI/2;ring.position.y=.04;gate.add(ring);
    scene.add(gate);
    const [px,pz]=portal.position;
    for(const x of [px-1.7,px+1.7])cameraObstacles.push({height:3.3,points:[
      [x-.11,pz-.11],[x+.11,pz-.11],[x+.11,pz+.11],[x-.11,pz+.11],
    ]});
    cameraObstacles.push({kind:'portal',id:portal.id,minHeight:3.125,height:3.475,points:[
      [px-1.8,pz-.125],[px+1.8,pz-.125],[px+1.8,pz+.125],[px-1.8,pz+.125],
    ]});
  }
  // Spec 0043 (revisão 9): she walks on the Rod Robbie Bridge deck.
  const baseStand=ground?standingSurface(world.city?.landmarks,(x,z)=>(ground.standOn??ground.at)(x,z),ground.trenches??[]):null; // Spec 0187: under a bridge deck she stands on the land
  // Spec 0072: and on the WaveDecks, the public piers and HTO's knolls.
  const decks=ground?world.city?.waterSurfaces:null;
  const ground0=decks?(x,z)=>decks.height(x,z)??baseStand(x,z):baseStand;
  // Spec 0072: and on the Gardiner's decks, held between their parapets.
  const deck=world.city?.gardinerWalker;
  const ground1=deck?(x,z)=>deck.stand(x,z,ground0(x,z)):ground0;
  // Spec 0099: and on the streetcar platforms and medians of St Clair Ave.
  // Spec 0187: and on a bridge deck she has stepped onto (the Spadina Rd bridge over the Nordheimer Ravine); beneath it she walks on the land.
  const bridge=ground1?world.city?.bridgeWalker:null;
  const ground2=bridge?(x,z)=>bridge.stand(x,z,ground1(x,z)):ground1;
  const tramLine=ground2?world.city?.streetcar:null;
  const base=tramLine?(x,z)=>tramLine.stand(x,z,ground2(x,z)):ground2;
  // The ground height her own height is told apart from (what is drawn over it only lifts her where she stands on it).
  const reference=ground?(x,z)=>bridge&&!bridge.on||!bridge?(ground.standOn??ground.at)(x,z):ground.at(x,z):null;
  // Spec 0109 (revisão 3): and on what is drawn over the ground: the asphalt, the sidewalks and the kerbs. `footAt` is the same for one foot. Not on
  // a deck, a pier or a platform, which has its own height.
  const over=part=>(x,z)=>{const y=base(x,z),streets=world.city?.footing;return streets&&Math.abs(y-reference(x,z))<.02?y+streets[part](x,z):y;};
  const standAt=ground&&base?over('body'):base,footAt=ground&&base?over('foot'):null;
  const insideDeck=(px,pz,r)=>canWalk.inspect(px,pz,r).reason!=='region-boundary';
  const walkGardiner=deck?(x,z,radius=.35,current=null)=>deck.walk(x,z,radius,()=>canWalk(x,z,radius,current),insideDeck):canWalk;
  const walkOn=deck||bridge?Object.assign(bridge?(x,z,radius=.35,current=null)=>bridge.walk(x,z,radius,()=>walkGardiner(x,z,radius,current),insideDeck):walkGardiner,{inspect:canWalk.inspect}):canWalk;
  // Spec 0121: what her steps sound like: 'grass' or 'pavement'. A bridge, a deck or a platform over the ground is not a lawn.
  const parkPaths=world.city||!String(world.dataset).startsWith('high-park')?null:world.features.filter(f=>f.kind==='path'&&f.points?.length>1).map(f=>({points:f.points,...realPathAppearance(f)}));
  const parkIndex=parkPaths&&createGridIndex(parkPaths,p=>pointsBounds(p.points,p.width/2));
  const surfaceAt=(x,z)=>{
    if(parkPaths)return parkIndex.near([x,z]).some(i=>{const p=parkPaths[i];return p.surface!=='trail'&&p.points.some((b,k)=>k&&nearSegment([x,z],p.points[k-1],b)<=p.width/2);})?'pavement':'grass';
    const streets=world.city?.footing;
    return streets&&Math.abs(base(x,z)-reference(x,z))<.02&&streets.grass(x,z)?'grass':'pavement';
  };
  // Spec 0187: the camera's floor: the land beneath a deck while she is not on it (the boom must not be pushed up onto the deck above her).
  const cameraTerrain=ground?.standOn&&bridge?{at:(x,z)=>bridge.on?ground.at(x,z):ground.standOn(x,z)}:null;
  return {terrain:terrain??ground??undefined,cameraTerrain,standAt,surfaceAt,footing:footAt?{at:footAt}:null,buildingPlacements,streaming,collisionTrace,physicalObstacles,
    updateCharacterShadow:position=>characterShadow(position,quality,entrance),get entranceArt(){return entrance?.evidence;},environment:environment.id,canWalk:walkOn,cameraObstacles,cameraVolumes,setCameraOccluders,setQuality,setDetailFocus,vegetationMetrics,memoryPoints,animateMemoryMarkers,updatePortals,trees,
    landmarks:landmarks.map(({definition:{build,...identity}})=>identity),
    counts:{paths:paths.length,buildings:buildings.length,water:waters.length,trees}};
}
