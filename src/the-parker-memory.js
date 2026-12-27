// Spec 0189: where memory 19 waits, on the Redpath Avenue footway about four metres in front of The Parker (200 Redpath Ave, spec 0078), seven metres north of its lobby door so the job giver there keeps its own prompt, the building of the apartment where they spent their first nights. In Toronto's local metres (x east, z south).
export const THE_PARKER_MEMORY=[5732.6,-6456.3];

// `?spawn=memory-the-parker`: she stands three steps north of the spot along the pavement, looking at it.
export function theParkerMemoryAnchors(){
  const [x,z]=THE_PARKER_MEMORY,position=[x-.8,z-2.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-the-parker-far` starts about 26 m away down the same pavement, looking at the spot, so the glow can be seen building up.
  const far=[x+6.9,z+23];
  return [{id:'memory-the-parker',landmark:'memory-the-parker',label:'The Parker · 200 Redpath Ave · the memory spot',position,yaw:facing(position)},
    {id:'memory-the-parker-far',landmark:'memory-the-parker-far',label:'Redpath Ave · a short walk from the memory',position:far,yaw:facing(far)}];
}
