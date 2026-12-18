// Spec 0074 (V8): a ferry route as geometry only. The path is the OSM route way (mainland terminal to
// the island dock); progress 0..1 is eased so the boat leaves and arrives slowly. Nothing here
// knows about the scene, the camera or the player.
export const pathLength=points=>points.reduce((sum,p,i)=>i?sum+Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]):0,0);

// Heading as the rotation about +Y that turns the model's forward (-Z) toward (dx,dz).
export const headingYaw=(dx,dz)=>Math.atan2(-dx,-dz);

// Position and heading at `distance` metres along the path (clamped), heading smoothed over `lookAhead` metres.
export function samplePath(points,distance,lookAhead=24){
  const total=pathLength(points),at=d=>{
    d=Math.max(0,Math.min(total,d));
    for(let i=1;i<points.length;i++){
      const l=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
      if(d<=l||i===points.length-1){const t=l?Math.min(1,d/l):0;return [points[i-1][0]+(points[i][0]-points[i-1][0])*t,points[i-1][1]+(points[i][1]-points[i-1][1])*t];}
      d-=l;
    }
    return points.at(-1);
  };
  const p=at(distance),a=at(distance-lookAhead*.5),b=at(distance+lookAhead*.5);
  const dx=b[0]-a[0],dz=b[1]-a[1];
  return {x:p[0],z:p[1],yaw:headingYaw(dx||1e-6,dz),distance:Math.max(0,Math.min(total,distance)),total};
}

// Smooth acceleration and braking: 0..1 in, 0..1 out, slope 0 at both ends.
export const easeTravel=t=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(6*t-15)+10);};

// The reverse of a route: same path walked the other way.
export const reversePath=points=>[...points].reverse();
