import {walkGraph,stitchWalks} from './toronto-walk-graph.js';
import {ttcRoute,TTC_NAMES} from './ttc-network.js';
import {BLOCKED_OVERVIEW,BLOCKED_WAYS} from './nav-blocked.js';

// Route only through the built pedestrian network. Station joins are short
// sidewalk approaches, never jumps between disconnected districts.
export function createMapNavigation(world,stations){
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
  const graph=walkGraph({features:[...features,...stitchWalks(features)]});
  const walk=(from,to)=>graph.nodes?graph.route(from,to,{maxJoin:32}):null;
  const distance=route=>Math.round(route.length);
  return {
    plan(position,target){
      const direct=walk(position,target.destination);
      if(direct)return {points:direct.points,steps:[`Walk ${distance(direct)} m to ${target.name}.`]};
      const ready=stations.filter(s=>s.ready);
      const departures=ready.map(station=>({station,walk:walk(position,station.destination)}))
        .filter(s=>s.walk).sort((a,b)=>a.walk.length-b.walk.length);
      const arrivals=ready.map(station=>({station,walk:walk(station.destination,target.destination)})).filter(s=>s.walk);
      for(const departure of departures){
        const options=arrivals.map(arrival=>({arrival,legs:ttcRoute(departure.station.id,arrival.station.id)}))
          .filter(o=>o.legs?.length).sort((a,b)=>a.arrival.walk.length-b.arrival.walk.length);
        if(!options.length)continue;
        const {arrival,legs}=options[0];
        return {points:departure.walk.points,steps:[
          `Walk ${distance(departure.walk)} m to ${departure.station.name} station.`,
          ...legs.map((leg,i)=>`${i?'Transfer to':'Take'} Line ${leg.line} from ${TTC_NAMES[leg.from]} to ${TTC_NAMES[leg.to]}.`),
          `Exit at ${arrival.station.name} station.`,
          `Walk ${distance(arrival.walk)} m to ${target.name}.`,
        ]};
      }
      return {points:null,steps:['A connected walking or subway route is not available for this destination.']};
    },
  };
}
