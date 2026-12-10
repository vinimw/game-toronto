import {localToLatLon} from './geo.js';

// OSM sidewalk at the north entrance, just south of Bloor Street West.
// Toronto and High Park DEMO use it only as an illustrative scene anchor.
export const HIGH_PARK_GATE = {lat:43.6533238, lon:-79.4652439};
// Toronto scene start (docs/specs/0015): on the Bloor St W sidewalk just north of the
// park's main gate, facing the signalised crossing toward the station.
// Local metres in the shared frame of the park and Toronto snapshots.
const PARK_ORIGIN = {lat:43.65235, lon:-79.465};
export const TORONTO_MAIN_GATE = localToLatLon([-29.2,-121.2],PARK_ORIGIN);
const TORONTO_START_YAW = .28;
export const regionManifest = {
  toronto: {
    id:'toronto', name:'Toronto', loader:'toronto-city',
    origin:{...HIGH_PARK_GATE},
    entries:{
      start:{geo:{...TORONTO_MAIN_GATE}, yaw:TORONTO_START_YAW},
      // Back from the park: on the gate's portal, facing Bloor and the city.
      'high-park-gate':{geo:{...HIGH_PARK_GATE}, yaw:TORONTO_START_YAW},
    },
    portals:[{id:'toronto:high-park-gate', geo:{...HIGH_PARK_GATE}, radius:5.3,
      label:'Entrar no High Park', target:{region:'high-park', entry:'toronto-gate'}}],
  },
  'high-park': {
    id:'high-park', name:'High Park', loader:'high-park',
    demoOrigin:{...HIGH_PARK_GATE},
    entries:{'toronto-gate':{geo:{...HIGH_PARK_GATE}, yaw:Math.PI}},
    portals:[{id:'high-park:toronto-gate', geo:{...HIGH_PARK_GATE}, radius:5.3,
      label:'Voltar a Toronto', target:{region:'toronto', entry:'high-park-gate'}}],
  },
};
