// Spec 0151: where memory 09 waits, on the St Clair Ave W sidewalk in front of Loblaws, between the store's entrance and the north entrance of
// St Clair West Station that the store is built over (loblaws.js). The spot is on the mapped footway, in Toronto's local metres (x east, z south).
export const LOBLAWS_MEMORY=[3982,-3502.45];

// `?spawn=memory-market`: she stands three steps east of the spot on the same footway, looking at it.
export function loblawsMemoryAnchors(){
  const [x,z]=LOBLAWS_MEMORY,position=[x+3.1,Math.round((z-.87)*100)/100];
  return [{id:'memory-market',landmark:'memory-market',label:'Loblaws · St Clair Ave W · the memory spot',position,yaw:Math.round(Math.atan2(position[0]-x,position[1]-z)*1000)/1000}];
}
