// Spec 0154: where memory 10 waits, on the forecourt of Casa Loma, four metres in front of the porte-cochère of the main entrance on the north
// front (the discovery point of spec 0085). In Toronto's local metres (x east, z south).
export const CASA_LOMA_MEMORY=[4476.88,-2899.56];

// `?spawn=memory-castle`: she stands three steps north of the spot, towards Austin Terrace, looking at it.
export function casaLomaMemoryAnchors(){
  const [x,z]=CASA_LOMA_MEMORY,position=[x,z-3];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-castle-far` starts 24 m away on Austin Terrace, looking at the entrance, so the screen glow can be seen building up.
  const far=[4472.56,-2923.13];
  return [{id:'memory-castle',landmark:'memory-castle',label:'Casa Loma · the memory spot',position,yaw:facing(position)},
    {id:'memory-castle-far',landmark:'memory-castle-far',label:'Austin Terrace · a short walk from the memory',position:far,yaw:facing(far)}];
}
