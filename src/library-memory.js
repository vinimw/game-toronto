// Spec 0155: where memory 11 waits, on the Yonge Street pavement three metres in front of the main entrance of the Toronto Reference Library
// (789 Yonge Street), across from the Yorkville Avenue crossing. In Toronto's local metres (x east, z south).
export const REFERENCE_LIBRARY_MEMORY=[6255.5,-2172];

// `?spawn=memory-library`: she stands three steps south of the spot on the pavement, looking at it.
export function libraryMemoryAnchors(){
  const [x,z]=REFERENCE_LIBRARY_MEMORY,position=[x+0.8,z+2.9];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-library-far` starts 26 m away down the same pavement, looking at the spot, so the screen glow can be seen building up.
  const far=[x+7.2,z+25];
  return [{id:'memory-library',landmark:'memory-library',label:'Toronto Reference Library · the memory spot',position,yaw:facing(position)},
    {id:'memory-library-far',landmark:'memory-library-far',label:'Yonge Street · a short walk from the memory',position:far,yaw:facing(far)}];
}
