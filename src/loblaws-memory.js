// Spec 0151: where memory 09 waits, on the pavement right in front of the Loblaws entrance on St Clair Ave W (the store is built over St Clair
// West Station, loblaws.js), where the owner stood and chose it. In Toronto's local metres (x east, z south).
export const LOBLAWS_MEMORY=[3963,-3502];

// `?spawn=memory-market`: she stands three steps south of the spot, towards the street, looking at it.
export function loblawsMemoryAnchors(){
  const [x,z]=LOBLAWS_MEMORY,position=[x,z+3];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // Spec 0152: `?spawn=memory-market-far` starts 34 m away along the pavement (west, as St Clair runs), looking at the spot, so the glow can be seen building up.
  const far=[x-32.6,z+9.2];
  return [{id:'memory-market',landmark:'memory-market',label:'Loblaws · St Clair Ave W · the memory spot',position,yaw:facing(position)},
    {id:'memory-market-far',landmark:'memory-market-far',label:'St Clair Ave W · a short walk from the memory',position:far,yaw:facing(far)}];
}
