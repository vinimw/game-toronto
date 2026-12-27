// Spec 0213: where memory 23 waits, on the Woodbine Beach boardwalk, in the local metres of that region (x east, z south of WOODBINE_ORIGIN, regions.js).
// It is a first pick by Claude, from the card's picture (boardwalk and park on one side, a wide beach and the lake on the other), and the owner will move it: change
// WOODBINE_MEMORY (and WOODBINE_WALK if the boardwalk runs another way there) and the sunflower planter, the test links and the hint follow.
export const WOODBINE_MEMORY=[395.35,-326.53];
// A unit vector along the boardwalk at the spot (the OSM line runs west-south-west there); the park is on its left, the sand and the lake on its right.
export const WOODBINE_WALK=[-.955,.297];
// The sunflower planter stands just off the deck on the park side, so that the two of them crouch at it with the lake behind.
export const SUNFLOWER_PLANTER=(()=>{
  const [dx,dz]=WOODBINE_WALK,nx=-dz,nz=dx,[x,z]=WOODBINE_MEMORY;
  return {at:[x+nx*1.9,z+nz*1.9],yaw:Math.atan2(-dz,dx)};
})();

// `?spawn=memory-woodbine`: she stands a few steps along the boardwalk, looking at the spot. `?spawn=memory-woodbine-far` starts about 24 m away down the same
// boardwalk, so the glow can be seen building up. Entries of the region (regions.js).
export function woodbineMemoryAnchors(){
  const [x,z]=WOODBINE_MEMORY,[dx,dz]=WOODBINE_WALK;
  const facing=position=>Math.round(Math.atan2(position[0]-x,position[1]-z)*1000)/1000;
  const near=[x+dx*2.9,z+dz*2.9],far=[x-dx*23.2,z-dz*23.2];
  return [{id:'memory',spawn:'memory-woodbine',label:'Woodbine Beach · the boardwalk · the memory spot',position:near,yaw:facing(near)},
    {id:'memory-far',spawn:'memory-woodbine-far',label:'Woodbine Beach · a short walk from the memory',position:far,yaw:facing(far)}];
}
