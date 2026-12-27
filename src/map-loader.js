import {assets} from './asset-fetch.js';
import {mark} from './crash-log.js';
import {makeDemoWorld} from './demo-world.js';
import {latLonToLocal,nearestOnPath} from './geo.js';
import {createWalkTest} from './movement.js';
import {createTerrain} from './high-park-terrain.js';
import {HIGH_PARK_GATE} from './regions.js';
import {installSignals} from './traffic-signals.js';
import {roadIndexOf,roadsAround} from './ambient-roads.js';
import {parkIsExpanded} from './park-mode.js';

const snapshotPath='data/high-park.osm.json';

export function pedestrianPath(feature){
  const tags=feature.tags??{};
  return feature.kind==='path'&&['footway','path','pedestrian'].includes(tags.highway)&&
    tags.footway!=='crossing'&&tags.foot!=='no'&&!['private','no'].includes(tags.access);
}

export function prepareHighParkMap(data){
  const {origin,bbox,bboxWgs84,features}=data;
  if(data.version!==2||data.mode!=='osm'||!['high-park-north','high-park-expanded'].includes(data.dataset)||
    !data.sourceUrl?.startsWith('https://api.openstreetmap.org/api/0.6/map.json?')||
    !/^[0-9a-f]{64}$/.test(data.sourceSha256)||!Number.isFinite(Date.parse(data.extractedAt))||
    ![origin?.lat,origin?.lon].every(Number.isFinite)||bbox?.length!==4||!bbox.every(Number.isFinite)||
    bboxWgs84?.length!==4||!bboxWgs84.every(Number.isFinite)||
    !Array.isArray(features)||features.length===0||
    !features.every(f=>f.osmType==='way'&&Number.isSafeInteger(f.osmId)&&f.points?.length>=2&&
      f.points.every(p=>p.length===2&&p.every(Number.isFinite)))){
    throw new Error('OSM snapshot missing, invalid or without provenance.');
  }
  const spawn=latLonToLocal(HIGH_PARK_GATE.lat,HIGH_PARK_GATE.lon,origin);
  const canWalk=createWalkTest(features,bbox);
  if(!canWalk(...spawn)||nearestOnPath(spawn,features,pedestrianPath).dist>.10)
    throw new Error('The arrival point is not on a walkable sidewalk of the extract.');
  // Keep the legacy vegetation clearance anchor so procedural planting stays fixed.
  const memoryAnchor=latLonToLocal(43.652846,-79.4653253,origin);
  const marker=nearestOnPath(memoryAnchor,features,f=>pedestrianPath(f)&&f.osmId===174188399);
  const memory=marker.dist<5&&canWalk(...marker.point)?marker.point:spawn;
  return {...data,spawn,memory,label:'North High Park · © OpenStreetMap contributors'};
}

// Downloads go through the versioned, retrying fetcher; `report` receives the
// size of each finished file, never a guess.
async function readGeography(path,report){
  const bytes=await assets.load(path);
  report(bytes.byteLength);
  mark('map:parse',`${path} ${(bytes.byteLength/1048576).toFixed(1)} MB`);
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Real Toronto scene: Bloor St W, High Park Ave and the station (docs/specs/0015).
export async function loadTorontoCity(onProgress=()=>{}){
  const [{prepareTorontoCity,TORONTO_CITY_DATA},{TORONTO_PARK_EDGE_DATA,validParkEdge},{torontoGround,TORONTO_TERRAIN_DATA},{createSurfaces}]=
    await Promise.all([import('./toronto-city.js'),import('./toronto-park-edge.js'),import('./toronto-ground.js'),import('./waterfront-geo.js')]);
  const report=bytes=>onProgress('Geographic data',bytes);
  const [data,edge,terrain]=await Promise.all([readGeography(TORONTO_CITY_DATA,report),
    // The park edge is scenery (spec 0016): without it the scene still works, just without the park's trees.
    readGeography(TORONTO_PARK_EDGE_DATA,report).catch(error=>{console.warn('Toronto: High Park edge unavailable.',error);return null;}),
    // Spec 0018: HRDEM ground; without it the scene falls back to flat ground.
    readGeography(TORONTO_TERRAIN_DATA,report).catch(error=>{console.warn('Toronto: terrain unavailable, flat ground.',error);return null;})]);
  const world=prepareTorontoCity(data);
  // Spec 0019: the map's streets are their own file; the skyline (distant towers) too. Both are
  // scenery for the map and the horizon: the scene works without them.
  // Spec 0043: the CN Tower district's landmarks (OSM geometry for their models and collision).
  const [overview,skyline,landmarks,landSpans,signalFile]=await Promise.all([
    data.overview?.file?readGeography(data.overview.file,report).catch(error=>{console.warn('Toronto: map streets unavailable.',error);return null;}):null,
    data.corridor?readGeography('data/toronto-skyline.json',report).catch(error=>{console.warn('Toronto: skyline unavailable.',error);return null;}):null,
    data.corridor?readGeography('data/toronto-landmarks.json',report).catch(error=>{console.warn('Toronto: landmarks unavailable.',error);return null;}):null,
    data.overview?.file?readGeography('data/toronto-land-spans.json',report).catch(error=>{console.warn('Toronto: bridge decks unavailable.',error);return null;}):null, // spec 0134
    data.overview?.file?readGeography('data/toronto-signals.json',report).catch(error=>{console.warn('Toronto: traffic lights unavailable.',error);return null;}):null]); // spec 0196
  if(landmarks?.origin?.lat===world.origin.lat&&landmarks.origin.lon===world.origin.lon)world.city.landmarks=landmarks;
  if(data.overview?.file)world.city.overview=overview?.roads?{roads:overview.roads,drives:overview.drives??[],crossDrives:overview.crossDrives??[],bloorDrives:overview.bloorDrives??[],yongeDrives:overview.yongeDrives??[]}:{roads:[],drives:[],crossDrives:[],bloorDrives:[],yongeDrives:[]}; // specs 0096, 0109 and 0115: the carriageways cars drive on
  // Spec 0196: the traffic lights of the whole map; their main street is worked out from the overview streets the first time a light is read.
  if(signalFile?.signals?.length)installSignals(signalFile.signals,{roadsNear:(x,z,r)=>world.city.overview?.roads?.length?roadsAround(roadIndexOf(world.city.overview.roads),x,z,r):[]});
  if(skyline?.origin?.lat===world.origin.lat&&skyline.origin.lon===world.origin.lon)world.city.skyline=skyline;
  // Spec 0019: the crop covers the whole V4 corridor (`terrainBox`), not only the 0018 context.
  // Spec 0114: what the lookout of Riverdale Park sees (scenery: without it the area is still there, in daylight).
  const riverdale=data.corridor?await readGeography('data/toronto-riverdale.json',report).catch(error=>{console.warn('Toronto: Riverdale view unavailable.',error);return null;}):null;
  if(riverdale?.origin?.lat===world.origin.lat&&riverdale.origin.lon===world.origin.lon)world.city.riverdale=riverdale;
  // Spec 0072: the waterfront (shore, decks, parks). Without it the scene has no lake.
  const waterfront=data.waterfront?.file?await readGeography(data.waterfront.file,report).catch(error=>{console.warn('Toronto: waterfront unavailable.',error);return null;}):null;
  const valid=waterfront?.origin?.lat===world.origin.lat&&waterfront.origin.lon===world.origin.lon&&waterfront.water?.length>3;
  try{world.city.ground=torontoGround(terrain,world.city.terrainBox??world.city.context,{underpasses:data.underpasses??[],cutWalls:data.cutWalls??[],water:valid?waterfront:null,landSpans:landSpans?.spans??[],roads:data.overview?.file?(overview?.roads??[]).filter(r=>!r.walk):[]});}
  catch(error){console.warn('Toronto: invalid terrain, flat ground.',error);world.city.ground=null;}
  if(valid&&world.city.ground){
    world.city.waterfront=waterfront;
    world.city.waterSurfaces=createSurfaces(waterfront,world.city.ground.at,world.city.ground.water);
  }
  // Spec 0099: St Clair's streetcar line (its axis, tracks and platforms), laid on this ground.
  if(data.corridor){
    const {createLine,TORONTO_STREETCAR_DATA,TORONTO_SPADINA_DATA}=await import('./streetcar-line.js');
    const [file,spadina]=await Promise.all([TORONTO_STREETCAR_DATA,TORONTO_SPADINA_DATA].map(path=>readGeography(path,report).catch(error=>{console.warn('Toronto: streetcar line unavailable.',error);return null;})));
    const ground=world.city.ground;
    const height=ground?(x,z)=>ground.at(x,z):undefined;
    if(file)world.city.streetcar=createLine(file,height);
    // Spec 0138: the 510 on Spadina Ave, a line of its own; `streetcarLines` are all of them.
    if(spadina)world.city.spadina=createLine(spadina,height);
    world.city.streetcarLines=[world.city.streetcar,world.city.spadina].filter(Boolean);
  }
  if(validParkEdge(edge)&&edge.origin.lat===world.origin.lat&&edge.origin.lon===world.origin.lon)world.city.parkEdge=edge;
  return world;
}

export async function loadWorld(onProgress=()=>{}){
  if(globalThis.location && new URLSearchParams(location.search).get('map')==='demo')
    return {...makeDemoWorld(),fallbackReason:'Demo requested in the URL.'};
  const expanded=Boolean(globalThis.location)&&parkIsExpanded(); // spec 0208: the expanded park is the default; `?park=basic` opens the north snapshot
  if(expanded){
    let received=0;
    const report=bytes=>onProgress('Geographic data',received+=bytes);
    const [data,terrainData]=await Promise.all([readGeography('data/high-park-expanded.osm.json',report),readGeography('data/high-park-terrain.json',report)]);
    const world=prepareHighParkMap(data);
    if(world.dataset!=='high-park-expanded')throw new Error('Invalid expanded extract.');
    const flags=new URLSearchParams(location.search);
    const entranceEnabled=flags.get('entrance')!=='legacy';
    const streamingEager=import.meta.env?.DEV&&flags.get('streaming')==='eager';
    // Development A/B switch: ?precompile=off mounts streamed sectors without parallel shader compilation.
    const sectorPrecompile=!(import.meta.env?.DEV&&flags.get('precompile')==='off');
    return {...world,steppedGrounding:!(import.meta.env?.DEV&&flags.get('grounding')==='v1'),legacyGrounding:import.meta.env?.DEV&&flags.get('grounding')==='legacy',entranceEnabled,sectorPrecompile,cherryEnabled:!(import.meta.env?.DEV&&flags.get('cherry')==='legacy'),streamingEager,terrain:createTerrain(terrainData,world.bbox,world.bboxWgs84),terrainData,
      label:'Expanded High Park · geographic preview'};
  }
  try {
    return prepareHighParkMap(await readGeography(snapshotPath,bytes=>onProgress('Geographic data',bytes)));
  }catch(error){
    console.info('Toronto Live: the High Park demo was loaded as a fallback.',error.message);
    return {...makeDemoWorld(),fallbackReason:error.message};
  }
}

// Spec 0131: Woodbine Beach and its boardwalk, an OSM snapshot of its own (tools/import_woodbine_beach.py).
export function prepareWoodbineBeach(data){
  const {origin,bbox,features}=data;
  if(data.version!==2||data.mode!=='osm'||data.dataset!=='woodbine-beach'||!data.sourceUrl?.startsWith('https://api.openstreetmap.org/api/0.6/map.json?')||
    !/^[0-9a-f]{64}$/.test(data.sourceSha256)||![origin?.lat,origin?.lon].every(Number.isFinite)||bbox?.length!==4||!bbox.every(Number.isFinite)||
    !Array.isArray(features)||!features.some(f=>f.kind==='water')||!features.some(f=>f.kind==='sand')||
    !features.every(f=>Number.isSafeInteger(f.osmId)&&f.points?.length>=2&&f.points.every(p=>p.length===2&&p.every(Number.isFinite))))
    throw new Error('Woodbine Beach data missing or invalid.');
  return {...data,environment:'woodbine-beach',vegetation:false,label:'Woodbine Beach · © OpenStreetMap contributors'};
}
export async function loadWoodbineBeach(onProgress=()=>{}){
  return prepareWoodbineBeach(await readGeography('data/woodbine-beach.osm.json',bytes=>onProgress('Geographic data',bytes)));
}
