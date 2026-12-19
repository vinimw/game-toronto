// Spec 0074 (V8): the ticket counter and the three boarding gates of the Jack Layton Ferry Terminal.
// Pure geometry from the mapped terminal (OSM ticket point, gates, fence). The counter stands in the open
// on the plaza in front of the gates (the mapped ticket point is against the terminal's wall); the gates
// that are opened (a gap in the fence, a blue portal) are three of the four mapped ones, west to east.
// V10 (spec 0076): all three routes run. A route is listed here only once its island is built (one switch).
export const OPEN_ROUTES=Object.freeze(['centre-island','wards-island','hanlans-point']);
export const GATE_DESTINATIONS=Object.freeze(['hanlans-point','centre-island','wards-island']);
export const COUNTER_FROM_TICKET=Object.freeze([11,6.5]);

export function ticketCounter(ferry){
  if(!ferry?.ticket)return null;
  const x=ferry.ticket[0]+COUNTER_FROM_TICKET[0],z=ferry.ticket[1]+COUNTER_FROM_TICKET[1];
  // Long side along X, customers on the south side (toward the gates).
  return {x,z,halfX:1.9,halfZ:.45,yaw:0,height:1.15,stand:[x,z+2.3],
    aura:{center:[x,z+2.3],yaw:0,halfAlong:1.6,halfAcross:.9,height:2.4}};
}

// The fence line through the gates and the direction of the fence at a point of it.
export const fenceLine=ferry=>ferry?.fence?.length>1?ferry.fence:[...(ferry?.gates??[])].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
export function fenceDirection(line,point){
  const i=line.findIndex(p=>Math.hypot(p[0]-point[0],p[1]-point[1])<.05),a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)];
  const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];
}

// The three open gates: west to east, each with its island and the aura (the fence tangent is the portal's width).
export function portalGates(ferry){
  const gates=ferry?.gates;if(!gates?.length)return [];
  const line=fenceLine(ferry),order=gates.map((g,i)=>i).sort((i,j)=>gates[i][0]-gates[j][0]);
  const pick=order.length>=4?[order[0],order[2],order[3]]:order.slice(0,3);
  return pick.map((index,k)=>{
    const [x,z]=gates[index],u=fenceDirection(line,[x,z]);
    // The boarding side of the fence is the side away from the counter; the portal stands 2.6 m beyond the barrier.
    const counter=ticketCounter(ferry);let n=[-u[1],u[0]];
    if(counter&&n[0]*(counter.x-x)+n[1]*(counter.z-z)>0)n=[-n[0],-n[1]];
    const yaw=Math.atan2(-u[1],u[0]);
    return {index,x,z,u,normal:n,destination:GATE_DESTINATIONS[k]??GATE_DESTINATIONS[GATE_DESTINATIONS.length-1],
      portal:[x+n[0]*2.6,z+n[1]*2.6],
      // The barrier: a swing arm across the opening (a thin solid wall, 3 m wide), closed unless she holds a valid ticket.
      barrier:{x,z,halfX:1.45,halfZ:.12,yaw:-Math.atan2(u[1],u[0]),height:1.2},
      aura:{center:[x,z],yaw,halfAlong:1.4,halfAcross:1.1,height:2.7}};
  });
}
