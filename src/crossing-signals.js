// Spec 0109 (revisão 2): the traffic lights of Yonge St and Sheppard Ave. The cars of the two streets (toronto-traffic.js) and the lenses of the
// signal heads there (toronto-street-art.js) follow the same clock; the heads of every other crossing of the map stay green, as before.
// Pure: no Three.js. Phase 0 is Yonge St, phase 1 is Sheppard Ave. ILLUSTRATIVE timing.
export const CROSSING={x:4355,z:-12152,reach:42,green:18,amber:3,clear:3};
const HALF=CROSSING.green+CROSSING.amber+CROSSING.clear;
// The light of each street at time `t` (seconds): one is red from the other's green to the end of the all-red pause.
export function crossingLights(t){
  const s=((t%(2*HALF))+2*HALF)%(2*HALF),phase=s<HALF?0:1,k=s-phase*HALF;
  const lit=k<CROSSING.green?'green':k<CROSSING.green+CROSSING.amber?'amber':'red';
  return phase?['red',lit]:[lit,'red'];
}
// Which street a signal head faces, or null for a head of another crossing. `dx`, `dz`: the direction of its street.
export const crossingPhase=(x,z,dx,dz)=>Math.hypot(x-CROSSING.x,z-CROSSING.z)<CROSSING.reach?(Math.abs(dx)>Math.abs(dz)?1:0):null;

let shown=['green','red'];
const heads=new Set();
export const shownLights=()=>shown;
// `show(lights)` runs now and at every change, until the returned function is called.
export function watchLights(show){heads.add(show);show(shown);return ()=>heads.delete(show);}
export function showLights(lights){if(lights[0]===shown[0]&&lights[1]===shown[1])return;shown=lights;for(const show of heads)show(shown);}
