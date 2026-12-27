// Spec 0212: where memory 22 waits, in the middle of the CNE Midway lane (Exhibition Place, spec 0174), about ten metres short of the "FOOD & TREATS" arch, with the food stalls
// on one side and the games on the other: the day they rode the Sky Ride and he tried to win her a prize at the soccer game. In Toronto's local metres (x east, z south).
import {toLocal,toWorld} from './cne-midway.js';
const round=n=>Math.round(n*100)/100;
export const CNE_MEMORY=toWorld(79,0).map(round);

// `?spawn=memory-cne`: she stands three steps up the lane (west), looking at the spot, with the arch beyond it.
export function cneMemoryAnchors(){
  const [x,z]=CNE_MEMORY,position=toWorld(76,0).map(round);
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-cne-far` starts about 27 m back down the same lane, looking at the spot, so the glow can be seen building up.
  const far=toWorld(52,0).map(round);
  return [{id:'memory-cne',landmark:'memory-cne',label:'CNE Midway · the memory spot',position,yaw:facing(position)},
    {id:'memory-cne-far',landmark:'memory-cne-far',label:'CNE Midway · a short walk from the memory',position:far,yaw:facing(far)}];
}
export const cneLane=point=>{const [u,v]=toLocal(...point);return {u,v};};
