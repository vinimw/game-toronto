import * as THREE from 'three';
import {TTC_LINES,TTC_NAMES,ttcRoute,stationLines} from './ttc-network.js';
import {buildGateAura} from './gate-aura.js';
import {insideAura} from './regions.js';

// Minimal TTC metro of the Toronto scene (docs/specs/0019, decision 6). One registry for every
// station this world builds — the 0015/0018 stations (High Park, Keele, Dundas West) and the 13
// V4 corridor stations — with its verified main entrance and the safe arrival outside it.
// - MetroPortal: a small bluish aura (the gate aura's material) on the sidewalk in front of the
//   main entrance of a station that is ready; touching it offers "Metrô".
// - Destinations: every station that is ready, or (with the `metroAllStations` setting off) only
//   those already reached on foot (`progress.arrivals`). Never a station this world does not build.
// - Travel stays in the same scene: the sectors around the arrival are built first, then she is
//   placed outside the destination's main entrance, facing it. No interiors, no other scene.

// Spec 0077 (V11): the Midtown stations cannot be reached on foot from the rest of the world (the areas are islands of
// playable sectors), so the "only stations reached on foot" setting never hides them.
export const REMOTE_STATIONS=new Set(['eglinton-station','st-clair-west-station','sheppard-yonge-station','north-york-centre-station','broadview-station']);
// Spec 0083 (revisão 2): stations with a metro portal at every street entrance, not only the main one (St Patrick: the
// walk to Chinatown and Baldwin Village starts at any of its four corners). Each extra portal stands 2.4 m from its
// entrance toward the nearest car road (`toRoad`, tools/toronto_corridor.py); the trip still ends at the main exit.
export const PORTAL_AT_EVERY_ENTRANCE=new Set(['st-patrick-station','sheppard-yonge-station','north-york-centre-station']);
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
    available:s.id!==from&&s.ready&&(!requireDiscovery||hasArrived(s.id)||REMOTE_STATIONS.has(s.id))&&Boolean(ttcRoute(from,s.id))}));
}

export function routeText(from,to){
  const legs=ttcRoute(from,to);if(!legs)return '';
  return legs.map(l=>`Line ${l.line} to ${TTC_NAMES[l.to]??l.to}`).join(' · ');
}

// Schematic map (not geographic): Line 2 west to east, then Line 1 in its own order (spec 0077: the whole U, from St Clair
// West down to Union and up Yonge to North York Centre; the interchanges appear on both lines).
export function metroMarkup(stations,from,hasArrived,{requireDiscovery=false}={}){
  const list=metroDestinations(stations,from,hasArrived,{requireDiscovery}),byId=new Map(list.map(s=>[s.id,s]));
  const row=(id,line)=>{
    const s=byId.get(id),name=TTC_NAMES[id]??id;
    if(!s)return `<li class="metro-stop absent" data-line="${line}"><span class="metro-dot"></span><span>${name}</span><small>not part of this walk</small></li>`;
    const state=s.current?'you are here':s.available?routeText(from,id):!s.discovered?'not discovered yet':'unavailable';
    const transfer=stationLines(id).length>1?'<em class="metro-transfer">transfer 1 · 2</em>':'';
    return `<li class="metro-stop${s.current?' current':''}${s.available?' available':''}" data-line="${line}">`+
      `<button type="button" ${s.available?`data-metro-go="${id}"`:'disabled'}><span class="metro-dot"></span><span class="metro-name">${name}</span>${transfer}<small>${state}</small></button></li>`;
  };
  const line2=TTC_LINES[2].stations.map(id=>row(id,2)).join(''),line1=TTC_LINES[1].stations.map(id=>row(id,1)).join('');
  return `<p class="eyebrow">TTC SUBWAY · SCHEMATIC MAP</p><h2 id="modal-title" class="memory-title">Where to?</h2>`+
    `<p class="memory-copy">${requireDiscovery?'Only stations you have already reached on foot are available.':'Every built station is available (Config).'} The trip is underground; you come out on the sidewalk, in front of the entrance.</p>`+
    `<div class="metro-map"><section><h3 class="metro-line l2">Line 2 · Bloor–Danforth</h3><ol>${line2}</ol></section>`+
    `<section><h3 class="metro-line l1">Line 1 · Yonge–University</h3><ol>${line1}</ol></section></div>`+
    `<p class="map-note">Simplified diagram (not the geographic map). Station order: OpenStreetMap route relations (TTC Lines 1 and 2).</p>`;
}

// The portals' auras, all in one group (one small veil per portal), on the ground at their places.
export function buildMetroPortals(stations,groundY){
  const root=new THREE.Group();root.name='toronto:metro-portals';
  const auras=stations.filter(s=>s.ready).flatMap(portalSites).map(s=>{
    const box=portalAura(s),aura=buildGateAura(box);aura.root.position.y+=groundY(...box.center);aura.root.name='toronto:metro-portal:'+s.id+(s.portals?.length?':'+s.osmEntrance:'');
    root.add(aura.root);return {id:s.id,box,aura};
  });
  return {root,count:auras.length,
    update(dt,position){for(const a of auras){a.aura.setTouching(Boolean(position)&&insideAura(position,a.box));a.aura.tick(dt);}},
    dispose(){root.removeFromParent();for(const a of auras)a.aura.dispose();}};
}
