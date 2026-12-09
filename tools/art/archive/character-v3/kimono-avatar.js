import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const weightBetween = THREE.MathUtils.smoothstep;

// Archived binding for the former procedural rig. The study GLB is supplied locally.
export async function createKimonoMesh(root, torso, neck, robe, arms, legs, bindPose, modelUrl) {
  const {scene} = await new GLTFLoader().loadAsync(modelUrl);
  let source;
  scene.traverse(object => {
    if (object.isMesh && object.geometry.hasAttribute('position')) source = object;
  });
  if (!source || !source.geometry.hasAttribute('color')) throw new Error('Kimono mesh or colors missing');

  scene.updateMatrixWorld(true);
  const geometry = source.geometry.clone();
  geometry.applyMatrix4(source.matrixWorld);
  geometry.rotateY(Math.PI);
  geometry.scale(1.23, 1.23, 1.23);
  const position = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  const bones = [torso, neck];
  for (let side = 0; side < 2; side++) {
    const {shoulder, elbow} = arms[side];
    const {hip, knee, ankle} = legs[side];
    bones.push(shoulder, elbow, hip, knee, ankle);
  }

  const robeIndex = bones.push(robe) - 1;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const width = Math.abs(x);
    const offset = i * 4;
    const side = x < 0 ? 2 : 7;

    if (y > 1.66) {
      indices.set([0, 1], offset);
      const head = weightBetween(y, 1.66, 1.76);
      weights.set([1 - head, head], offset);
    } else if (y > .82 && width > .18) {
      indices.set([0, side, side + 1], offset);
      const sleeve = weightBetween(width, .18, .36) * weightBetween(y, .82, 1.00);
      const elbow = weightBetween(width, .28, .46) * (1 - weightBetween(y, 1.14, 1.33));
      weights.set([1 - sleeve, sleeve * (1 - elbow), sleeve * elbow], offset);
    } else {
      const lowerRobe = 1 - weightBetween(y, .67, .99);
      // The sculpted hem overlaps the socks in height. Its burgundy palette
      // identifies fabric in this overlap, so the ankle never pulls the hem.
      const clothColor = weightBetween(color.getX(i) - color.getY(i), .045, .075)
        * (1 - weightBetween(color.getX(i), .22, .40));
      const garment = weightBetween(y, .105, .19);
      const cloth = garment + (1 - garment) * clothColor * weightBetween(y, .10, .125);
      const ankle = 1 - weightBetween(y, .13, .205);
      indices.set([0, robeIndex, side + 3, side + 4], offset);
      weights.set([
        cloth * (1 - lowerRobe),
        cloth * lowerRobe,
        (1 - cloth) * (1 - ankle),
        (1 - cloth) * ankle,
      ], offset);
    }
  }

  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, source.material);
  mesh.name = 'kimono-avatar';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Use the same bounds-independent draw behavior throughout the gait cycle.
  mesh.frustumCulled = false;
  const livePose = bindPose.map(({bone})=>[bone.position.clone(),bone.quaternion.clone()]);
  for (const {bone, position, rotation} of bindPose) {
    bone.position.copy(position);
    bone.quaternion.copy(rotation);
  }
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  bindPose.forEach(({bone}, index)=>{
    bone.position.copy(livePose[index][0]);
    bone.quaternion.copy(livePose[index][1]);
  });
  root.updateMatrixWorld(true);
  return mesh;
}
