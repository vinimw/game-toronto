// Spec 0183: where memory 15 waits, on the Yonge Street pavement about 7.7 m south of the door of Kream (526 Yonge St, spec 0127), in front of the same shopfront
// block, where the couple tried the Dujjonku. The Kream counter (`shop:kream`, 3.2 m radius) takes the E key within its own radius, so the memory (4 m radius) is
// put just beyond it: the two never overlap. In Toronto's local metres (x east, z south).
export const KREAM_MEMORY=[6512.63,-1264.52];

// `?spawn=memory-kream`: she stands three steps south of the spot along the pavement, looking at it (the Kream door is behind it, to the north).
export function kreamMemoryAnchors(){
  const [x,z]=KREAM_MEMORY,position=[x+.8,z+2.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-kream-far` starts about 24 m away down the same pavement, looking at the spot, so the screen glow can be seen building up.
  const far=[x+6.7,z+23];
  return [{id:'memory-kream',landmark:'memory-kream',label:'Kream · the memory spot',position,yaw:facing(position)},
    {id:'memory-kream-far',landmark:'memory-kream-far',label:'Yonge Street · a short walk from the memory',position:far,yaw:facing(far)}];
}
