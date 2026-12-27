// Spec 0193: where memory 21 waits, on the lawn in front of Gate 6 of the Rogers Centre (the stadium of the Blue Jays, 1 Blue Jays Way, spec 0043), about seven metres from the wall and
// four and a half from the footway (OSM 170399335) that runs along its east side, where they went to their first game. In Toronto's local metres (x east, z south).
export const ROGERS_CENTRE_MEMORY=[6234.5,1221.5];

// `?spawn=memory-rogers-centre`: she stands three steps up the footway (north), looking at the spot.
export function rogersCentreMemoryAnchors(){
  const [x,z]=ROGERS_CENTRE_MEMORY,position=[x+.8,z-2.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-rogers-centre-far` starts about 24 m away up the same footway, looking at the spot, so the glow can be seen building up.
  const far=[x+4,z-24];
  return [{id:'memory-rogers-centre',landmark:'memory-rogers-centre',label:'Rogers Centre · Gate 6 · the memory spot',position,yaw:facing(position)},
    {id:'memory-rogers-centre-far',landmark:'memory-rogers-centre-far',label:'Rogers Centre · a short walk from the memory',position:far,yaw:facing(far)}];
}
