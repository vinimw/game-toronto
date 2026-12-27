// Spec 0109 (revisão 2): the traffic lights of Yonge St and Sheppard Ave. Spec 0196 moved the heads to src/traffic-signals.js, whose crossing here has this very
// timing (FIXED there): `crossingLights(t)` is what it answers for the two streets, and the scripted cars of toronto-traffic.js still read this one.
// Pure: no Three.js. Phase 0 is Yonge St, phase 1 is Sheppard Ave. ILLUSTRATIVE timing.
export const CROSSING={x:4355,z:-12152,reach:42,green:18,amber:3,clear:3};
const HALF=CROSSING.green+CROSSING.amber+CROSSING.clear;
// The light of each street at time `t` (seconds): one is red from the other's green to the end of the all-red pause.
export function crossingLights(t){
  const s=((t%(2*HALF))+2*HALF)%(2*HALF),phase=s<HALF?0:1,k=s-phase*HALF;
  const lit=k<CROSSING.green?'green':k<CROSSING.green+CROSSING.amber?'amber':'red';
  return phase?['red',lit]:[lit,'red'];
}
