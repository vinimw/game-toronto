// Spec 0234: the owner's exact HUD position (4244 m E, 3958 m N). Local metres: x east, z south.
export const SQUARE_MEMORY=[4244,-3958];
export function squareMemoryAnchors(){
  const [x,z]=SQUARE_MEMORY;
  return [{id:'memory-square',landmark:'memory-square',label:'Spadina Road · the memory',position:[x,z],yaw:-Math.PI/2},
    {id:'memory-square-far',landmark:'memory-square-far',label:'Spadina Road · approach',position:[x-30,z],yaw:-Math.PI/2}];
}
