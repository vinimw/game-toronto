import {localToLatLon} from './geo.js';
import {billyBishopRegion,BILLY_BISHOP_REGION} from './exhibition-place.js';

// OSM sidewalk at the north entrance, just south of Bloor Street West.
// Toronto and High Park DEMO use it only as an illustrative scene anchor.
export const HIGH_PARK_GATE = {lat:43.6533238, lon:-79.4652439};
// Toronto scene start (docs/specs/0015): on the Bloor St W sidewalk just north of the
// park's main gate, facing the signalised crossing toward the station.
// Local metres in the shared frame of the park and Toronto snapshots.
const PARK_ORIGIN = {lat:43.65235, lon:-79.465};
export const TORONTO_MAIN_GATE = localToLatLon([-29.2,-121.2],PARK_ORIGIN);
const TORONTO_START_YAW = .28;
// Entrance aura (docs/specs/0016): a bluish veil filling the gate's main arch, between the two
// tall pillars (entranceGateBlocks). Touching it — within `halfAcross` of the veil, inside its
// width — offers "Enter High Park". `yaw` is the gate's: local X runs along the pillars.
export const GATE_AURA = {center:[-16.8,-118.87], yaw:.24, halfAlong:4.9, halfAcross:1.4, height:3.6};
export const TORONTO_GATE_ARCH = localToLatLon(GATE_AURA.center,PARK_ORIGIN);
// True when a point (local metres) touches the aura; same box convention as world obstacles.
export function insideAura([x,z],aura=GATE_AURA,center=aura.center){
  const dx=x-center[0],dz=z-center[1],c=Math.cos(aura.yaw),s=Math.sin(aura.yaw);
  return Math.abs(dx*c-dz*s)<=aura.halfAlong&&Math.abs(dx*s+dz*c)<=aura.halfAcross;
}
export const regionManifest = {
  toronto: {
    id:'toronto', name:'Toronto', loader:'toronto-city',
    origin:{...HIGH_PARK_GATE},
    entries:{
      start:{geo:{...TORONTO_MAIN_GATE}, yaw:TORONTO_START_YAW},
      // Back from the park: on the gate's portal, facing Bloor and the city.
      'high-park-gate':{geo:{...HIGH_PARK_GATE}, yaw:TORONTO_START_YAW},
    },
    // The real city (OSM) enters through the aura in the arch; the illustrative demo square keeps
    // the plain radius portal at the gate.
    portals:[{id:'toronto:high-park-gate', geo:{...HIGH_PARK_GATE}, radius:5.3, aura:{...GATE_AURA,geo:{...TORONTO_GATE_ARCH}},
      label:'Enter High Park', target:{region:'high-park', entry:'toronto-gate'}}],
  },
  'high-park': {
    id:'high-park', name:'High Park', loader:'high-park',
    demoOrigin:{...HIGH_PARK_GATE},
    entries:{'toronto-gate':{geo:{...HIGH_PARK_GATE}, yaw:Math.PI}},
    portals:[{id:'high-park:toronto-gate', geo:{...HIGH_PARK_GATE}, radius:5.3,
      label:'Back to Toronto', target:{region:'toronto', entry:'high-park-gate'}}],
  },
  // Spec 0133: the airport's mainland terminal. The same city, opened at the drop-off the farewell ride (spec 0129) arrives at.
  [BILLY_BISHOP_REGION]: billyBishopRegion({...HIGH_PARK_GATE}),
};
