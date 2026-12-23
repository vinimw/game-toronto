// Spec 0119: downtown east of University Ave. Test points and discoveries of the walk from Yonge St to Riverdale Park: Sankofa Square (Yonge-Dundas),
// Bloor and Yonge, and the corner of Dundas. Positions are in the scene's local metres (x east, z south); `yaw` 0 faces north.
const SANKOFA={x:6831,z:-424};
export const DOWNTOWN_POINTS=Object.freeze({
  'sankofa-square':{label:'Sankofa Square · Yonge-Dundas',position:[6828,-398],yaw:0.2},
  'yonge-dundas':{label:'Yonge St and Dundas St',position:[6783,-430],yaw:0.2},
  'yonge-bloor':{label:'Yonge St and Bloor St',position:[6404,-2033.2],yaw:-1.57},
  'yonge-queen':{label:'Yonge St and Queen St',position:[6880,-30],yaw:0.3},
  'bloor-viaduct':{label:'Bloor St E, Prince Edward Viaduct',position:[7860,-2290],yaw:1.57},
});
// The discovery of the square: reached within 16 m of its centre.
export const sankofaArrival=()=>({destination:[SANKOFA.x,SANKOFA.z],entrance:[SANKOFA.x,SANKOFA.z],arrivalRadius:16});
export const downtownAnchors=()=>Object.entries(DOWNTOWN_POINTS).map(([id,p])=>({id,landmark:id,label:p.label,position:p.position,yaw:p.yaw}));
