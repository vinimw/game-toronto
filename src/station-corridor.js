import {createTerrain} from './high-park-terrain.js';
import {nearSegment} from './geo.js';

// High Park → High Park Station corridor (docs/specs/0015). One coordinate frame:
// the corridor snapshot shares the expanded snapshot's origin; its terrain is a
// sister grid on the same columns and steps, stacked north of the main grid.

// OSM node 10949282305: railway=subway_entrance, name="High Park Avenue".
export const stationEntrance={osmId:10949282305,lat:43.6539281,lon:-79.4666493};
// OSM 663018121 (layer=1): covered bus platform strip + west head-house; 663018120: east body.
export const stationWays={building:663018121,east:663018120,platform:255411155};
// Vertices of 663018121 that bound the enclosed head-house (west block). The
// remaining strip is the open canopy over the outdoor bus platform.
const headHouseVertices=[[-131.6,-172.3],[-130.1,-167.7],[-154.8,-159.7],[-157.6,-168.6],[-133.2,-176.5]];
// Walk the player takes, as OSM ways in order (verified against the TTC page:
// 62 m north on the west sidewalk of High Park Ave, then west along the bus platform).
export const corridorRoute=[
  {osmId:1507795250,reverse:true,label:'Calçada da Colborne Lodge Dr (portal norte)'},
  {osmId:719506065,reverse:true,label:'Travessia sinalizada da Bloor St W (perna oeste)'},
  {osmId:1447849675,reverse:true,label:'Calçada oeste da High Park Ave'},
  {osmId:255411155,label:'Plataforma externa de ônibus'},
];
// The playable city stays inside this box (local metres): the crossing and the
// station block. Everything else north of Bloor is context, outside the area.
export const cityArea=[-200,-312,62,-100];
export const arrivalRadius=3.2;
// The OSM sidewalk 1507795250 runs 0.3 m from the centre of the gate's second
// masonry pier (north-entrance art, spec 0006, placed from a photograph). The
// walk goes through the pedestrian opening between piers 0 and 1 instead
// (3.3 m clear), 1.6 m west of the mapped line. The walk crosses it square to
// the gate axis (yaw .24), 2 m either side of the opening's centre.
export const gatePassage=[-24.57,-116.97];
const gateCrossing=[[-24.1,-115.0],gatePassage,[-25.05,-118.9]];

const close=(a,b,d=.6)=>Math.hypot(a[0]-b[0],a[1]-b[1])<d;

export function validCorridorData(data,main){
  return data?.version===2&&data.mode==='osm'&&data.dataset==='high-park-station'&&
    data.origin?.lat===main.origin.lat&&data.origin?.lon===main.origin.lon&&
    data.sourceUrl?.startsWith('https://api.openstreetmap.org/api/0.6/map.json?')&&/^[0-9a-f]{64}$/.test(data.sourceSha256??'')&&
    Array.isArray(data.features)&&data.features.every(f=>f.osmType==='way'&&Number.isSafeInteger(f.osmId)&&f.points?.length>=2&&
      f.points.every(p=>p.length===2&&p.every(Number.isFinite)))&&Array.isArray(data.points)&&
    data.bbox?.length===4&&Math.abs(data.bbox[3]-main.bbox[1])<.02;
}

// Sister terrain: `at` reads the corridor grid north of the main grid's edge.
export function composeTerrain(main,extension,bbox){
  const [west,north,east,south]=bbox;
  return {...main,extension,extensionBounds:bbox,
    at(x,z){return z<south&&z>=north-1&&x>=west&&x<=east?extension.at(x,z):main.at(x,z);}};
}

function headHouseFeature(feature){
  const points=headHouseVertices.map(vertex=>feature.points.find(point=>close(point,vertex))??vertex);
  return {...feature,points:[...points,points[0]],part:1,visual:'station',stationPart:'head-house'};
}

export function mergeStationCorridor(world,data,terrainData){
  if(!validCorridorData(data,world))throw new Error('Recorte do corredor da estação inválido.');
  const extension=createTerrain(terrainData,data.bbox,data.bboxWgs84);
  const replacements=new Map(data.features.filter(f=>f.replacesClipped).map(f=>[f.osmId,f]));
  let canopy=null;
  const features=world.features.map(feature=>{
    if(feature.kind!=='building')return feature;
    if(feature.osmId===stationWays.building){
      canopy={...feature,kind:'canopy',visual:'station',stationPart:'canopy'};
      return headHouseFeature(feature);
    }
    if(feature.osmId===stationWays.east)return {...feature,visual:'station',stationPart:'east-body'};
    const full=replacements.get(feature.osmId);
    if(!full)return feature;
    replacements.delete(feature.osmId);
    return {...feature,points:full.points,part:1,completedBy:'high-park-station'};
  });
  const known=new Set(world.features.filter(f=>f.kind==='building').map(f=>f.osmId));
  for(const feature of data.features){
    if(feature.kind==='building'&&known.has(feature.osmId))continue;
    features.push({...feature,region:'city'});
  }
  if(canopy)features.push(canopy);
  const [x,z]=entrancePosition(data);
  const platform=features.find(f=>f.osmId===stationWays.platform&&f.kind==='path');
  // Destination: on the mapped platform, 2.2 m east of the door, facing west.
  const destination=platform?pointAlong(platform.points,[x,z],2.2):[x+2.1,z-.6];
  const city={dataset:data.dataset,bbox:data.bbox,bboxWgs84:data.bboxWgs84,area:cityArea,points:data.points,
    sourceSha256:data.sourceSha256,extractedAt:data.extractedAt,
    station:{name:'High Park Station',line:'TTC Linha 2 Bloor–Danforth',entrance:{...stationEntrance,position:[x,z]},
      destination,arrivalRadius,heading:Math.atan2(x-destination[0],z-destination[1])}};
  return {...world,features,city,
    barriers:[...(world.barriers??[]),...(data.barriers??[]).map(b=>({...b,region:'city'}))],
    terrain:composeTerrain(world.terrain,extension,data.bbox),corridorTerrainData:terrainData};
}

export function entrancePosition(data){
  const node=data.points.find(point=>point.osmId===stationEntrance.osmId);
  if(!node)throw new Error('Entrada High Park Avenue ausente no recorte do corredor.');
  return [node.x,node.z];
}

function pointAlong(points,from,distance){
  const start=points.findIndex(point=>close(point,from,1));
  const ordered=start===points.length-1?[...points].reverse():points;
  let left=distance;
  for(let i=1;i<ordered.length;i++){
    const [ax,az]=ordered[i-1],[bx,bz]=ordered[i],length=Math.hypot(bx-ax,bz-az);
    if(length>=left)return [ax+(bx-ax)*left/length,az+(bz-az)*left/length];
    left-=length;
  }
  return ordered.at(-1);
}

// Walkable region: the park box plus the corridor column (shares the park's north edge).
export function walkableAreas(world){
  if(!world.city)return null;
  const [w,n,e]=world.city.bbox;
  return [world.bbox,[w,n,e,world.bbox[3]]];
}

export function inCity([x,z],world){
  const [w,n,e,s]=world.city?.area??cityArea;
  return x>=w&&x<=e&&z>=n&&z<=s;
}

// Urban ground: inside the corridor area and north of Bloor St W. The mapped
// Bloor centreline here is nearly straight: z ≈ -131.5 - 0.3 (x + 20.6) (local metres).
export const bloorZ=x=>-131.5-.3*(x+20.6);
export function isUrban([x,z],margin=7){
  const [w,n,e,s]=cityArea;
  return x>=w&&x<=e&&z>=n&&z<=s&&z<bloorZ(x)-margin;
}

// Ordered polyline of the corridor walk, for tests, the map and review tools.
export function corridorPolyline(world){
  const line=[];
  for(const {osmId,reverse} of corridorRoute){
    const way=world.features.find(f=>f.osmId===osmId&&f.kind==='path');
    if(!way)return null;
    let points=reverse?[...way.points].reverse():way.points;
    if(osmId===1507795250)points=[...points.slice(0,-1).filter(([,z])=>z>-114.5),...gateCrossing,points.at(-1)];
    for(const point of points)if(!line.length||!close(point,line.at(-1),.05))line.push(point);
  }
  return line;
}

export function distanceToRoute(point,line){
  let best=Infinity;
  for(let i=1;i<line.length;i++)best=Math.min(best,nearSegment(point,line[i-1],line[i]));
  return best;
}
