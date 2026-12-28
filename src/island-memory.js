// Spec 0226: where memory 26 waits, on the lawn of Centre Island in front of the spinning gondola ride, with the Ferris wheel behind it, and the set of orange rental
// bikes beside it. The owner stood there and sent the coordinates ("7259m E · -3591m N" in the HUD): Toronto's local metres, x east, z south.
import {sectorId} from './toronto-sectors.js';
export const ISLAND_MEMORY=[7259,3591];
// The rack of orange bikes: its middle, the way the bikes face (a unit vector, towards the ride) and how many there are. It stands a few steps west of the spot, on the same lawn.
export const ISLAND_BIKES={centre:[7252.6,3587.4],facing:[.2,-.98],count:6,pitch:.62,halfAlong:.95,halfAcross:1.9,height:1.1};
export const ISLAND_BIKES_SECTOR=sectorId(...ISLAND_BIKES.centre);

const round=n=>Math.round(n*100)/100;
// `?spawn=memory-island`: she stands three steps south-west of the spot, looking at it, with the bikes to her right. `?spawn=memory-island-far` starts about 28 m back, so the glow can be seen building up.
export function islandMemoryAnchors(){
  const [x,z]=ISLAND_MEMORY,facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  const near=[round(x-1.6),round(z+3.2)],far=[round(x-16),round(z+23)];
  return [{id:'memory-island',landmark:'memory-island',label:'Centre Island · the memory spot',position:near,yaw:facing(near)},
    {id:'memory-island-far',landmark:'memory-island-far',label:'Centre Island · a short walk from the memory',position:far,yaw:facing(far)}];
}
