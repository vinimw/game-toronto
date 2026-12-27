// Spec 0189: where memory 18 waits, on the pavement of Eglinton Avenue West right in front of Hay Sushi (530 Eglinton Ave W, spec 0098), on the footway between the shops and the cycle lane. In Toronto's local metres (x east, z south).
export const HAY_SUSHI_MEMORY=[4087.5,-5691.6];

// `?spawn=memory-hay-sushi`: she stands three steps west of the spot along the pavement, looking at it.
export function haySushiMemoryAnchors(){
  const [x,z]=HAY_SUSHI_MEMORY,position=[x-2.8,z+.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-hay-sushi-far` starts about 26 m away down the same pavement, looking at the spot, so the glow can be seen building up.
  const far=[x-25.1,z+7];
  return [{id:'memory-hay-sushi',landmark:'memory-hay-sushi',label:'Hay Sushi · 530 Eglinton Ave W · the memory spot',position,yaw:facing(position)},
    {id:'memory-hay-sushi-far',landmark:'memory-hay-sushi-far',label:'Eglinton Ave W · a short walk from the memory',position:far,yaw:facing(far)}];
}
