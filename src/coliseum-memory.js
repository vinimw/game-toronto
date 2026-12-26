// Spec 0175: where memory 14 waits, on the footway of Manitoba Drive about four metres in front of the main doors of the Coca-Cola Coliseum
// (45 Manitoba Dr, Exhibition Place, spec 0133), where the couple came for a Toronto Marlies game. In Toronto's local metres (x east, z south).
export const COLISEUM_MEMORY=[4005.2,1800.4];

// `?spawn=memory-coliseum`: she stands three steps west of the spot along the footway, looking at it.
export function coliseumMemoryAnchors(){
  const [x,z]=COLISEUM_MEMORY,position=[x-2.7,z+1];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-coliseum-far` starts about 26 m away down the same footway, looking at the spot, so the screen glow can be seen building up.
  const far=[x+22.8,z-8.7];
  return [{id:'memory-coliseum',landmark:'memory-coliseum',label:'Coca-Cola Coliseum · the memory spot',position,yaw:facing(position)},
    {id:'memory-coliseum-far',landmark:'memory-coliseum-far',label:'Manitoba Drive · a short walk from the memory',position:far,yaw:facing(far)}];
}
