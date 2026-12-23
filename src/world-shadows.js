import {ShaderChunk, Vector3} from 'three';

// The sun shadow only covers a box around the player. Without a fade, shadows
// end at its border like a mask. Fade them out radially near the border so
// they dissolve into plain light. Patched once, before any program compiles;
// point-light shadows (a different function) are left alone.
export const shadowEdgeFade = {start: .5, end: .96};
export function patchShadowEdgeFade(chunk = ShaderChunk) {
  const source = chunk.shadowmap_pars_fragment;
  if (source.includes('shadowEdgeFade')) return true;
  const split = source.indexOf('float getPointShadow');
  const head = split < 0 ? source : source.slice(0, split), tail = split < 0 ? '' : source.slice(split);
  const original = 'return mix( 1.0, shadow, shadowIntensity );';
  if (!head.includes(original)) return false;
  const faded = `// shadowEdgeFade
			float shadowEdgeFade = 1.0 - smoothstep( ${shadowEdgeFade.start.toFixed(2)}, ${shadowEdgeFade.end.toFixed(2)}, length( shadowCoord.xy * 2.0 - 1.0 ) );
			return mix( 1.0, mix( 1.0, shadow, shadowEdgeFade ), shadowIntensity );`;
  chunk.shadowmap_pars_fragment = head.split(original).join(faded) + tail;
  return true;
}
patchShadowEdgeFade();

export function configureShadowMap(shadow, {extent, near, far, size, bias, normalBias, radius}) {
  if (shadow.mapSize.x !== size || shadow.mapSize.y !== size) {
    shadow.dispose();
    shadow.map = null;
    shadow.mapPass = null;
    shadow.mapSize.set(size, size);
  }
  const camera = shadow.camera;
  if (camera.right !== extent || camera.near !== near || camera.far !== far) {
    camera.left = camera.bottom = -extent;
    camera.right = camera.top = extent;
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }
  shadow.bias = bias;
  shadow.normalBias = normalBias;
  shadow.radius = radius;
}

// One sun shadow follows the player everywhere, trees and gate included. It
// replaces the old entrance-anchored map and the 10 m local map: switching
// between them resized the map and made tree shadows pop in and out.
const followProfiles = {
  high: {extent:34, near:10, far:190, size:2048, bias:-.0002, normalBias:.06, radius:2},
  balanced: {extent:30, near:10, far:190, size:1536, bias:-.0003, normalBias:.07, radius:1.6},
};
const lightDistance = 90;

// `fixedDirection` (toward the sun) lets a scene use one steeper sun everywhere;
// the old entrance zone used it while the rest of the park used the authored
// angle, so both light and shadows changed when crossing 25 m from the gate.
export function createCharacterShadow(scene, sun, fixedDirection = null) {
  const authored = (fixedDirection ?? sun.position.clone().sub(sun.target.position)).clone().normalize();
  const direction = new Vector3(), right = new Vector3(), up = new Vector3();
  // Spec 0114: the sunset of Riverdale Park lowers the sun; null brings the authored one back.
  const setDirection = toward => {
    direction.copy(toward ?? authored).normalize();
    right.crossVectors(new Vector3(0,1,0), direction).normalize();
    up.crossVectors(direction, right).normalize();
  };
  setDirection(null);
  const snapped = new Vector3();
  scene.add(sun.target);
  const follow = (position, profile) => {
    const settings = followProfiles[profile];
    if (!settings) {
      sun.castShadow = false;
      return 'contact';
    }
    // Snapping the target to whole shadow texels along the light's axes keeps
    // shadow edges from crawling while the player moves. The sun angle is the
    // authored one.
    const texel = 2*settings.extent/settings.size;
    snapped.copy(position);
    for (const axis of [right, up]) {
      const along = position.dot(axis);
      snapped.addScaledVector(axis, Math.round(along/texel)*texel - along);
    }
    sun.target.position.copy(snapped);
    sun.position.copy(snapped).addScaledVector(direction, lightDistance);
    configureShadowMap(sun.shadow, settings);
    sun.castShadow = true;
    return 'local';
  };
  follow.authored = authored; // Spec 0119: the sunset's light fades in from it
  follow.setDirection = toward => {
    setDirection(toward);
    sun.position.copy(sun.target.position).addScaledVector(direction, lightDistance); // the light of a quality with no shadow
  };
  return follow;
}
