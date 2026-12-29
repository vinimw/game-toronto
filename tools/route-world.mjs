// Spec 0199: the world the game's route planner sees, built in Node from the same data files the game loads (no browser): the
// walkable features, the overview roads, the sectors, the metro stations and every place the game sends the player to.
import {readFileSync} from 'node:fs';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {createMapNavigation,ISLAND_PLACES} from '../src/map-navigation.js';
import {createLine} from '../src/streetcar-line.js';
import {islandWalks,ferryNavigationStops} from '../src/route-island.js';
import {transitServices} from '../src/route-transit.js';
import {ferryRegistry} from '../src/ferry.js';
import {metroRegistry} from '../src/metro.js';
import {torontoArrivals} from '../src/toronto-objectives.js';

const read=p=>JSON.parse(readFileSync(new URL('../public/data/'+p,import.meta.url)));
export function loadRouteWorld(){
  const data=read('toronto-city.osm.json'),overview=read('toronto-overview.json');
  const world=prepareTorontoCity(data);
  const landmarks=read('toronto-landmarks.json');
  if(landmarks.origin.lat===world.origin.lat&&landmarks.origin.lon===world.origin.lon)world.city.landmarks=landmarks;
  world.city.overview={roads:overview.roads,drives:overview.drives??[],crossDrives:overview.crossDrives??[],bloorDrives:overview.bloorDrives??[],yongeDrives:overview.yongeDrives??[]};
  try{
    const riverdale=read('toronto-riverdale.json');
    if(riverdale.origin.lat===world.origin.lat&&riverdale.origin.lon===world.origin.lon)world.city.riverdale=riverdale;
    const waterfront=read('toronto-waterfront.json');
    if(waterfront.origin.lat===world.origin.lat&&waterfront.origin.lon===world.origin.lon)world.city.waterfront=waterfront;
  }catch{}
  const stations=metroRegistry(world.city);
  const arrivals=torontoArrivals(world.city);
  // What main.js posts to the planner worker.
  const planWorld={bbox:world.bbox,features:[...world.features.filter(f=>f.kind==='path'),...islandWalks(world.city.waterfront)],city:{sectors:world.city.sectors,overview:world.city.overview}};
  const lines=['toronto-streetcar.json','toronto-spadina.json'].map(f=>createLine(read(f))).filter(Boolean);
  const services=transitServices({streetcarLines:lines});
  const ferry={...ferryNavigationStops(ferryRegistry(world.city)),terminal:{name:'Jack Layton Ferry Terminal',destination:arrivals.find(a=>a.id==='jack-layton-ferry-terminal')?.destination},islands:ISLAND_PLACES,docks:['centre-island-dock','hanlans-point-dock','wards-island-dock'].map(id=>arrivals.find(a=>a.id===id)).filter(Boolean).map(a=>({name:a.full,destination:a.destination}))};
  return {world,planWorld,stations,arrivals,ferry,services,navigation:()=>createMapNavigation(planWorld,stations,undefined,ferry,services)};
}
