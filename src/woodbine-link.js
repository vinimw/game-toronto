// Spec 0134: the walk from Broadview Station to Woodbine Beach. The corridor itself is city data (Danforth Ave to Woodbine Ave, then Woodbine Ave to the
// lake, tools/fetch_toronto_woodbine_link.py); this file holds what the game adds on top: the test spawn at the beach's gate.
import {latLonToLocal,localToLatLon} from './geo.js';
import {HIGH_PARK_GATE,WOODBINE_ORIGIN,WOODBINE_GATE} from './regions.js';

// The gate in the city's frame (metres east/south of the High Park gate).
export const gateInCity=()=>latLonToLocal(...(({lat,lon})=>[lat,lon])(localToLatLon(WOODBINE_GATE,WOODBINE_ORIGIN)),HIGH_PARK_GATE);

// `?spawn=woodbine-gate`: on Woodbine Ave, a few steps from the gate into the beach.
export const woodbineAnchors=()=>{
  const [x,z]=gateInCity();
  return [{id:'woodbine-gate',landmark:'woodbine-gate',label:'Woodbine Park · Gate to Woodbine Beach',position:[x-12,z-12],yaw:-Math.PI*.25}];
};
