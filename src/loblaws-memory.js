// Spec 0151: where memory 09 waits, on the pavement right in front of the Loblaws entrance on St Clair Ave W (the store is built over St Clair
// West Station, loblaws.js), where the owner stood and chose it. In Toronto's local metres (x east, z south).
export const LOBLAWS_MEMORY=[3963,-3502];

// `?spawn=memory-market`: she stands three steps south of the spot, towards the street, looking at it.
export function loblawsMemoryAnchors(){
  const [x,z]=LOBLAWS_MEMORY,position=[x,z+3];
  return [{id:'memory-market',landmark:'memory-market',label:'Loblaws · St Clair Ave W · the memory spot',position,yaw:Math.round(Math.atan2(position[0]-x,position[1]-z)*1000)/1000}];
}
