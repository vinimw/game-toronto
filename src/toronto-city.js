import {inventorySidewalks} from './toronto-sidewalks.js';
import {TTC_STATIONS,ttcStationPlans} from './toronto-stations.js';
import {nearSegment} from './geo.js';

// Real Toronto scene (docs/specs/0015, revision "cena Toronto"): Bloor St W at the
// High Park gate, High Park Ave and the High Park Station exterior, from one OSM
// snapshot in the same local frame as the park (same origin), so the shared
// portal at the gate sits at the same coordinates in both scenes.

export const TORONTO_CITY_DATA='data/toronto-city.osm.json';
const ORIGIN={lat:43.65235,lon:-79.465};
// OSM node 10949282305: railway=subway_entrance, name="High Park Avenue".
export const stationEntrance={osmId:10949282305,lat:43.6539281,lon:-79.4666493};
// OSM 663018121 (layer=1): covered bus platform strip + west head-house; 663018120: east body.
export const stationWays={building:663018121,east:663018120,platform:255411155};
// Vertices of 663018121 that bound the enclosed head-house (west block). The
// remaining strip is the open canopy over the outdoor bus platform.
const headHouseVertices=[[-131.6,-172.3],[-130.1,-167.7],[-154.8,-159.7],[-157.6,-168.6],[-133.2,-176.5]];
// Walk from the park's main gate to the station, as OSM ways in order (verified
// against the TTC page: 62 m north on the west sidewalk of High Park Ave, then
// west along the bus platform).
export const corridorRoute=[
  {osmId:1507795250,reverse:true,label:'Calçada do portão principal do High Park'},
  {osmId:719506065,reverse:true,label:'Travessia sinalizada da Bloor St W (perna oeste)'},
  {osmId:1447849675,reverse:true,label:'Calçada oeste da High Park Ave'},
  {osmId:255411155,label:'Plataforma externa de ônibus'},
];
// Street finish (kerbs, crosswalks, signals, lamps) covers the gate, the Bloor
// crossing and the station block.
// Spec 0018: the street finish covers the whole playable box (was [-200,-312,62,-95]).
export const cityArea=[-200,-312,62,-95];
export const arrivalRadius=3.2;
// The OSM sidewalk 1507795250 runs 0.3 m from the centre of the gate's second
// masonry pier (north-entrance art, spec 0006, placed from a photograph). The
// walk goes through the pedestrian opening between piers 0 and 1 instead
// (3.3 m clear), 1.6 m west of the mapped line, square to the gate axis (yaw .24).
export const gatePassage=[-24.57,-116.97];
const gateCrossing=[[-24.1,-115.0],gatePassage,[-25.05,-118.9]];

const close=(a,b,d=.6)=>Math.hypot(a[0]-b[0],a[1]-b[1])<d;

export function validTorontoData(data){
  return data?.version===2&&data.mode==='osm'&&data.dataset==='toronto-city'&&
    data.origin?.lat===ORIGIN.lat&&data.origin?.lon===ORIGIN.lon&&
    data.sourceUrl?.startsWith('https://api.openstreetmap.org/api/0.6/map.json?')&&/^[0-9a-f]{64}$/.test(data.sourceSha256??'')&&
    Array.isArray(data.features)&&data.features.every(f=>f.osmType==='way'&&Number.isSafeInteger(f.osmId)&&f.points?.length>=2&&
      f.points.every(p=>p.length===2&&p.every(Number.isFinite)))&&Array.isArray(data.points)&&data.bbox?.length===4;
}

function headHouseFeature(feature){
  const points=headHouseVertices.map(vertex=>feature.points.find(point=>close(point,vertex))??vertex);
  return {...feature,points:[...points,points[0]],part:1,visual:'station',stationPart:'head-house'};
}

export function entrancePosition(data){
  const node=data.points.find(point=>point.osmId===stationEntrance.osmId);
  if(!node)throw new Error('Entrada High Park Avenue ausente no recorte de Toronto.');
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

// The scene's world: real OSM geometry on flat ground (the HRDEM varies less than
// 0.7 m along the walk), the station split into head-house, canopy and east body.
const TTC_BY_BUILDING=new Map(TTC_STATIONS.map(station=>[station.building,station]));
export function prepareTorontoCity(data){
  if(!validTorontoData(data))throw new Error('Recorte de Toronto inválido.');
  const features=[];
  for(const feature of data.features){
    if(feature.kind==='building'&&feature.osmId===stationWays.building){
      features.push(headHouseFeature(feature),{...feature,kind:'canopy',visual:'station',stationPart:'canopy'});
    }else if(feature.kind==='building'&&feature.osmId===stationWays.east){
      features.push({...feature,visual:'station',stationPart:'east-body'});
    }else if(feature.kind==='building'&&TTC_BY_BUILDING.has(feature.osmId)){
      // Spec 0018: Keele is a deck over Keele St (not solid at street level); Dundas West a building.
      const station=TTC_BY_BUILDING.get(feature.osmId);
      features.push(station.kind==='deck'?{...feature,kind:'canopy',visual:'ttc-station',stationId:station.id,stationPart:'deck',minHeight:5.6,height:10.2}
        :{...feature,visual:'ttc-station',stationId:station.id,stationPart:'body'});
    }else features.push(feature);
  }
  const [x,z]=entrancePosition(data);
  const platform=features.find(f=>f.osmId===stationWays.platform&&f.kind==='path');
  // Destination: on the mapped platform, 2.2 m east of the door, facing west.
  const destination=platform?pointAlong(platform.points,[x,z],2.2):[x+2.1,z-.6];
  const world={
    version:2,mode:'osm',dataset:'toronto-city',origin:data.origin,bbox:data.bbox,bboxWgs84:data.bboxWgs84,
    source:data.source,license:data.license,sourceUrl:data.sourceUrl,sourceSha256:data.sourceSha256,extractedAt:data.extractedAt,
    vegetation:false,memory:null,features,barriers:data.barriers??[],environment:'toronto-city',
    label:'Toronto · Bloor St W e estação High Park · OpenStreetMap',
    city:{dataset:data.dataset,bbox:data.bbox,terrainBox:data.terrainBox??null,corridor:data.corridor??null,corridorStations:data.corridorStations??[],underpasses:data.underpasses??[],area:data.sectors?data.bbox:cityArea,sectors:data.sectors??[],sectorSize:data.sectorSize??200,overview:data.overview??null,streetTrees:data.streetTrees??[],points:data.points,buildingParts:data.buildingParts??[],context:data.context??null,sourceSha256:data.sourceSha256,extractedAt:data.extractedAt,
      station:{name:'High Park Station',line:'TTC Linha 2 Bloor–Danforth',entrance:{...stationEntrance,position:[x,z]},
        destination,arrivalRadius,heading:Math.atan2(x-destination[0],z-destination[1])}},
  };
  // Spec 0018: Keele and Dundas West, arrival points outside their real doors.
  world.city.ttcStations=ttcStationPlans(world).map(({id,name,address,entrance,destination,heading})=>({id,name,address,entrance,destination,heading,arrivalRadius:4}));
  // Spec 0018: sidewalks a street should have (OSM tags, then the City inventory) where none is mapped.
  const sidewalks=inventorySidewalks(world);
  world.features.push(...sidewalks.features);
  world.city.sidewalks={...sidewalks.stats,inventory:data.sidewalkInventory??null};
  return world;
}

// Ordered polyline of the walk, for tests, the map and review tools.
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
