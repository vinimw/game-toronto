// Spec 0169: where memory 12 waits, on the pavement of Spring Garden Avenue about three metres in front of the door of Mujae Korean Bistro
// (39-63 Spring Garden Ave, spec 0109), where the couple stood on their winter night. In Toronto's local metres (x east, z south).
export const MUJAE_MEMORY=[4431.15,-12494.36];

// `?spawn=memory-mujae`: she stands three steps west of the spot along the pavement, looking at it.
export function mujaeMemoryAnchors(){
  const [x,z]=MUJAE_MEMORY,position=[x-2.9,z+.9];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-mujae-far` starts about 26 m away down the same pavement, looking at the spot, so the screen glow can be seen building up.
  const far=[x+24.4,z-8.4];
  return [{id:'memory-mujae',landmark:'memory-mujae',label:'Mujae Korean Bistro · the memory spot',position,yaw:facing(position)},
    {id:'memory-mujae-far',landmark:'memory-mujae-far',label:'Spring Garden Avenue · a short walk from the memory',position:far,yaw:facing(far)}];
}
