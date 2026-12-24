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
// Spec 0131: Woodbine Beach, in the east end. Its own region, with its own local frame (metres east/south of this point), reached by
// subway (Line 2, Woodbine Station). `tools/import_woodbine_beach.py` writes the data in the same frame.
export const WOODBINE_ORIGIN = {lat:43.6620, lon:-79.3085};
export const WOODBINE_GATE = [51.8,-113.8]; // spec 0134: where Woodbine Park meets the boardwalk, in the beach's frame (the city's sectors cover it)
export const regionManifest = {
  toronto: {
    id:'toronto', name:'Toronto', loader:'toronto-city',
    origin:{...HIGH_PARK_GATE},
    entries:{
      start:{geo:{...TORONTO_MAIN_GATE}, yaw:TORONTO_START_YAW},
      // Back from the park: on the gate's portal, facing Bloor and the city.
      'high-park-gate':{geo:{...HIGH_PARK_GATE}, yaw:TORONTO_START_YAW},
      // Spec 0134: back from Woodbine Beach, on the boardwalk end of Woodbine Park, facing north-west up Woodbine Ave.
      'woodbine-gate':{geo:localToLatLon(WOODBINE_GATE,WOODBINE_ORIGIN), yaw:Math.PI*.75},
    },
    // The real city (OSM) enters through the aura in the arch; the illustrative demo square keeps
    // the plain radius portal at the gate.
    portals:[{id:'toronto:high-park-gate', geo:{...HIGH_PARK_GATE}, radius:5.3, aura:{...GATE_AURA,geo:{...TORONTO_GATE_ARCH}},
      label:'Enter High Park', target:{region:'high-park', entry:'toronto-gate'}},
      // Spec 0134: the way into Woodbine Beach on foot: the boardwalk end of Woodbine Park, at the south end of the walk down Woodbine Ave.
      {id:'toronto:woodbine-beach-gate', geo:localToLatLon(WOODBINE_GATE,WOODBINE_ORIGIN), radius:5, needs:'corridor',
        label:'Walk to Woodbine Beach', target:{region:'woodbine-beach', entry:'gate'}}],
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
  // Spec 0131: she arrives on the sand a few steps from the water, facing the lake. The way back is the same kind of ring as the park's.
  'woodbine-beach': {
    id:'woodbine-beach', name:'Woodbine Beach', loader:'woodbine-beach',
    entries:{boardwalk:{geo:localToLatLon([232,33],WOODBINE_ORIGIN), yaw:-1.7},
      // Spec 0134: in from the city's gate, a few steps down the boardwalk from it, facing the lake.
      gate:{geo:localToLatLon([WOODBINE_GATE[0]+9,WOODBINE_GATE[1]+9],WOODBINE_ORIGIN), yaw:-1.7}},
    // The way back is the same spot the city's gate stands on: Woodbine Park, at the north end of the walk down Woodbine Ave.
    portals:[{id:'woodbine-beach:toronto', geo:localToLatLon(WOODBINE_GATE,WOODBINE_ORIGIN), radius:4.5,
      label:'Back to Woodbine Ave', target:{region:'toronto', entry:'woodbine-gate'}}],
  },
};
