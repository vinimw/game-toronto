import {Vector3} from 'three';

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
  const direction = (fixedDirection ?? sun.position.clone().sub(sun.target.position)).clone().normalize();
  const right = new Vector3().crossVectors(new Vector3(0,1,0), direction).normalize();
  const up = new Vector3().crossVectors(direction, right).normalize();
  const snapped = new Vector3();
  scene.add(sun.target);
  return (position, profile) => {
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
}
