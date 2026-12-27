// Spec 0208: where memory 25 waits, on the pavement of Yonge St about 2.6 metres out from the wall of the Toronto Reference Library (789 Yonge St), in front of the recessed entrance
// (the door between the TCAF Shop and Coffee Balzac's Roasters), where they met for their first date. In Toronto's local metres (x east, z south).
// tests/memory-25.test.js keeps it equal to `referenceLibraryMemorySpot` of the landmark.
export const REFERENCE_LIBRARY_MEMORY=[6262.3,-2149.29];

// `?spawn=memory-reference-library`: she stands a few steps down Yonge St, looking at the spot. `?spawn=memory-reference-library-far`: 24 m away, so the glow can be seen building up.
export function referenceLibraryMemoryAnchors(){
  const [x,z]=REFERENCE_LIBRARY_MEMORY,position=[x-.8,z-2.9],facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  const far=[x-6.4,z-22];
  return [{id:'memory-reference-library',landmark:'memory-reference-library',label:'Toronto Reference Library · 789 Yonge St · the memory spot',position,yaw:facing(position)},
    {id:'memory-reference-library-far',landmark:'memory-reference-library-far',label:'Yonge St · a short walk from the memory',position:far,yaw:facing(far)}];
}
