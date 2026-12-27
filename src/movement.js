import {createGridIndex} from './spatial-index.js';
import {RUN_SPEED,MAX_MULTIPLIER} from './player-speed-settings.js';
import {nearSegment, pointInPolygon} from './geo.js';

export const PLAYER_RADIUS = .35;
export const finitePoint = point => Array.isArray(point) && point.length >= 2 && point.every(Number.isFinite);

// X is east, Z is south. The horizontal camera basis stays orthonormal.
export function cameraBasis(yaw){
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  return {cameraRight:[cos,-sin],cameraForward:[-sin,-cos]};
}

export function normalizeMoveInput(right,forward){
  const magnitude=Math.max(1,Math.hypot(right,forward));
  return [right/magnitude,forward/magnitude];
}

export function projectCameraMovement([x,z],yaw){
  const {cameraRight,cameraForward}=cameraBasis(yaw);
  return [x*cameraRight[0]+z*cameraRight[1],x*cameraForward[0]+z*cameraForward[1]];
}

export function movementDelta(right,forward,yaw,speed,dt) {
  if (![right,forward,yaw,speed,dt].every(Number.isFinite) || dt <= 0 || speed <= 0 || (!right && !forward)) return [0, 0];
  const [x,y]=normalizeMoveInput(right,forward);
  const {cameraRight,cameraForward}=cameraBasis(yaw);
  const distance=speed*Math.min(dt,.05);
  const result=cameraRight.map((value,i)=>(x*value+y*cameraForward[i])*distance);
  return finitePoint(result) ? result : [0,0];
}

export function overlapsPolygon(point, polygon, radius) {
  if (pointInPolygon(point, polygon)) return true;
  return polygon.some((a, i) => nearSegment(point, a, polygon[(i + 1) % polygon.length]) <= radius);
}

// Spec 0019: `area(x,z,radius)`, when given, also bounds the walk (the Toronto corridor's playable
// sectors); outside it counts as the region boundary.
export function createWalkTest(features, bbox, {onReject,environment,area}={}) {
  const obstacles=features.filter(f=>['water','building'].includes(f.kind)||f.tags?.leisure==='swimming_pool')
    .map(feature=>({feature,bounds:cameraBoundsOf(feature)}));
  // Spec 0018: grid of candidates (the Toronto box holds about 900 buildings); same order as before.
  const index=createGridIndex(obstacles,o=>o.bounds,32);
  const candidates=(x,z,radius)=>index.near([x,z],radius+.01).map(i=>obstacles[i]);
  function inspect(x,z,radius=PLAYER_RADIUS,current=null){
    let reason=null,feature=null,distance=null;
    if(![x,z,radius].every(Number.isFinite)||radius<0)reason='invalid-coordinate';
    else if(x<=bbox[0]+radius||x>=bbox[2]-radius||z<=bbox[1]+radius||z>=bbox[3]-radius||area&&!area(x,z,radius))reason='region-boundary';
    else for(const {feature:f,bounds:[a,b,c,d]} of candidates(x,z,radius)){
      if(x<a-radius||x>c+radius||z<b-radius||z>d+radius)continue;
      if(!overlapsPolygon([x,z],f.points,radius))continue;
      feature=f;reason=f.kind;distance=Math.min(...f.points.map((p,i)=>nearSegment([x,z],p,f.points[(i+1)%f.points.length])));break;
    }
    const hit=reason===null?environment?.query(x,z,radius):null;
    if(hit){reason=hit.obstacle.kind;distance=hit.distance;}
    return {allowed:reason===null,reason,...(hit?{obstacleId:hit.obstacle.id,sector:hit.obstacle.sector}:{}),osmId:feature?.osmId??feature?.id??null,distanceToEdge:distance,current,destination:[x,z],radius};
  }
  const walk=(x,z,radius=PLAYER_RADIUS,current=null)=>{
    // Preserve the inexpensive boolean path unless diagnostics are requested.
    if(!onReject)return Number.isFinite(x)&&Number.isFinite(z)&&Number.isFinite(radius)&&radius>=0&&
      x>bbox[0]+radius&&x<bbox[2]-radius&&z>bbox[1]+radius&&z<bbox[3]-radius&&(!area||area(x,z,radius))&&
      !environment?.query(x,z,radius)&&!candidates(x,z,radius).some(({feature:f,bounds:[a,b,c,d]})=>x>=a-radius&&x<=c+radius&&z>=b-radius&&z<=d+radius&&overlapsPolygon([x,z],f.points,radius));
    const result=inspect(x,z,radius,current);if(!result.allowed)onReject(result);return result.allowed;
  };
  walk.inspect=inspect;return walk;
}

// Small steps prevent tunnelling; independent axes allow sliding along walls.
// Turns tried, in order, when a step is stopped by a wall that is not along an axis (never a head-on slide past 50°).
const SLIDE_ANGLES = [12, 24, 36, 50];
export function movePlayer(position, delta, canWalk, dt, radius = PLAYER_RADIUS) {
  if (!finitePoint(position)) throw new RangeError('Invalid player position');
  if (!finitePoint(delta) || !Number.isFinite(dt) || dt <= 0) return {position: [...position], speed: 0, heading: null};
  const distance = Math.hypot(...delta);
  // Bound the work per frame while keeping collision probes half a radius apart.
  const maximumDisplacement=RUN_SPEED*MAX_MULTIPLIER*Math.min(dt,.05);
  if (!Number.isFinite(distance) || distance > maximumDisplacement + 1e-9) return {position: [...position], speed: 0, heading: null};
  let [x, z] = position;
  const steps = Math.max(1, Math.ceil(distance / (radius / 2)));
  const sx = delta[0] / steps, sz = delta[1] / steps, stepLength = Math.hypot(sx, sz);
  for (let i = 0; i < steps; i++) {
    const [x0, z0] = [x, z];
    if (canWalk(x + sx, z, radius, [x,z])) x += sx;
    if (canWalk(x, z + sz, radius, [x,z])) z += sz;
    // Spec 0183: a wall that is not along an axis (a slanted facade) stops a straight walk along the other axis cold. When the step made
    // almost no progress, slide along the wall: the same step turned a little to either side, shorter the more it turns.
    if (stepLength > 1e-9 && Math.hypot(x - x0, z - z0) < stepLength * .25) {
      for (const degrees of SLIDE_ANGLES) {
        const angle = degrees * Math.PI / 180, c = Math.cos(angle), n = Math.sin(angle);
        const slid = [1, -1].map(side => [x0 + (sx * c - side * sz * n) * c, z0 + (side * sx * n + sz * c) * c]).find(([tx, tz]) => canWalk(tx, tz, radius, [x0, z0]));
        if (slid) { [x, z] = slid; break; }
      }
    }
  }
  const dx = x - position[0], dz = z - position[1];
  const executed = Math.hypot(dx, dz);
  return {position: [x, z], speed: executed / dt, heading: executed > 1e-6 ? Math.atan2(-dx, -dz) : null};
}

// Storeys assumed when OSM gives neither height nor building:levels. These are
// visual/collision estimates by building type, not surveyed heights.
const defaultLevels = {garage: 1, garages: 1, shed: 1, carport: 1, apartments: 4};
export function buildingHeight(tags = {}) {
  const height = Number.parseFloat(tags.height);
  const levels = Number.parseFloat(tags['building:levels']);
  const assumed = defaultLevels[tags.building] ?? 2;
  return Math.min(42, height > 0 ? height : Math.max(3, (levels > 0 ? levels : assumed) * 3.2));
}

const cameraBounds=new WeakMap();
function cameraBoundsOf(obstacle){
  let bounds=cameraBounds.get(obstacle);
  if(!bounds){
    const xs=obstacle.points.map(point=>point[0]),zs=obstacle.points.map(point=>point[1]);
    bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
    cameraBounds.set(obstacle,bounds);
  }
  return bounds;
}

// Sweep a small camera volume from the player toward the smoothed camera.
// Water is intentionally excluded: only raised buildings obstruct the view.
export function resolveCamera(anchor, desired, buildings, radius = .22, trace, terrain) {
  if (trace) trace.obstacle = null;
  if (![...anchor, ...desired].every(Number.isFinite)) return [...anchor];
  const delta = desired.map((v, i) => v - anchor[i]);
  const steps = Math.max(1, Math.ceil(Math.hypot(...delta) / .1));
  const candidates=buildings.filter(f=>{
    const [minX,minZ,maxX,maxZ]=cameraBoundsOf(f);
    return minX-radius<=Math.max(anchor[0],desired[0])&&maxX+radius>=Math.min(anchor[0],desired[0])&&
      minZ-radius<=Math.max(anchor[2],desired[2])&&maxZ+radius>=Math.min(anchor[2],desired[2]);
  });
  // A volume the anchor already stands in (an arcade, a walkway under a roof) cannot hold the camera
  // back: the boom would collapse onto her. Only volumes she is outside of limit it.
  const around=f=>anchor[1]<=f.height+radius&&anchor[1]>=(f.minHeight??0)-radius&&overlapsPolygon([anchor[0],anchor[2]],f.points,0);
  const outside=candidates.filter(f=>!around(f));
  candidates.length=0;candidates.push(...outside);
  if(!terrain&&!candidates.length&&Math.min(anchor[1],desired[1])>=radius)return desired;
  let safe = [...anchor];
  for (let i = 1; i <= steps; i++) {
    const point = anchor.map((v, axis) => v + delta[axis] * i / steps);
    const obstacle = candidates.find(f => point[1] <= f.height + radius && point[1] >= (f.minHeight??0)-radius &&
      overlapsPolygon([point[0], point[2]], f.points, radius));
    if (point[1] < (terrain?.at(point[0],point[2])??0)+radius || obstacle) {
      if (trace) trace.obstacle = obstacle ?? {kind:'ground'};
      break;
    }
    safe = point;
  }
  return safe;
}

export function frameTiming(now, previous) {
  const elapsed = (now - previous) / 1000;
  const real = Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0;
  return {real, simulation: Math.min(.05, real)};
}

export function frameMetrics(frames, seconds) {
  return seconds > 0 && frames > 0 ? {fps: frames / seconds, milliseconds: seconds * 1000 / frames} : {fps: 0, milliseconds: 0};
}
