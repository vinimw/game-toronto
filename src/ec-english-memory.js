// Spec 0189: where memory 17 waits, on the pavement of Eglinton Avenue West about three metres in front of the door of EC Toronto (124 Eglinton Ave W, spec 0080), the English school where they first saw each other. In Toronto's local metres (x east, z south).
export const EC_ENGLISH_MEMORY=[5044.2,-5970.5];

// `?spawn=memory-ec-english`: she stands three steps west of the spot along the pavement, looking at it.
export function ecEnglishMemoryAnchors(){
  const [x,z]=EC_ENGLISH_MEMORY,position=[x-2.8,z+.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-ec-english-far` starts about 22 m away down the same pavement, looking at the spot, so the glow can be seen building up.
  const far=[x-22.4,z+1.7];
  return [{id:'memory-ec-english',landmark:'memory-ec-english',label:'EC English · 124 Eglinton Ave W · the memory spot',position,yaw:facing(position)},
    {id:'memory-ec-english-far',landmark:'memory-ec-english-far',label:'Eglinton Ave W · a short walk from the memory',position:far,yaw:facing(far)}];
}
