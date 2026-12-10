import {assets} from './asset-fetch.js';
import {makeDemoWorld} from './demo-world.js';
import {latLonToLocal,nearestOnPath} from './geo.js';
import {createWalkTest} from './movement.js';
import {createTerrain} from './high-park-terrain.js';
import {HIGH_PARK_GATE} from './regions.js';
import {mergeStationCorridor} from './station-corridor.js';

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
    throw new Error('Snapshot OSM ausente, inválido ou sem proveniência.');
  }
  const spawn=latLonToLocal(HIGH_PARK_GATE.lat,HIGH_PARK_GATE.lon,origin);
  const canWalk=createWalkTest(features,bbox);
  if(!canWalk(...spawn)||nearestOnPath(spawn,features,pedestrianPath).dist>.10)
    throw new Error('A chegada não coincide com uma calçada caminhável do recorte.');
  // Keep the legacy vegetation clearance anchor so procedural planting stays fixed.
  const memoryAnchor=latLonToLocal(43.652846,-79.4653253,origin);
  const marker=nearestOnPath(memoryAnchor,features,f=>pedestrianPath(f)&&f.osmId===174188399);
  const memory=marker.dist<5&&canWalk(...marker.point)?marker.point:spawn;
  return {...data,spawn,memory,label:'High Park norte · © OpenStreetMap contributors'};
}

// Downloads go through the versioned, retrying fetcher; `report` receives the
// size of each finished file, never a guess.
async function readGeography(path,report){
  const bytes=await assets.load(path);
  report(bytes.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function loadWorld(onProgress=()=>{}){
  if(globalThis.location && new URLSearchParams(location.search).get('map')==='demo')
    return {...makeDemoWorld(),fallbackReason:'DEMO solicitado por URL.'};
  const expanded=globalThis.location&&new URLSearchParams(location.search).get('park')==='expanded';
  if(expanded){
    let received=0;
    const report=bytes=>onProgress('Dados geográficos',received+=bytes);
    const [data,terrainData,corridor,corridorTerrain]=await Promise.all(['data/high-park-expanded.osm.json','data/high-park-terrain.json',
      'data/high-park-station.osm.json','data/high-park-station-terrain.json'].map(path=>readGeography(path,report)));
    const world=prepareHighParkMap(data);
    if(world.dataset!=='high-park-expanded')throw new Error('Recorte ampliado inválido.');
    const flags=new URLSearchParams(location.search);
    const entranceEnabled=flags.get('entrance')!=='legacy';
    const streamingEager=import.meta.env?.DEV&&flags.get('streaming')==='eager';
    // Development A/B switch: ?precompile=off mounts streamed sectors without parallel shader compilation.
    const sectorPrecompile=!(import.meta.env?.DEV&&flags.get('precompile')==='off');
    // High Park → station corridor (docs/specs/0015): same origin, sister terrain grid.
    const park={...world,terrain:createTerrain(terrainData,world.bbox,world.bboxWgs84)};
    const connected=mergeStationCorridor(park,corridor,corridorTerrain);
    return {...connected,steppedGrounding:!(import.meta.env?.DEV&&flags.get('grounding')==='v1'),legacyGrounding:import.meta.env?.DEV&&flags.get('grounding')==='legacy',entranceEnabled,sectorPrecompile,cherryEnabled:!(import.meta.env?.DEV&&flags.get('cherry')==='legacy'),streamingEager,terrainData,
      label:'High Park ampliado e corredor até a estação · prévia geográfica'};
  }
  try {
    return prepareHighParkMap(await readGeography(snapshotPath,bytes=>onProgress('Dados geográficos',bytes)));
  }catch(error){
    console.info('Toronto Live: High Park DEMO foi carregado como fallback.',error.message);
    return {...makeDemoWorld(),fallbackReason:error.message};
  }
}
