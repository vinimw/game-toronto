import * as THREE from 'three';
import {TTC_LINES,TTC_NAMES,ttcRoute,stationLines} from './ttc-network.js';
import {metroMapSvg,metroMapLegend} from './metro-map.js';
import {buildPortal} from './portal-arch.js';
import {insideAura} from './regions.js';

// Minimal TTC metro of the Toronto scene (docs/specs/0019, decision 6). One registry for every
// station this world builds — the 0015/0018 stations (High Park, Keele, Dundas West) and the 13
// V4 corridor stations — with its verified main entrance and the safe arrival outside it.
// - MetroPortal: a small bluish aura (the gate aura's material) on the sidewalk in front of the
//   main entrance of a station that is ready; touching it offers "Metrô".
// - Spec 0238: gameplay always offers every ready, connected station. The old Config discovery switch is removed.
//   Discovery information still colors the map; never offer a station this world does not build.
// - Travel stays in the same scene: the sectors around the arrival are built first, then she is
//   placed outside the destination's main entrance, facing it. No interiors, no other scene.

// Spec 0077 (V11): the Midtown stations cannot be reached on foot from the rest of the world (the areas are islands of
// playable sectors), so the "only stations reached on foot" setting never hides them.
// Spec 0131: Woodbine is a destination too, but it opens another region (Woodbine Beach), not a station of this one.
export const REGION_STATIONS=[{id:'woodbine-station',name:'Woodbine',lines:[2],ready:true,region:{id:'woodbine-beach',entry:'boardwalk'},source:'0131'}];
export const REMOTE_STATIONS=new Set(['eglinton-station','st-clair-west-station','sheppard-yonge-station','north-york-centre-station','broadview-station']);
// Spec 0083 (revisão 2): stations with a metro portal at every street entrance, not only the main one (St Patrick: the
// walk to Chinatown and Baldwin Village starts at any of its four corners). Each extra portal stands 2.4 m from its
// entrance toward the nearest car road (`toRoad`, tools/toronto_corridor.py); the trip still ends at the main exit.
export const PORTAL_AT_EVERY_ENTRANCE=new Set(['st-clair-west-station','st-patrick-station','sheppard-yonge-station','north-york-centre-station',
  // Spec 0119: downtown east of University Ave.
  'king-station','queen-station','dundas-station','college-station','wellesley-station','bloor-yonge-station','rosedale-station','bay-station','sherbourne-station','castle-frank-station']);
const extraPortals=s=>PORTAL_AT_EVERY_ENTRANCE.has(s.id)?s.entrances.filter(e=>!e.main&&e.toRoad).map(e=>({osmEntrance:e.osmId,name:e.name,
  entrance:e.position,destination:[Math.round((e.position[0]+e.toRoad[0]*2.4)*100)/100,Math.round((e.position[1]+e.toRoad[1]*2.4)*100)/100]})):[];

// The two street doors requested for Eglinton in spec 0082, in OSM order.
const EGLINTON_DOORS=[
  {id:392509132,outward:[-.0397,-.9992]},
  {id:13003549645,outward:[-.2568,-.9665]},
];

function eglintonDoors(station){
  return EGLINTON_DOORS.flatMap(({id,outward})=>{
    const door=station.entrances.find(e=>e.osmId===id);
    if(!door)return [];
    const entrance=door.position;
    return [{entrance,osmEntrance:id,toRoad:outward,
      destination:entrance.map((v,i)=>v+outward[i]*3.2),
      heading:Math.atan2(outward[0],outward[1])}];
  });
}

// Every portal of a station (spec 0083 Yonge: Eglinton's two doors; spec 0083: St Patrick's main exit, then its other
// entrances), or the station itself.
export const portalSites=station=>station.portals?.length
  ?station.portals.map(portal=>({...station,...portal}))
  :[station];

export function metroRegistry(city){
  if(!city)return [];
  const v2=[...(city.station?.destination?[{id:'high-park-station',...city.station}]:[]),...(city.ttcStations??[])];
  const out=[];
  for(const s of v2){
    const entrance=s.entrance?.position??s.entrance;
    if(!entrance||!s.destination)continue;
    out.push({id:s.id,name:TTC_NAMES[s.id]??s.name,lines:stationLines(s.id),entrance,destination:s.destination,heading:s.heading??0,ready:true,source:'0018'});
  }
  for(const s of city.corridorStations??[]){
    if(out.some(o=>o.id===s.id))continue;
    const main=s.entrances.find(e=>e.main);
    if(!main)continue;
    const own={entrance:main.position,destination:s.destination,heading:s.heading,toRoad:s.toRoad,osmEntrance:main.osmId};
    const extra=extraPortals(s);
    const doors=s.id==='eglinton-station'?eglintonDoors(s):extra.length?[own,...extra]:[];
    const entry=doors[0]??own;
    const sector=city.sectors?.find(x=>x.id===`toronto:${Math.floor(entry.destination[0]/200)}:${Math.floor(entry.destination[1]/200)}`);
    out.push({id:s.id,name:TTC_NAMES[s.id]??s.name,lines:stationLines(s.id),...entry,
      portals:doors,ready:sector?.status==='playable',source:'0019'});
  }
  return out;
}

// Search nearest first, on the entrance's exterior side. Require room for a step
// in every direction so that a nominally free point in a narrow gap is rejected.
export function findMetroExit(station,{sectorReady,canWalk,height,visible}){
  const [dx,dz]=station.destination,[ex,ez]=station.entrance;
  const aura=portalAura(station);
  for(let radius=0;radius<=8;radius+=.5){
    const samples=Math.max(1,Math.ceil(2*Math.PI*radius/.6));
    for(let i=0;i<samples;i++){
      const angle=2*Math.PI*i/samples;
      const x=dx+radius*Math.cos(angle),z=dz+radius*Math.sin(angle);
      if((x-ex)*(dx-ex)+(z-ez)*(dz-ez)<0||insideAura([x,z],aura))continue;
      if(!sectorReady(x,z)||!canWalk(x,z,1.35))continue;
      const y=height(x,z);
      if(Number.isFinite(y)&&visible(x,y,z))return [x,y,z];
    }
  }
  return null;
}

// The aura box on the walk in front of a main entrance (between it and the arrival point).
export function portalAura(station){
  const [ex,ez]=station.entrance,[dx,dz]=station.destination;
  const u=[dx-ex,dz-ez],l=Math.hypot(...u)||1;
  return {center:[ex+u[0]/l*1.1,ez+u[1]/l*1.1],yaw:Math.atan2(-u[1]/l,u[0]/l)+Math.PI/2,halfAlong:1.3,halfAcross:.7,height:2.6};
}
// The way out of the entrance toward the street (unit vector), which the portal's doorway faces (spec 0116).
export function portalFacing(station){
  const [ex,ez]=station.entrance,[dx,dz]=station.destination,l=Math.hypot(dx-ex,dz-ez)||1;
  return [(dx-ex)/l,(dz-ez)/l];
}
export function metroPortalAt(stations,position){
  for(const station of stations){
    if(!station.ready)continue;
    const sites=station.portals;
    if(sites?.length){
      const site=sites.find(p=>insideAura(position,portalAura(p)));
      if(site)return {...station,...site};
    }else if(insideAura(position,portalAura(station)))return station;
  }
  return null;
}

export function metroDestinations(stations,from,hasArrived,{requireDiscovery=false}={}){
  return stations.map(s=>({...s,current:s.id===from,discovered:hasArrived(s.id),
    available:s.id!==from&&s.ready&&(!requireDiscovery||hasArrived(s.id)||REMOTE_STATIONS.has(s.id)||Boolean(s.region))&&Boolean(ttcRoute(from,s.id))}));
}

export function routeText(from,to){
  const legs=ttcRoute(from,to);if(!legs)return '';
  return legs.map(l=>`Line ${l.line} to ${TTC_NAMES[l.to]??l.to}`).join(' · ');
}

// Spec 0180: stations in the network that the game has not built yet (no playable area). The tutorial map is opened at home, before the
// city exists, so it cannot ask the registry; every other station of the network is shown as open.
export const NOT_BUILT_YET=new Set(['summerhill-station','lawrence-station','york-mills-station']);
export const tutorialStations=()=>[...new Set(Object.values(TTC_LINES).flatMap(line=>line.stations))].filter(id=>!NOT_BUILT_YET.has(id)).map(id=>({id,ready:true}));

// The travel screen (spec 0111): the whole subway diagram, with the stations she can travel to standing out.
// Spec 0180: a station she has visited keeps its colour; one she has not is gray but still open for travel. `viewOnly` is the map the
// tutorial opens at home: the same diagram, nobody to travel from, nothing to choose.
export function metroMarkup(stations,from,hasArrived,{requireDiscovery=false,viewOnly=false}={}){
  const byId=new Map(metroDestinations(stations,from,hasArrived,{requireDiscovery}).map(s=>[s.id,s]));
  const stateOf=id=>{
    const s=byId.get(id);
    if(!s)return {text:'not in the game yet'};
    if(viewOnly)return {open:s.ready,visited:s.discovered,text:s.discovered?'visited':'not visited yet'};
    const visit=s.discovered?'visited':'not visited yet';
    const text=s.current?'you are here':s.available?`${routeText(from,id)} · ${visit}`:requireDiscovery&&!s.discovered?'not discovered yet':'unavailable';
    return {current:s.current,available:s.available,open:s.available,visited:s.discovered,text};
  };
  const title=viewOnly?'Subway map':'Where to?';
  const hint=viewOnly?'Stations you visit light up in color.':requireDiscovery?'Pick a station you have already reached on foot.':'Pick a station in bold to travel there.';
  return `<div class="subway-map"><header><h2 id="modal-title" class="memory-title">${title}</h2>`+
    `<p class="subway-info" aria-live="polite">${hint}</p></header>`+
    `<div class="subway-frame"><div class="subway-scroll">${metroMapSvg(stateOf)}</div>${metroMapLegend({viewOnly})}</div></div>`;
}

// The portals' auras, all in one group (one small veil per portal), on the ground at their places.
export function buildMetroPortals(stations,groundY){
  const root=new THREE.Group();root.name='toronto:metro-portals';
  const auras=stations.filter(s=>s.ready).flatMap(portalSites).map(s=>{
    const box=portalAura(s),aura=buildPortal({box,variant:'metro',label:'Enter subway',facing:portalFacing(s),
      station:{name:s.name,lines:stationLines(s.id).map(id=>({id,name:TTC_LINES[id].name,color:TTC_LINES[id].color}))}});aura.root.position.y+=groundY(...box.center);aura.root.name='toronto:metro-portal:'+s.id+(s.portals?.length?':'+s.osmEntrance:'');
    root.add(aura.root);return {id:s.id,box,aura};
  });
  return {root,count:auras.length,
    update(dt,position){for(const a of auras)a.aura.update(dt,position);},
    // Where each portal stands (spec 0116: the map marks them).
    sites:()=>auras.map(a=>({id:a.id,at:a.box.center})),
    dispose(){root.removeFromParent();for(const a of auras)a.aura.dispose();}};
}
