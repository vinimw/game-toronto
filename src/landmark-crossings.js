// Spec 0043: the two elevated crossings of the CN Tower district (SkyWalk, Rod Robbie Bridge).
// Shared by the generator (tools/landmarks/crossings.mjs) and the runtime collision, so the piers
// the player bumps into are exactly the piers drawn. Points are in the local frame (x, z).
// SOURCES: OSM SkyWalk 32023075 (`bridge=yes`, `level=2`, enclosed footway) and Rod Robbie Bridge
// 1385897212 (`man_made=bridge` area). ESTIMATED: SkyWalk floor 7.5 m above the ground and 5.2 m
// wide; piers at the mapped bends (OSM puts no supports); bridge deck between its end grades.
export const SKYWALK={floor:7.5,width:5.2,height:4.2,pier:[1.6,1.6]};

// SkyWalk piers: one at each interior bend of the OSM line and at the ends.
export function skywalkPiers(points){
  return points.map((p,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    return {x:p[0],z:p[1],yaw:Math.atan2(-(b[1]-a[1]),b[0]-a[0])};
  });
}

// The bridge's long axis from its OSM area: the two short sides are the abutments.
export function bridgeAxis(points){
  const ring=points.slice(0,-1);let best=null;
  for(let i=0;i<ring.length;i++)for(let j=i+1;j<ring.length;j++){
    const d=Math.hypot(ring[j][0]-ring[i][0],ring[j][1]-ring[i][1]);if(!best||d>best.d)best={d,i,j};
  }
  // Ends: the mean of the vertices near each end of the longest diagonal.
  const a=ring[best.i],b=ring[best.j],u=[(b[0]-a[0])/best.d,(b[1]-a[1])/best.d];
  const along=p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1];
  const endOf=near=>{const pts=ring.filter(p=>Math.abs(along(p)-near)<12);return pts.reduce((s,p)=>[s[0]+p[0]/pts.length,s[1]+p[1]/pts.length],[0,0]);};
  const s=endOf(0),e=endOf(best.d);
  const area=Math.abs(ring.reduce((sum,[x,z],i)=>{const [p,q]=ring[(i+1)%ring.length];return sum+x*q-p*z;},0))/2;
  return {start:s,end:e,width:Math.min(8,Math.max(3,area/best.d)),length:Math.hypot(e[0]-s[0],e[1]-s[1])};
}

// Collision: the piers (world frame) as box obstacles; the decks are overhead.
export function crossingObstacles(data){
  const out=[];
  for(const l of data?.landmarks??[]){
    if(l.id==='skywalk')for(const [k,p] of skywalkPiers(l.points).entries())
      out.push({id:`landmark:skywalk:pier:${k}`,kind:'landmark',x:p.x,z:p.z,halfX:SKYWALK.pier[0]/2,halfZ:SKYWALK.pier[1]/2,yaw:p.yaw,height:SKYWALK.floor});
    if(l.id==='rod-robbie-bridge'){
      const ax=bridgeAxis(l.points),yaw=Math.atan2(-(ax.end[1]-ax.start[1]),ax.end[0]-ax.start[0]);
      for(const [k,t] of [.38,.62].entries()){
        const x=ax.start[0]+(ax.end[0]-ax.start[0])*t,z=ax.start[1]+(ax.end[1]-ax.start[1])*t;
        out.push({id:`landmark:rod-robbie-bridge:pier:${k}`,kind:'landmark',x,z,halfX:.9,halfZ:ax.width/2,yaw,height:6});
      }
    }
  }
  return out;
}
