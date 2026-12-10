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
    const sector=city.sectors?.find(x=>x.id===`toronto:${Math.floor(s.destination[0]/200)}:${Math.floor(s.destination[1]/200)}`);
    out.push({id:s.id,name:TTC_NAMES[s.id]??s.name,lines:stationLines(s.id),entrance:main.position,destination:s.destination,heading:s.heading,
      toRoad:s.toRoad,ready:sector?.status==='playable',source:'0019',osmEntrance:main.osmId});
  }
  return out;
}

// The aura box on the walk in front of a main entrance (between it and the arrival point).
export function portalAura(station){
  const [ex,ez]=station.entrance,[dx,dz]=station.destination;
  const u=[dx-ex,dz-ez],l=Math.hypot(...u)||1;
  return {center:[ex+u[0]/l*1.1,ez+u[1]/l*1.1],yaw:Math.atan2(-u[1]/l,u[0]/l)+Math.PI/2,halfAlong:1.3,halfAcross:.7,height:2.6};
}
export const metroPortalAt=(stations,position)=>stations.find(s=>s.ready&&insideAura(position,portalAura(s)))??null;

export function metroDestinations(stations,from,hasArrived,{requireDiscovery=false}={}){
  return stations.map(s=>({...s,current:s.id===from,discovered:hasArrived(s.id),
    available:s.id!==from&&s.ready&&(!requireDiscovery||hasArrived(s.id))&&Boolean(ttcRoute(from,s.id))}));
}

export function routeText(from,to){
  const legs=ttcRoute(from,to);if(!legs)return '';
  return legs.map(l=>`Linha ${l.line} até ${TTC_NAMES[l.to]??l.to}`).join(' · ');
}

// Schematic map (not geographic): Line 2 west to east, then Line 1 south from St George to Union.
export function metroMarkup(stations,from,hasArrived,{requireDiscovery=false}={}){
  const list=metroDestinations(stations,from,hasArrived,{requireDiscovery}),byId=new Map(list.map(s=>[s.id,s]));
  const row=(id,line)=>{
    const s=byId.get(id),name=TTC_NAMES[id]??id;
    if(!s)return `<li class="metro-stop absent" data-line="${line}"><span class="metro-dot"></span><span>${name}</span><small>fora deste passeio</small></li>`;
    const state=s.current?'você está aqui':s.available?routeText(from,id):!s.discovered?'ainda não descoberta':'indisponível';
    const transfer=stationLines(id).length>1?'<em class="metro-transfer">conexão 1 · 2</em>':'';
    return `<li class="metro-stop${s.current?' current':''}${s.available?' available':''}" data-line="${line}">`+
      `<button type="button" ${s.available?`data-metro-go="${id}"`:'disabled'}><span class="metro-dot"></span><span class="metro-name">${name}</span>${transfer}<small>${state}</small></button></li>`;
  };
  const line2=TTC_LINES[2].stations.map(id=>row(id,2)).join(''),line1=TTC_LINES[1].stations.filter(id=>id!=='st-george-station').map(id=>row(id,1)).join('');
  return `<p class="eyebrow">METRÔ TTC · MAPA ESQUEMÁTICO</p><h2 id="modal-title" class="memory-title">Para onde?</h2>`+
    `<p class="memory-copy">${requireDiscovery?'Só as estações a que você já chegou a pé ficam disponíveis.':'Todas as estações construídas estão disponíveis (Config).'} A viagem é pelo subterrâneo; você sai na calçada, em frente à entrada.</p>`+
    `<div class="metro-map"><section><h3 class="metro-line l2">Linha 2 · Bloor–Danforth</h3><ol>${line2}</ol></section>`+
    `<section><h3 class="metro-line l1">Linha 1 · Yonge–University</h3><ol>${line1}</ol></section></div>`+
    `<p class="map-note">Esquema simplificado (não é o mapa geográfico). Ordem das estações: relações de rota do OpenStreetMap (TTC Linhas 1 e 2).</p>`;
}

// The portals' auras, all in one group (16 small veils), on the ground at their places.
export function buildMetroPortals(stations,groundY){
  const root=new THREE.Group();root.name='toronto:metro-portals';
  const auras=stations.filter(s=>s.ready).map(s=>{
    const box=portalAura(s),aura=buildGateAura(box);aura.root.position.y+=groundY(...box.center);aura.root.name='toronto:metro-portal:'+s.id;
    root.add(aura.root);return {id:s.id,box,aura};
  });
  return {root,count:auras.length,
    update(dt,position){for(const a of auras){a.aura.setTouching(Boolean(position)&&insideAura(position,a.box));a.aura.tick(dt);}},
    dispose(){root.removeFromParent();for(const a of auras)a.aura.dispose();}};
}
