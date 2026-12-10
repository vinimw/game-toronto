import {southernLandmarks,buildSouthernLandmark} from './high-park-south.js';
import {buildHighParkZoo,zooBounds} from './high-park-zoo.js';
import {boardwalkSectors,buildBoardwalks} from './park-boardwalks.js';
import {buildSteps,stepSectors} from './park-steps.js';
import {buildStreams,streamSectors} from './park-streams.js';
import {areaSectors,buildAreas} from './park-areas.js';
import {barrierSectors,buildBarriers} from './park-barriers.js';
import {corridors,corridorModelKeys,loadCorridor} from './park-corridor-trees.js';
import {buildGrenadierStop,cafeApronMaps,stopBounds} from './grenadier-stop.js';
import {buildNorthernSports} from './park-sports.js';
import {assetUrl} from './asset-url.js';
import * as THREE from 'three';
import {terrainSectors} from './high-park-terrain.js';
import {terrainBuildingBatches} from './terrain-buildings.js';
import {entranceArtBounds,entranceGate,installEntranceArt} from './north-entrance-art.js';
import {collectResources,disposeScene} from './scene-resources.js';
import {entranceDependencies} from './north-entrance-asset-manifest.js';
import {resolveMemoryPoints} from './memories.js';
import {createWalkTest} from './movement.js';
import {cherryHill} from './cherry-hill-manifest.js';
import {buildCherryArt,cherryPlacements} from './cherry-hill-art.js';
import {parkEnvironment,grovePosition} from './park-environment.js';
import {buildPondShore,pondBounds,pondDetailId,pondId} from './grenadier-pond.js';
import {buildMapleGarden,mapleWay,mapleSector,mapleBounds} from './maple-garden.js';
import {WorldStreaming} from './world-streaming.js';
import {forestSectors,buildForestSector} from './park-forest.js';
import {dressingCells,planParkDressing} from './park-dressing-plan.js';
import {buildEntranceDressing,releaseSharedDressingResources,sharedDressingResources} from './entrance-dressing.js';
import {buildingHeight} from './movement.js';
import {buildStreets,streetObstacles,streetPlan} from './city-streets.js';
import {placeStation,stationBounds,stationMassing,stationModelKey} from './high-park-station.js';
import {cityArea} from './station-corridor.js';

const includes=([x,z],[a,b,c,d])=>x>=a&&z>=b&&x<c&&z<d;

function estimatedGeometry(root){
  const buffers=new Set();
  for(const resource of collectResources(root)){
    if(resource.isBufferGeometry){
      for(const attr of [...Object.values(resource.attributes),resource.index])if(attr)buffers.add((attr.data??attr).array.buffer);
    }
    if(resource.isInstancedMesh)buffers.add(resource.instanceMatrix.array.buffer);
  }
  return [...buffers].reduce((sum,buffer)=>sum+buffer.byteLength,0);
}

function estimatedTextures(root,sun){
  const maps=[...collectResources(root)].filter(resource=>resource.isTexture);
  const textureBytes=maps.reduce((sum,{image,generateMipmaps})=>
    sum+(image?.width??0)*(image?.height??0)*4*(generateMipmaps?4/3:1),0);
  const shadow=sun.shadow.map;
  return Math.round(textureBytes+(shadow?shadow.width*shadow.height*8:0));
}

export function highParkStreaming(scene,world,sun,style,paths,activateEntrance,buildBuilding,options={}){
  const {
    getSeasonalTreePlacements=()=>[],
    setSeasonalFallbackVisible=()=>{},
    onSakuraArt=()=>{},
    forestTrees=[],
    getPhysicalObstacles=()=>null,
    setForestFallbackVisible=()=>{},
  }=options;
  // Stream all generic building batches across the imported park. The old
  // north pilot filter left southern buildings mounted as static world geometry.
  const sectors=terrainSectors(world.terrain);
  const forest=world.dataset==='high-park-expanded'?forestSectors(forestTrees):[];
  let quality='high';
  const buildings=new Map(sectors.map(sector=>[sector.id,[]]));
  // Station corridor (docs/specs/0015): 96 m city cells over the corridor strip.
  const citySectors=[];
  if(world.city){
    const [west,north,east,south]=world.city.bbox,size=96;
    for(let x=west;x<east-1;x+=size)for(let z=north;z<south-1;z+=size)
      citySectors.push({id:`city:${Math.round(x)}:${Math.round(z)}`,bounds:[x,z,Math.min(east,x+size),Math.min(south,z+size)],features:[],massing:null});
  }
  let massingRoot=null;
  const cityBuilding=([feature,,placement])=>{
    const ring=feature.points.at(-1)[0]===feature.points[0][0]&&feature.points.at(-1)[1]===feature.points[0][1]?feature.points.slice(0,-1):feature.points;
    const geometry=new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z))),
      {depth:buildingHeight(feature.tags)+1.2,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);geometry.translate(0,placement.floor-1.2,0);
    return geometry;
  };
  // Distant city: one plain volume per building, hidden cell by cell once the facades stream in.
  const ensureCityMassing=()=>{
    if(massingRoot||!citySectors.length)return;
    massingRoot=new THREE.Group();massingRoot.name='city:massing';
    const material=new THREE.MeshLambertMaterial({color:0xc2b8a8});
    for(const sector of citySectors){
      if(!sector.features.length)continue;
      const parts=sector.features.map(cityBuilding);
      const positions=[];
      for(const part of parts){const g=part.toNonIndexed();positions.push(...g.attributes.position.array);g.dispose();part.dispose();}
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
      sector.massing=new THREE.Mesh(geometry,material);sector.massing.name=sector.id+':massing';
      sector.massing.userData={representation:'simplified OSM building volumes (distant LOD)'};
      sector.massing.visible=sector.state!=='active';
      massingRoot.add(sector.massing);
    }
    scene.add(massingRoot);
  };
  const manifests=sectors.map(sector=>({
    id:sector.id,bounds:sector.bounds,loadRadius:140,keepRadius:228,lane:'geometry',lods:['context'],
    assets:{source:'OSM buildings',shared:[],featureCount:0},
    hasDetail:()=>buildings.get(sector.id).length>0,
    async load(signal,frame){
      const group=new THREE.Group(),batch=terrainBuildingBatches(group);
      group.name=sector.id;
      let buildMs=0;
      try{
        const features=buildings.get(sector.id);
        for(let i=0;i<features.length;){
          const start=performance.now();
          do{
            const data=features[i++];
            batch.add(buildBuilding(...data),data[0].points[0]);
          }while(i<features.length&&performance.now()-start<3);
          buildMs+=performance.now()-start;
          if(i<features.length)await frame();
          signal.throwIfAborted();
        }
        const start=performance.now();
        batch.attach();
        return {root:group,mount:()=>scene.add(group),estimatedGeometryBytes:estimatedGeometry(group),
          buildMs:buildMs+performance.now()-start,dispose(){group.removeFromParent();disposeScene(group);}};
      }catch(error){batch.dispose();disposeScene(group);throw error;}
    },
  }));
  for(const sector of citySectors)manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:150,keepRadius:230,lane:'city',lods:['facade','massing'],
    assets:{source:'OSM buildings of the station corridor',shared:[],get featureCount(){return sector.features.length;}},
    hasDetail:()=>sector.features.length>0,continuousPresentation:true,
    async load(signal,frame){
      const group=new THREE.Group(),batch=terrainBuildingBatches(group);
      group.name=sector.id;
      let buildMs=0;
      try{
        for(let i=0;i<sector.features.length;){
          const start=performance.now();
          do{const data=sector.features[i++];batch.add(buildBuilding(...data),data[0].points[0]);}
          while(i<sector.features.length&&performance.now()-start<3);
          buildMs+=performance.now()-start;
          if(i<sector.features.length)await frame();
          signal.throwIfAborted();
        }
        batch.attach();
        return {root:group,mount(){scene.add(group);sector.state='active';if(sector.massing)sector.massing.visible=false;},estimatedGeometryBytes:estimatedGeometry(group),buildMs,
          dispose(){sector.state='idle';if(sector.massing)sector.massing.visible=true;group.removeFromParent();disposeScene(group);}};
      }catch(error){batch.dispose();disposeScene(group);throw error;}
    },
  });
  let station=null,stationFar=null,cityPlan=null,streets=null;
  if(world.city){
    manifests.push({
      id:'city:streets',bounds:cityArea,loadRadius:150,keepRadius:230,lane:'city-streets',lods:['high','balanced','low'],
      assets:{source:'OSM kerbs, crossings, signals, lamps and bike share of the corridor',shared:[]},
      async load(signal,frame){
        await frame();signal.throwIfAborted();
        const start=performance.now();
        cityPlan??=streetPlan(world);
        const art=buildStreets(world,cityPlan,quality),obstacles=streetObstacles(cityPlan);
        return {root:art.root,estimatedGeometryBytes:estimatedGeometry(art.root),buildMs:performance.now()-start,
          mount(){streets=art;scene.add(art.root);for(const obstacle of obstacles)getPhysicalObstacles()?.add(obstacle);},
          dispose(){streets=null;for(const obstacle of obstacles)getPhysicalObstacles()?.remove(obstacle.id);art.dispose();}};
      },
    });
    manifests.push({
      id:'city:high-park-station',bounds:stationBounds,loadRadius:170,keepRadius:250,lane:'city-assets',bias:-60,
      lods:['detail','massing'],continuousPresentation:true,
      assets:{directory:assetUrl('assets/north-entrance/'),shared:[stationModelKey]},
      async load(signal,frame){
        const {acquireEnvironmentAsset}=await import('./environment-assets.js');
        signal.throwIfAborted();
        const lease=acquireEnvironmentAsset(stationModelKey);
        const release=()=>lease.release();
        signal.addEventListener('abort',release,{once:true});
        try{
          const requestStart=performance.now(),model=await lease.ready,assetPreparationMs=performance.now()-requestStart;
          await frame();signal.throwIfAborted();
          const start=performance.now(),art=placeStation(world,model);
          return {root:art.root,buildMs:performance.now()-start,assetPreparationMs,estimatedGeometryBytes:estimatedGeometry(art.root),
            mount(){station=art;scene.add(art.root);if(stationFar)stationFar.root.visible=false;for(const obstacle of art.obstacles)getPhysicalObstacles()?.add(obstacle);},
            dispose(){station=null;if(stationFar)stationFar.root.visible=true;for(const obstacle of art.obstacles)getPhysicalObstacles()?.remove(obstacle.id);art.dispose();release();}};
        }catch(error){release();throw error;}
        finally{signal.removeEventListener('abort',release);}
      },
    });
  }
  for(const sector of forest)manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:154,keepRadius:236,lane:'forest',bias:-18,
    lods:['high','balanced'],hasDetail:()=>quality!=='low',continuousPresentation:true,
    assets:{source:'GLBs autorais distribuídos sobre polígonos OSM natural=wood/landuse=forest',
      get shared(){return [...new Set(sector.trees.map(tree=>tree.variant))]
        .map(index=>['maple-43','maple-79','oak-31','oak-67'][index]+'-'+(quality==='high'?'high':'balanced')+'.glb');}},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const start=performance.now(),art=await buildForestSector(world,sector.trees,quality,signal);
      return {root:art.root,mount(){scene.add(art.root);setForestFallbackVisible(art.treeIds,false);},
        buildMs:performance.now()-start,estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){setForestFallbackVisible(art.treeIds,true);art.dispose();}};
    },
  });
  let viewCamera=null;
  // Compile a sector's programs in parallel (KHR_parallel_shader_compile) before it is mounted,
  // so a late sector never stalls a frame on first use. Never waits more than 2.5 s.
  const precompile=async root=>{
    if(world.sectorPrecompile===false||!renderer||!viewCamera||!renderer.compileAsync)return;
    await Promise.race([renderer.compileAsync(root,viewCamera,scene),new Promise(resolve=>setTimeout(resolve,2500))]);
  };
  let assetStats=()=>null,entranceExclusiveAssetStats=()=>null,entranceArt=null,gateLease,fallback,gateBounds,renderer,disposed=false;
  if(world.entranceEnabled){
    manifests.push({
      id:'high-park:north-entrance',bounds:entranceArtBounds,loadRadius:128,keepRadius:198,lane:'assets',bias:-180,
      lods:['high','balanced'],assets:{directory:assetUrl('assets/north-entrance/'),shared:entranceDependencies},
      async load(signal,frame){
        const module=await import('./environment-assets.js');
        assetStats=module.entranceAssetStats;
        entranceExclusiveAssetStats=module.entranceExclusiveAssetStats;
        signal.throwIfAborted();
        if(!gateLease){
          gateLease=module.acquireEntranceGate();
          gateLease.ready.then(model=>{
            if(disposed)return;
            fallback=entranceGate(world,model);
            gateBounds=new THREE.Box3().setFromObject(fallback);
            fallback.visible=!entranceArt;
            scene.add(fallback);
          }).catch(()=>{gateLease?.release();gateLease=null;});
        }
        const requestStart=performance.now();
        const assets=await module.loadEntranceAssets(signal);
        const decodeEnd=performance.now();
        let textureUploadMs=0;
        try{
          if(renderer){
            const textures=[...assets.shared].filter(asset=>asset.isTexture);
            for(let i=0;i<textures.length;i+=2){
              await frame();
              signal.throwIfAborted();
              const start=performance.now();
              for(const texture of textures.slice(i,i+2))renderer.initTexture(texture);
              textureUploadMs+=performance.now()-start;
            }
          }
          await frame();
          signal.throwIfAborted();
          const start=performance.now();
          const art=installEntranceArt(scene,{...world,pathStyle:style},sun,assets,paths);
          return {root:art.root,mount(){entranceArt=art;if(fallback)fallback.visible=false;activateEntrance(art);},estimatedGeometryBytes:estimatedGeometry(art.root),
            buildMs:performance.now()-start,textureUploadMs,assetPreparationMs:decodeEnd-requestStart,dispose(){entranceArt=null;if(fallback)fallback.visible=true;activateEntrance(null);art.dispose();assets.release();}};
        }catch(error){assets.release();throw error;}
      },
    });
  }
  const cherryEnabled=world.cherryEnabled!==false;
  const cherryLayers=new Map();
  const seasonalLayers=new Map();
  const memoryAnchor=cherryEnabled?resolveMemoryPoints('high-park',world,
    createWalkTest(world.features,world.bbox),[cherryHill.memory])[0]?.position:null;
  let cherryStats=()=>null,trees;
  const cherryLod=()=>cherryLayers.has(quality)?quality:cherryLayers.has('low')?'low':null;
  let blend=0,lowCoverage=0,lastBlendTime;
  const updateCherryCoverage=(position,now)=>{
    const dt=lastBlendTime===undefined?0:Math.min(100,now-lastBlendTime);
    lastBlendTime=now;
    const [x,z]=position,[west,north,east,south]=cherryHill.bounds;
    const distance=Math.hypot(Math.max(west-x,0,x-east),Math.max(north-z,0,z-south));
    const target=Number(cherryLayers.has(quality)&&quality!=='low'&&distance<107);
    blend=THREE.MathUtils.clamp(blend+Math.sign(target-blend)*Math.min(Math.abs(target-blend),dt/460),0,1);
    const lowTarget=Number(cherryLayers.has('low')&&distance<160);
    lowCoverage+=Math.sign(lowTarget-lowCoverage)*Math.min(Math.abs(lowTarget-lowCoverage),dt/430);
    showCherryLod();
  };
  const showCherryLod=()=>{
    for(const [lod,art] of cherryLayers){
      const weight=lod==='low'?(1-blend)*lowCoverage:lod===quality?blend:0;
      art.root.visible=weight>0;
      art.setCoverage(weight);
    }
  };
  const seasonalGrove=parkEnvironment(world).grove;
  const seasonalCenter=seasonalGrove?grovePosition(world,seasonalGrove):null;
  const seasonalBounds=seasonalCenter?(()=>{
    const xs=seasonalGrove.trees.map(([dx])=>seasonalCenter[0]+dx),zs=seasonalGrove.trees.map(([,dz])=>seasonalCenter[1]+dz);
    return [Math.min(...xs)-8,Math.min(...zs)-8,Math.max(...xs)+8,Math.max(...zs)+8];
  })():null;
  let seasonalBlend=0,seasonalLowCoverage=0,lastSeasonalBlendTime;
  const seasonalEffectiveCoverage=()=>Math.max(seasonalBlend,seasonalLowCoverage*(1-seasonalBlend));
  const showSeasonalLod=()=>{
    if(!seasonalLayers.has(quality))seasonalBlend=0;
    if(!seasonalLayers.has('low'))seasonalLowCoverage=0;
    for(const [lod,art] of seasonalLayers){
      const weight=lod==='low'?(1-seasonalBlend)*seasonalLowCoverage:lod===quality?seasonalBlend:0;
      art.root.visible=weight>0;
      art.setCoverage(weight);
    }
    setSeasonalFallbackVisible(seasonalEffectiveCoverage()<.98);
  };
  const updateSeasonalCoverage=(position,now)=>{
    if(!seasonalBounds)return;
    const dt=lastSeasonalBlendTime===undefined?0:Math.min(100,now-lastSeasonalBlendTime);
    lastSeasonalBlendTime=now;
    const [x,z]=position,[west,north,east,south]=seasonalBounds;
    const distance=Math.hypot(Math.max(west-x,0,x-east),Math.max(north-z,0,z-south));
    const target=Number(seasonalLayers.has(quality)&&quality!=='low'&&distance<63);
    seasonalBlend=THREE.MathUtils.clamp(seasonalBlend+Math.sign(target-seasonalBlend)*Math.min(Math.abs(target-seasonalBlend),dt/460),0,1);
    const lowTarget=Number(seasonalLayers.has('low')&&distance<112);
    seasonalLowCoverage+=Math.sign(lowTarget-seasonalLowCoverage)*Math.min(Math.abs(lowTarget-seasonalLowCoverage),dt/430);
    showSeasonalLod();
  };
  if(cherryEnabled&&seasonalGrove&&seasonalBounds)for(const lod of cherryHill.lods){
    const dependencies=cherryHill.models.map(model=>model+'-'+lod+'.glb');
    manifests.push({
      id:seasonalGrove.id+':'+lod,bounds:seasonalBounds,
      loadRadius:lod==='low'?128:72,keepRadius:lod==='low'?176:128,
      lane:lod==='low'?'cherry-low':'cherry-detail',bias:-100,lods:[lod],continuousPresentation:true,
      assets:{directory:assetUrl('assets/north-entrance/'),shared:dependencies},
      hasDetail:()=>lod==='low'||lod===quality,
      async load(signal,frame){
        const module=await import('./environment-assets.js');
        signal.throwIfAborted();
        const leases=dependencies.map(key=>module.acquireEnvironmentAsset(key));
        const release=()=>{for(const lease of leases)lease.release();};
        signal.addEventListener('abort',release,{once:true});
        try{
          const requestStart=performance.now();
          const models=await Promise.all(leases.map(lease=>lease.ready));
          const assetPreparationMs=performance.now()-requestStart;
          await frame();
          signal.throwIfAborted();
          const start=performance.now();
          const trees=getSeasonalTreePlacements();
          if(!trees.length)throw new Error('Nenhum plantio sazonal válido no grupo oeste.');
          const art=buildCherryArt(world,trees,models,lod,seasonalGrove.id);
          return {
            root:art.root,mount(){seasonalLayers.set(lod,art);scene.add(art.root);onSakuraArt(art,true);showSeasonalLod();},
            buildMs:performance.now()-start,assetPreparationMs,
            estimatedGeometryBytes:estimatedGeometry(art.root),
            dispose(){seasonalLayers.delete(lod);onSakuraArt(art,false);art.dispose();showSeasonalLod();release();},
          };
        }catch(error){release();throw error;}
        finally{signal.removeEventListener('abort',release);}
      },
    });
  }
  if(cherryEnabled)for(const lod of cherryHill.lods){
    const dependencies=cherryHill.models.map(model=>model+'-'+lod+'.glb');
    manifests.push({
      id:cherryHill.id+':'+lod,bounds:cherryHill.bounds,
      loadRadius:lod==='low'?128:78,keepRadius:lod==='low'?205:145,
      lane:lod==='low'?'cherry-low':'cherry-detail',bias:-90,lods:[lod],continuousPresentation:true,
      assets:{directory:assetUrl('assets/north-entrance/'),shared:dependencies},
      hasDetail:()=>lod==='low'||lod===quality,
      async load(signal,frame){
        const module=await import('./environment-assets.js');
        cherryStats=module.cherryAssetStats;
        signal.throwIfAborted();
        const leases=dependencies.map(key=>module.acquireEnvironmentAsset(key));
        const release=()=>{for(const lease of leases)lease.release();};
        signal.addEventListener('abort',release,{once:true});
        try{
          const requestStart=performance.now();
          const models=await Promise.all(leases.map(lease=>lease.ready));
          const assetPreparationMs=performance.now()-requestStart;
          await frame();
          signal.throwIfAborted();
          const start=performance.now();
          trees??=cherryPlacements(world);
          const art=buildCherryArt(world,trees,models,lod);
          return {
            root:art.root,mount(){cherryLayers.set(lod,art);scene.add(art.root);showCherryLod();},
            buildMs:performance.now()-start,assetPreparationMs,
            estimatedGeometryBytes:estimatedGeometry(art.root),
            dispose(){cherryLayers.delete(lod);art.dispose();showCherryLod();release();},
          };
        }catch(error){release();throw error;}
        finally{signal.removeEventListener('abort',release);}
      },
    });
  }
  const pond=world.features.find(feature=>feature.osmId===pondId&&feature.kind==='water');
  let shore,shoreTick;
  if(pond)manifests.push({
    id:pondDetailId,bounds:pondBounds,loadRadius:110,keepRadius:225,lane:'geometry',
    lods:['high','balanced','low'],continuousPresentation:true,
    assets:{source:'Procedural, derived from OSM shoreline',shared:[]},
    async load(signal,frame){
      await frame();
      signal.throwIfAborted();
      const start=performance.now();
      const art=buildPondShore(world,pond,quality);
      return {root:art.root,mount(){shore=art;shoreTick=undefined;scene.add(art.root);},
        buildMs:performance.now()-start,estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){shore=null;art.root.removeFromParent();disposeScene(art.root);}};
    },
  });
  const maple=world.features.find(feature=>feature.osmId===mapleWay);
  let garden,gardenTick;
  if(maple)manifests.push({
    id:mapleSector,bounds:mapleBounds,loadRadius:103,keepRadius:150,lane:'garden',
    lods:['high','balanced','low'],continuousPresentation:true,
    assets:{source:'OSM 251569209 and procedural planting',shared:[]},
    async load(signal,frame){
      await frame();
      signal.throwIfAborted();
      const start=performance.now(),art=buildMapleGarden(world,maple,quality);
      return {root:art.root,mount(){garden=art;gardenTick=undefined;scene.add(art.root);},
        buildMs:performance.now()-start,estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){garden=null;art.root.removeFromParent();disposeScene(art.root);}};
    },
  });
  if(world.dataset==='high-park-expanded')manifests.push({
    id:'high-park:northern-sports',bounds:[-230,155,81,454],loadRadius:105,keepRadius:218,lane:'sports',
    lods:['high','balanced','low'],assets:{source:'OSM pitches and procedural sport markings',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const group=buildNorthernSports(world);
      return {root:group,mount(){scene.add(group);},estimatedGeometryBytes:estimatedGeometry(group),
        dispose(){group.removeFromParent();disposeScene(group);}};
    },
  });
  if(world.dataset==='high-park-expanded')manifests.push({
    id:'high-park:grenadier-stop',bounds:stopBounds,loadRadius:125,keepRadius:215,lane:'stop',
    lods:['high','balanced','low'],assets:{source:'OSM café footprint; stylized apron and train stop',shared:cafeApronMaps},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const {acquireEnvironmentAsset}=await import('./environment-assets.js');
      signal.throwIfAborted();
      const leases=cafeApronMaps.slice(0,quality==='high'?3:quality==='low'?0:1).map(acquireEnvironmentAsset);
      const release=()=>leases.forEach(lease=>lease.release());
      signal.addEventListener('abort',release,{once:true});
      try{
        const maps=await Promise.all(leases.map(lease=>lease.ready));
        signal.throwIfAborted();
        const group=buildGrenadierStop(world,quality,maps);
        return {root:group,mount(){scene.add(group);},estimatedGeometryBytes:estimatedGeometry(group),
          dispose(){group.removeFromParent();disposeScene(group,new Set(maps));release();}};
      }catch(error){release();throw error;}
      finally{signal.removeEventListener('abort',release);}
    },
  });
  if(world.dataset==='high-park-expanded')for(const corridor of corridors)manifests.push({
    id:'high-park:'+corridor.id,bounds:corridor.bounds,loadRadius:corridor.beds?126:114,keepRadius:167,lane:'corridor',
    lods:['high','balanced'],assets:{source:'Shared authored maple and oak GLBs',shared:corridorModelKeys},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const art=await loadCorridor(world,corridor,quality,signal);
      return {root:art.root,mount(){scene.add(art.root);},estimatedGeometryBytes:estimatedGeometry(art.root),dispose:art.dispose};
    },
  });
  // Furniture and low planting along every walkable path, in 128 m cells. The
  // areas with their own art, and every sakura, stay clear.
  const dressingExclusions=[[-80,-170,50,-20],...(world.city?[[cityArea[0],cityArea[1],cityArea[2],-118]]:[]),entranceArtBounds,zooBounds,stopBounds,mapleBounds,pondBounds,
    cherryHill.bounds.map((value,index)=>value+(index<2?-12:12)),...southernLandmarks.map(site=>site.bounds)];
  let blocker=null;
  const blossoms=[];
  const nearBlossom=([x,z])=>blossoms.some(([bx,bz])=>Math.hypot(bx-x,bz-z)<18);
  const dressingBlocker=()=>{
    if(blocker)return blocker;
    const grid=new Map(),size=16,keyOf=(x,z)=>Math.floor(x/size)+':'+Math.floor(z/size);
    const add=(x,z,radius)=>{
      const key=keyOf(x,z);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push([x,z,radius]);
    };
    for(const obstacle of getPhysicalObstacles()?.list()??[]){
      if(String(obstacle.sector).startsWith('park-dressing'))continue;
      add(obstacle.x,obstacle.z,obstacle.radius??Math.hypot(obstacle.halfX,obstacle.halfZ));
    }
    // Blossoming trees keep a wide berth so their crowns stay clean.
    for(const tree of getSeasonalTreePlacements()){add(tree.x,tree.z,3.2*(tree.scale??1));blossoms.push([tree.x,tree.z]);}
    for(const tree of cherryPlacements(world)){add(tree.x,tree.z,2.8);blossoms.push([tree.x,tree.z]);}
    blocker=([x,z],radius)=>{
      for(let i=Math.floor((x-radius-4)/size);i<=Math.floor((x+radius+4)/size);i++)
        for(let j=Math.floor((z-radius-4)/size);j<=Math.floor((z+radius+4)/size);j++)
          for(const [ox,oz,or] of grid.get(i+':'+j)??[])if(Math.hypot(ox-x,oz-z)<or+radius+.1)return true;
      return false;
    };
    return blocker;
  };
  if(world.dataset==='high-park-expanded'&&world.terrain)for(const cell of dressingCells(world,dressingExclusions))manifests.push({
    id:cell.id,bounds:cell.bounds,loadRadius:105,keepRadius:165,lane:'dressing',lods:['high','balanced'],
    assets:{source:'Procedural furniture and planting along OSM paths',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const start=performance.now();
      const plan=planParkDressing(world,cell,{blocked:dressingBlocker(),nearBlossom,exclusions:dressingExclusions,
        density:quality==='high'?1:quality==='balanced'?.7:.45});
      await frame();signal.throwIfAborted();
      // Shrubs are instances of the shared Devongreen model; if it fails to load the cell keeps the procedural ones.
      let lease=null,shrubs=null;const shared=new Set();
      if(plan.bushes.length)try{
        lease=(await import('./environment-assets.js')).acquireEnvironmentAsset('devongreen.glb');
        const model=await lease.ready;signal.throwIfAborted();
        model.traverse(part=>{if(part.isMesh&&!shrubs)shrubs={geometry:part.geometry,material:part.material};});
        for(const resource of collectResources(model))shared.add(resource);
      }catch(error){lease?.release();lease=null;signal.throwIfAborted();}
      const resources=sharedDressingResources(),art=buildEntranceDressing(plan,world.terrain,{high:quality==='high',resources,shrubs});
      for(const resource of resources.all)shared.add(resource);
      return {root:art.group,estimatedGeometryBytes:estimatedGeometry(art.group),buildMs:performance.now()-start,
        mount(){scene.add(art.group);for(const obstacle of plan.obstacles)getPhysicalObstacles()?.add(obstacle);},
        dispose(){
          art.group.removeFromParent();
          for(const obstacle of plan.obstacles)getPhysicalObstacles()?.remove(obstacle.id);
          disposeScene(art.group,shared);lease?.release();
        }};
    },
  });
  if(world.dataset==='high-park-expanded')for(const site of southernLandmarks)manifests.push({
    id:'high-park:south-landmark:'+site.osmId,bounds:site.bounds,loadRadius:95,keepRadius:174,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM outline and municipal reference; illustrative model',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const group=buildSouthernLandmark(world,site);
      return {root:group,mount(){scene.add(group);},estimatedGeometryBytes:estimatedGeometry(group),
        dispose(){group.removeFromParent();disposeScene(group);}};
    },
  });
  if(world.dataset==='high-park-expanded')manifests.push({
    id:'high-park:zoo-exhibits',bounds:zooBounds,loadRadius:105,keepRadius:180,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM pens and fences; 2016 master plan species layout; illustrative animals',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const group=await buildHighParkZoo(world,{frame,signal});
      return {root:group,mount(){scene.add(group);},estimatedGeometryBytes:estimatedGeometry(group),
        dispose(){group.removeFromParent();disposeScene(group);}};
    },
  });
  // OSM wooden walkways (Grenadier Pond boardwalks, timber bridges), one sector per 160 m cell.
  if(world.dataset==='high-park-expanded'&&world.terrain)for(const sector of boardwalkSectors(world))manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:105,keepRadius:174,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM paths with surface=wood; illustrative planks and rails',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const art=await buildBoardwalks(world,sector,{frame,signal});
      return {root:art.root,mount(){scene.add(art.root);},estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){art.root.removeFromParent();disposeScene(art.root);art.resources.dispose();}};
    },
  });
  // OSM stairs (`highway=steps`): treads that follow the terrain, one sector per 160 m cell.
  if(world.dataset==='high-park-expanded'&&world.terrain)for(const sector of stepSectors(world))manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:105,keepRadius:174,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM highway=steps; illustrative treads',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const art=await buildSteps(world,sector,{frame,signal});
      return {root:art.root,mount(){scene.add(art.root);},estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){art.root.removeFromParent();disposeScene(art.root);art.resources.dispose();}};
    },
  });
  // OSM streams (Spring and Wendigo Creek and the small open channels): bank and water ribbons.
  if(world.dataset==='high-park-expanded'&&world.terrain)for(const sector of streamSectors(world))manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:105,keepRadius:174,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM waterway=stream; illustrative water ribbon',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const art=buildStreams(world,sector);
      return {root:art.root,mount(){scene.add(art.root);},estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){art.root.removeFromParent();disposeScene(art.root);}};
    },
  });
  // OSM play areas, dog runs, rinks, flower beds, scrub and wetland: ground patches and small props.
  if(world.dataset==='high-park-expanded'&&world.terrain)for(const sector of areaSectors(world))manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:105,keepRadius:174,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM leisure/landuse/natural areas; illustrative props',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const art=buildAreas(world,sector);
      return {root:art.root,mount(){scene.add(art.root);},estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){art.root.removeFromParent();disposeScene(art.root);art.resources.dispose();for(const material of art.materials)material.dispose();}};
    },
  });
  // OSM fences, walls and hedges, with openings at gates and where paths meet them.
  if(world.dataset==='high-park-expanded'&&world.terrain)for(const sector of barrierSectors(world))manifests.push({
    id:sector.id,bounds:sector.bounds,loadRadius:105,keepRadius:174,lane:'south-landmark',
    lods:['basic'],assets:{source:'OSM barrier=fence|wall|hedge; illustrative timber and stone',shared:[]},
    async load(signal,frame){
      await frame();signal.throwIfAborted();
      const art=buildBarriers(world,sector);
      return {root:art.root,mount(){scene.add(art.root);},estimatedGeometryBytes:estimatedGeometry(art.root),
        dispose(){art.root.removeFromParent();disposeScene(art.root);art.resources.dispose();for(const material of art.materials)material.dispose();}};
    },
  });
  const stream=new WorldStreaming(manifests,{precompile});
  return {
    add(...data){
      if(data[0].region==='city'){
        const cell=citySectors.find(item=>includes(data[0].points[0],item.bounds))??citySectors.find(item=>data[0].points.some(point=>includes(point,item.bounds)));
        if(!cell)return false;
        cell.features.push(data);return true;
      }
      const sector=sectors.find(item=>includes(data[0].points[0],item.bounds));
      // The arrival block is structural context, present before the first frame.
      if(!sector||sector.id==='high-park:4:0')return false;
      buildings.get(sector.id).push(data);
      manifests.find(item=>item.id===sector.id).assets.featureCount++;
      return true;
    },
    update:(position,velocity,look,view)=>{
      renderer=view.renderer;viewCamera=view.camera??viewCamera;
      ensureCityMassing();
      if(world.city&&!stationFar){stationFar=stationMassing(world);stationFar.root.visible=!station;scene.add(stationFar.root);}
      stream.update(position,velocity,look,view);
      if(garden){
        const now=performance.now(),dt=Math.min(100,now-(gardenTick??now));gardenTick=now;
        const [x,z]=position,[a,b,c,d]=mapleBounds;
        const distance=Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));
        garden.coverage.value=THREE.MathUtils.clamp(garden.coverage.value+(distance<105?1:-1)*dt/550,0,1);
        garden.root.visible=garden.coverage.value>0;
      }
      if(shore){
        const now=performance.now(),dt=Math.min(100,now-(shoreTick??now));
        shoreTick=now;
        const [x,z]=position,[west,north,east,south]=pondBounds;
        const near=Math.hypot(Math.max(west-x,0,x-east),Math.max(north-z,0,z-south));
        shore.coverage.value=THREE.MathUtils.clamp(shore.coverage.value+(near<150?1:-1)*dt/560,0,1);
        shore.root.visible=shore.coverage.value>0;
      }
      if(cherryEnabled){const now=performance.now();updateCherryCoverage(position,now);updateSeasonalCoverage(position,now);}
    },
    landmarkBounds:()=>gateBounds,
    landmarkState:()=>entranceArt?'detailed':fallback?'structure':'pending',
    setQuality(next){
      if(next===quality)return;
      quality=next;
      for(const sector of stream.sectors)if(sector.lane==='forest')stream.evict(sector);
      for(const sector of stream.sectors)
        if(sector.lane==='corridor'||sector.lane==='dressing'||sector.id===mapleSector||((sector.id.startsWith(cherryHill.id+':')||sector.id.startsWith((seasonalGrove?.id??'')+':'))&&!sector.hasDetail()))stream.evict(sector);
      showCherryLod();showSeasonalLod();
    },
    async primeArrival([x,z]){
      const near=sector=>{
        const [a,b,c,d]=sector.bounds;
        return Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));
      };
      const targets=stream.sectors.filter(sector=>{
        if(sector.hasDetail&&!sector.hasDetail())return false;
        if(sector.id==='high-park:north-entrance')return near(sector)<44;
        return ['forest','corridor','dressing','south-landmark','geometry','city','city-streets','city-assets'].includes(sector.lane)&&near(sector)<38;
      });
      await stream.prime(sector=>targets.includes(sector));
      return {ready:targets.every(sector=>sector.state==='active'),sectors:targets.map(({id,state})=>({id,state}))};
    },
    // Everything the streaming queue would want at this position, built before
    // the first frame is shown. Same criterion as `update` (near <= loadRadius),
    // so no sector appears right after the loading screen goes away.
    async primeSurroundings([x,z],{report=()=>{},retries=2}={}){
      const near=sector=>{
        const [a,b,c,d]=sector.bounds;
        return Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));
      };
      const targets=stream.sectors.filter(sector=>(!sector.hasDetail||sector.hasDetail())&&near(sector)<=sector.loadRadius);
      let done=0;
      report({done,total:targets.length,sector:null});
      await stream.prime(sector=>targets.includes(sector),{retries,
        onSettled:sector=>report({done:++done,total:targets.length,sector:sector.id,failed:sector.state==='failed'})});
      return {ready:targets.every(sector=>sector.state==='active'),total:targets.length,
        failed:targets.filter(sector=>sector.state==='failed').map(sector=>sector.id)};
    },
    async prime({cherry=false,pond=false,maple=false,focus=null}={}){
      await stream.prime(sector=>{
        if(sector.id===mapleSector)return maple;
        if(sector.id===pondDetailId)return pond;
        if(sector.lane==='south-landmark'||sector.id==='high-park:grenadier-stop'||sector.id==='high-park:northern-sports'){
          if(!focus)return false;
          const [x,z]=focus,[a,b,c,d]=sector.bounds;
          return Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d))<105;
        }
        if(sector.lane==='corridor'||sector.lane==='dressing'){
          if(!focus)return false;
          const [x,z]=focus,[a,b,c,d]=sector.bounds;
          return Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d))<65;
        }
        if(sector.lane==='forest'){
          if(!focus)return false;
          const [x,z]=focus,[a,b,c,d]=sector.bounds;
          return Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d))<94;
        }
        return !sector.id.startsWith('west-road-sakura:')&&cherry===sector.id.startsWith(cherryHill.id+':');
      });
      if(maple&&garden){garden.coverage.value=1;garden.root.visible=true;}
      if(pond&&shore)shore.coverage.value=1;
      if(cherry){blend=Number(quality!=='low');lowCoverage=1;showCherryLod();}
    },
    city:()=>({station:station?'detailed':stationFar?'massing':'pending',streets:streets?'active':'pending',
      plan:cityPlan?{kerbRuns:cityPlan.kerbs.length,crosswalks:cityPlan.paint.length,signals:cityPlan.poles.length,lamps:cityPlan.lamps.length,docks:cityPlan.docks.length}:null,
      cells:citySectors.map(({id,features,massing})=>({id,buildings:features.length,massingVisible:massing?.visible??null}))}),
    dispose(){disposed=true;stream.dispose();releaseSharedDressingResources();if(massingRoot){massingRoot.removeFromParent();disposeScene(massingRoot);}stationFar?.dispose();fallback?.removeFromParent();gateLease?.release();},
    stats:()=>{
      const sectors=stream.stats();
      return {city:world.city?{station:station?'detailed':stationFar?'massing':'pending',streets:Boolean(streets),
          cells:citySectors.map(({id,features,massing})=>({id,buildings:features.length,massingVisible:massing?.visible??null}))}:null,
        cherryHill:{futureMemoryPosition:memoryAnchor,lod:cherryLod(),detailCoverage:blend,lowCoverage,trees:trees?.length??0,assets:cherryStats(),
        estimatedTextureBytes:cherryLod()?estimatedTextures(cherryLayers.get(cherryLod()).root,{shadow:{}}):0},
        forest:{plannedTrees:forestTrees.length,sectors:forest.length,activeSectors:sectors.filter(item=>item.id.startsWith('high-park:forest:')&&item.state==='active').length,
          activeTrees:sectors.filter(item=>item.id.startsWith('high-park:forest:')&&item.state==='active')
            .reduce((sum,item)=>sum+(forest.find(part=>part.id===item.id)?.trees.length??0),0),
          lod:quality==='low'?'fallback':quality,distribution:{clusterCount:new Set(forestTrees.map(tree=>tree.cluster)).size,
            maple:forestTrees.filter(tree=>tree.variant<2).length,oak:forestTrees.filter(tree=>tree.variant>=2).length}},
        mapleGarden:{...sectors.find(sector=>sector.id===mapleSector),lod:garden?.quality??null,instances:garden?.count??0,coverage:garden?.coverage.value??0},
        grenadierPond:{...sectors.find(sector=>sector.id===pondDetailId),
          shoreInstances:shore?.count??0,lod:shore?.quality??null,coverage:shore?.coverage.value??0,
          cache:'procedural; no external assets'},
        firstSakura:{id:seasonalGrove?.id??null,lod:seasonalLayers.has(quality)?quality:seasonalLayers.has('low')?'low':null,
          detailCoverage:seasonalBlend,lowCoverage:seasonalLowCoverage,trees:getSeasonalTreePlacements().length},
        landmarkState:entranceArt?'detailed':fallback?'structure':'pending',sectors,assets:assetStats(),entranceExclusiveAssets:entranceExclusiveAssetStats(),
        firstPresentationCount:sectors.reduce((total,s)=>total+s.firstPresentationCount,0),
        lateActivationCount:sectors.reduce((total,s)=>total+s.lateActivationCount,0),
        visiblePopInCount:sectors.reduce((total,s)=>total+s.visiblePopInCount,0),
        estimatedTextureAndShadowBytes:entranceArt?estimatedTextures(entranceArt.root,sun):0};
    },
  };
}
