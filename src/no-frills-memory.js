// Spec 0192: where memory 20 waits, on the pavement of Mount Pleasant Road about 2.6 metres in front of the door of No Frills (755 Mount Pleasant Rd, spec 0096), where they waited for the
// snow-clearing machine. In Toronto's local metres (x east, z south).
export const NO_FRILLS_MEMORY=[6059.35,-6161.86];

// `?spawn=memory-no-frills`: she stands a few steps up the pavement (north), looking at the spot.
export function noFrillsMemoryAnchors(){
  const [x,z]=NO_FRILLS_MEMORY,position=[x+.8,z-2.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-no-frills-far` starts about 24 m away down the same pavement, looking at the spot, so the glow can be seen building up.
  const far=[x+6.4,z-23.2];
  return [{id:'memory-no-frills',landmark:'memory-no-frills',label:'No Frills · 755 Mount Pleasant Rd · the memory spot',position,yaw:facing(position)},
    {id:'memory-no-frills-far',landmark:'memory-no-frills-far',label:'Mount Pleasant Rd · a short walk from the memory',position:far,yaw:facing(far)}];
}
