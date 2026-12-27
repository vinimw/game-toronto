// Spec 0210: where memory 24 waits, on the trail through Cherry Hill in High Park, in the densest stretch of the cherry trees (about 7 m from
// the nearest ones, on both sides of the path), about 250 m up the trail from the Maple Leaf Garden. In the park's local metres (the same frame as Toronto's; x east, z south).
export const CHERRY_BLOSSOMS_MEMORY=[-201.2,775];

// Test links (development server): `/?at=-200.8,772,3.009` opens High Park with her a few steps from the spot, looking at it;
// the `far` one starts about 24 m up the trail, so the glow can be seen building up.
export function cherryBlossomsMemoryAnchors(){
  const [x,z]=CHERRY_BLOSSOMS_MEMORY;
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  const near=[x+.4,z-3],far=[x-.9,z-24];
  return [{id:'memory-cherry-blossoms',position:near,yaw:facing(near)},{id:'memory-cherry-blossoms-far',position:far,yaw:facing(far)}];
}
