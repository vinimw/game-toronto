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

const localProfiles = {
  high: {extent:5, near:.5, far:30, size:512, bias:-.00025, normalBias:.015, radius:1.9},
  balanced: {extent:5, near:.5, far:30, size:256, bias:-.00035, normalBias:.024, radius:1.5},
};

export function createCharacterShadow(scene, sun) {
  const offset = sun.position.clone().sub(sun.target.position).normalize().multiplyScalar(14);
  const entranceOffset = new Vector3(-44,63,-32).normalize().multiplyScalar(14);
  scene.add(sun.target);
  return (position, profile, entrance) => {
    const settings = localProfiles[profile];
    if (!settings) {
      sun.castShadow = false;
      return 'contact';
    }
    const gate = entrance?.evidence.gate.position;
    if (gate && Math.hypot(position.x-gate[0],position.z-gate[1])<25) {
      entrance.anchorShadow(profile);
      sun.castShadow = true;
      return 'entrance';
    }
    // Translating the target and light together keeps the authored sun angle
    // while fitting the shadow map around the current player.
    sun.target.position.copy(position);
    sun.position.copy(position).add(gate ? entranceOffset : offset);
    configureShadowMap(sun.shadow, settings);
    sun.castShadow = true;
    return 'local';
  };
}
