import {walkGraph,stitchWalks} from './toronto-walk-graph.js';
import {ttcRoute,TTC_NAMES} from './ttc-network.js';
import {BLOCKED_OVERVIEW,BLOCKED_WAYS} from './nav-blocked.js';
import {ROUTE_TUNING} from './route-tuning.js';
import {ROUTE_LINKS} from './route-links.js';

// Route only through the built pedestrian network. Station joins are short
// sidewalk approaches, never jumps between disconnected districts.
// Spec 0199: the subway comes first. A place that is not close is reached through the nearest stations (walk to a station, ride, walk from the
// station); the whole walk is for places that are close or where the subway does not help (`ROUTE_TUNING`).
// The places on the Toronto Islands (arrival ids) and the island each is on.
export const ISLAND_PLACES=Object.freeze({
  'centre-island-dock':'Centre Island','centreville-ferris-wheel':'Centre Island','centreville-carousel':'Centre Island','centreville-coaster':'Centre Island',
  'centreville-maze':'Centre Island','far-enough-farm':'Centre Island','franklin-garden':'Centre Island','centre-island-beach':'Centre Island',
  'hanlans-point-dock':"Hanlan's Point",'hanlans-point-statue':"Hanlan's Point",'hanlans-point-beach':"Hanlan's Point",'gibraltar-point-lighthouse':"Hanlan's Point",
  'wards-island-dock':"Ward's Island",'wards-island-community':"Ward's Island",'wards-island-beach':"Ward's Island",
});
// The Toronto Islands are reached by ferry from the Jack Layton Ferry Terminal: `ferry` is {terminal:{name,destination},islands:{placeId:'Centre Island'}}.
export function createMapNavigation(world,stations,tuning=ROUTE_TUNING,ferry=null){
  const sectors=world.city?.sectors??[];
  const playable=(x,z)=>world.bbox[0]<=x&&x<=world.bbox[2]&&world.bbox[1]<=z&&z<=world.bbox[3]||
    sectors.some(s=>s.status==='playable'&&x>=s.bounds[0]&&x<=s.bounds[2]&&z>=s.bounds[1]&&z<=s.bounds[3]);
  // Spec 0183: segments of walks that run through a building (tools/build-nav-blocked.mjs) are never part of a route: the buildings are solid.
  const KEY=4096;
  const roads=[...world.features.filter(f=>f.kind==='path').map(f=>({...f,blocked:BLOCKED_WAYS,id:f.osmId})),
    ...(world.city?.overview?.roads??[]).flatMap((r,i)=>r.walk?[{kind:'path',tags:{highway:r.highway,layer:r.layer},points:r.points,blocked:BLOCKED_OVERVIEW,id:i}]:[])];
  const features=roads.flatMap(road=>road.points.slice(1).flatMap((b,i)=>{
    const a=road.points[i];
    if(road.id!==undefined&&road.blocked.has(road.id*KEY+i))return [];
    return playable((a[0]+b[0])/2,(a[1]+b[1])/2)?[{...road,points:[a,b]}]:[];
  }));
  const links=ROUTE_LINKS.map(link=>({kind:'path',tags:{highway:'footway'},points:link.points,osmId:'link:'+link.id}));
  const graph=walkGraph({features:[...features,...links,...stitchWalks([...features,...links])]});
  const walk=(from,to)=>graph.nodes?graph.route(from,to,{maxJoin:tuning.maxJoinMetres}):null;
  const distance=route=>Math.round(route.length);
  const ready=stations.filter(s=>s.ready&&s.destination);
  const nearestStations=(point,count)=>ready.map(station=>({station,gap:Math.hypot(station.destination[0]-point[0],station.destination[1]-point[1])}))
    .sort((a,b)=>a.gap-b.gap).slice(0,count).map(s=>s.station);
  const stops=legs=>legs.reduce((n,leg)=>n+leg.stops.length-1,0);
  // The best subway trip from `position` to `destination`: walk to a station, ride, walk on. Cost in metres of walking (`ROUTE_TUNING`).
  function metroTrip(position,destination){
    const departures=nearestStations(position,tuning.stationChoices).map(station=>({station,walk:walk(position,station.destination)})).filter(s=>s.walk);
    const arrivals=nearestStations(destination,tuning.stationChoices).map(station=>({station,walk:walk(station.destination,destination)})).filter(s=>s.walk);
    let best=null;
    for(const departure of departures)for(const arrival of arrivals){
      if(departure.station.id===arrival.station.id)continue;
      const legs=ttcRoute(departure.station.id,arrival.station.id);
      if(!legs?.length)continue;
      const cost=departure.walk.length+arrival.walk.length+tuning.metroBoardMetres+stops(legs)*tuning.metroStopMetres+(legs.length-1)*tuning.metroChangeMetres;
      if(!best||cost<best.cost)best={cost,departure,arrival,legs};
    }
    return best;
  }
  const describe=(trip,name)=>({points:trip.departure.walk.points,mode:'metro',after:trip.arrival.walk.points,metro:{from:trip.departure.station.id,to:trip.arrival.station.id,legs:trip.legs},steps:[
    `Walk ${distance(trip.departure.walk)} m to ${trip.departure.station.name} station.`,
    ...trip.legs.map((leg,i)=>`${i?'Transfer to':'Take'} Line ${leg.line} from ${TTC_NAMES[leg.from]} to ${TTC_NAMES[leg.to]} (${leg.stops.length-1} ${leg.stops.length===2?'stop':'stops'}).`),
    `Exit at ${trip.arrival.station.name} station.`,
    `Walk ${distance(trip.arrival.walk)} m to ${name}.`,
  ]});
  const planner={
    // `walkOnly`: the route is on foot whatever its length (to a station, for example).
    plan(position,target){
      const direct=walk(position,target.destination);
      const onFoot=()=>({points:direct.points,mode:'walk',steps:[`Walk ${distance(direct)} m to ${target.name}.`]});
      if(direct&&(target.walkOnly||direct.length<=tuning.walkOnlyMetres))return onFoot();
      const trip=metroTrip(position,target.destination);
      if(trip&&(!direct||trip.cost<=direct.length*tuning.metroMustBe))return describe(trip,target.name);
      if(direct)return onFoot();
      // An island place: on foot to the ferry terminal (or by subway to the station nearest it), then the ferry, then the island walk.
      const island=ferry?.islands?.[target.id];
      if(island){
        const there=planner.plan(position,{name:ferry.terminal.name,destination:ferry.terminal.destination});
        if(there.points)return {...there,island:true,steps:[...there.steps,`Buy a ticket and take the ferry to ${island}.`,`Then walk to ${target.name}.`]};
      }
      return {points:null,steps:['A connected walking or subway route is not available for this destination.']};
    },
    // The station with the shortest walk from `position` (the ones nearest in a straight line are tried).
    nearestStation(position){
      const found=nearestStations(position,tuning.stationChoices).map(station=>({station,walk:walk(position,station.destination)}))
        .filter(s=>s.walk).sort((a,b)=>a.walk.length-b.walk.length)[0];
      return found?{station:found.station,distance:distance(found.walk)}:null;
    },
  };
  return planner;
}
