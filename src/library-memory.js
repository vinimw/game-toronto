// Spec 0155: where memory 11 waits, on the pavement of Bathurst Street three metres in front of the arched entrance of the Wychwood Library
// (1431 Bathurst St, spec 0091), where the owner's Street View points at the red-brick hall. In Toronto's local metres (x east, z south).
export const WYCHWOOD_MEMORY=[3803.4,-3323.5];

// `?spawn=memory-library`: she stands a few steps west of the spot, towards the street, looking at it.
export function libraryMemoryAnchors(){
  const [x,z]=WYCHWOOD_MEMORY,position=[x-3,z+.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-library-far` starts 26 m away down the same pavement, looking at the spot, so the screen glow can be seen building up.
  const far=[x-4.2,z+25.6];
  return [{id:'memory-library',landmark:'memory-library',label:'Wychwood Library · the memory spot',position,yaw:facing(position)},
    {id:'memory-library-far',landmark:'memory-library-far',label:'Bathurst Street · a short walk from the memory',position:far,yaw:facing(far)}];
}
