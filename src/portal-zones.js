import {portalAura,portalSites,portalFacing} from './metro.js';
import {insideAura} from './regions.js';

// Spec 0115: the clear ground in front of every subway portal. Street furniture (bus shelters, bins, benches, post boxes, racks)
// is kept out of it, so the doorway can always be reached and used. A zone is a box in the aura's convention: x across the door
// (the doorway and its totem and sign, 0.7 m to each side of the opening), z from 1 m inside the aura to 3.4 m out toward the street.
export const ZONE_SIDE=.7,ZONE_BACK=1,ZONE_FRONT=3.4;

export function portalZones(stations){
  return (stations??[]).filter(s=>s.ready!==false).flatMap(portalSites).map(site=>{
    const aura=portalAura(site),[fx,fz]=portalFacing(site),mid=(ZONE_FRONT-ZONE_BACK)/2;
    return {id:site.id,yaw:aura.yaw,halfAlong:aura.halfAlong+ZONE_SIDE,halfAcross:(ZONE_FRONT+ZONE_BACK)/2,
      center:[aura.center[0]+fx*mid,aura.center[1]+fz*mid]};
  });
}
// True when a circle (centre p, radius r) touches a zone.
export const zoneHit=(zones,p,r=0)=>zones.find(z=>insideAura(p,{yaw:z.yaw,halfAlong:z.halfAlong+r,halfAcross:z.halfAcross+r},z.center))??null;
// Any of the sample points of a footprint.
export const zoneHitAny=(zones,points,r=0)=>points.some(p=>zoneHit(zones,p,r));
// A thin post (a signal pole, a lamp) standing in a zone slides sideways, along the door's wall, to just outside it.
export function slideOut(zones,point,clear=.3){
  const zone=zoneHit(zones,[point.x,point.z],clear);if(!zone)return point;
  const c=Math.cos(zone.yaw),s=Math.sin(zone.yaw),dx=point.x-zone.center[0],dz=point.z-zone.center[1];
  const side=(dx*c-dz*s)>=0?1:-1,out=(zone.halfAlong+clear+.1)*side,across=dx*s+dz*c;
  return {...point,x:zone.center[0]+out*c+across*s,z:zone.center[1]-out*s+across*c};
}
