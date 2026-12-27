// Spec 0193, moved by spec 0193: where memory 21 waits, on the pavement of Blue Jays Way about 8.5 metres in front of Gate 14 of the Rogers Centre (the stadium of the Blue Jays, 1 Blue Jays Way,
// spec 0043), the entrance of the west side with the leaning concrete tower, the glass wall and the blue banner (tools/landmarks/rogers-centre.mjs), 3 m from the footway (OSM 170399335's
// neighbour on that side). In Toronto's local metres (x east, z south).
export const ROGERS_CENTRE_MEMORY=[5973.3,1161.8];

// `?spawn=memory-rogers-centre`: she stands three steps west of the spot, between it and the road, looking at it (and so at the entrance behind it).
export function rogersCentreMemoryAnchors(){
  const [x,z]=ROGERS_CENTRE_MEMORY,position=[x-2.9,z+.8];
  const facing=from=>Math.round(Math.atan2(from[0]-x,from[1]-z)*1000)/1000;
  // `?spawn=memory-rogers-centre-far` starts about 24 m away up the same pavement (north), looking at the spot, so the glow can be seen building up.
  const far=[x-3.8,z-19.8];
  // Review points of spec 0193 (the owner's three video frames): the lawn east of the bridge, the roadway in front of the forecourt and the pavement beside it.
  const look=(from,to)=>Math.round(Math.atan2(from[0]-to[0],from[1]-to[1])*1000)/1000;
  const views=[['bridge-lawn','Rogers Centre · the lawn east of the Blue Jays Way bridge',[5981,1138],[5990,1128]],
    ['road','Rogers Centre · Blue Jays Way in front of Gate 14',[5967,1147],[5975,1138]],
    ['forecourt','Rogers Centre · beside the Gate 14 forecourt',[5967.5,1153],[x+2,z+3]]]
    .map(([id,label,position,to])=>({id:`memory-rogers-centre-${id}`,landmark:`memory-rogers-centre-${id}`,label,position,yaw:look(position,to)}));
  return [{id:'memory-rogers-centre',landmark:'memory-rogers-centre',label:'Rogers Centre · Gate 14 · the memory spot',position,yaw:facing(position)},
    {id:'memory-rogers-centre-far',landmark:'memory-rogers-centre-far',label:'Rogers Centre · a short walk from the memory',position:far,yaw:facing(far)},...views];
}
