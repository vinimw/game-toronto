import * as THREE from 'three';

// The approved model has no facial bones or morph targets and its face is
// baked into one atlas texture. The smile is therefore a small lens-shaped
// mouth parented to the Head bone, shown only while greeting.
// Units are Head-bone local (model space, before the avatar scale).
const MOUTH = {x:-.004, y:.0175, z:.047, bend:.007, halfWidth:.0235, corner:.0075, thickness:.0055, segments:10};

export function createSmile(head) {
  const {halfWidth, corner, thickness, segments, bend} = MOUTH;
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments * 2 - 1;
    const upper = corner * u * u;
    const lower = upper - thickness * Math.max(0, 1 - u * u) ** .8;
    positions.set([u * halfWidth, upper, -bend * u * u, u * halfWidth, lower, -bend * u * u], i * 6);
    if (i < segments) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({color:0xa8444c, transparent:true, opacity:0,
    depthWrite:false, depthTest:false, side:THREE.DoubleSide});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'greeting-smile';
  mesh.position.set(MOUTH.x, MOUTH.y, MOUTH.z);
  mesh.renderOrder = 10; // drawn over the baked face: it only shows while she faces the camera
  mesh.visible = false;
  mesh.frustumCulled = false;
  head.add(mesh);
  return mesh;
}

export function setSmile(mesh, amount) {
  mesh.visible = amount > .01;
  mesh.material.opacity = Math.min(1, amount * 1.4);
  mesh.scale.set(.6 + .4 * amount, .5 + .5 * amount, 1);
}

// Rotations of the right arm, written in world axes so they read the
// same however the avatar is turned. Each bone gets the world rotation applied
// on top of whatever the animation mixer produced this frame.
const LIFT = 1.3, ROLL = 1.35, BEND = 1.9, FORWARD = .18, WAGGLE = .24, HAND_WAGGLE = 0;

export class GreetingBones {
  constructor(bones) {
    this.upper = bones.get('UpperArm.R');
    this.fore = bones.get('Forearm.R');
        this.axis = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.along = new THREE.Vector3();
    this.elbow = new THREE.Vector3();
    // Three.js's mixer only rewrites a bone when its animated value changed since
    // the previous update (e.g. never on a zero-length frame), so what this
    // class adds must be taken back before every update or it would stack up.
    this.saved = [new THREE.Quaternion(), new THREE.Quaternion()];
    this.dirty = false;
    this.parent = new THREE.Quaternion();
    this.spin = new THREE.Quaternion();
    this.local = new THREE.Quaternion();
  }

  // Rotates `bone` by `angle` about the world axis currently in `this.axis`.
  turn(bone, angle) {
    if (Math.abs(angle) < 1e-5) return;
    bone.parent.getWorldQuaternion(this.parent);
    this.spin.setFromAxisAngle(this.axis, angle);
    this.local.copy(this.parent).invert().multiply(this.spin).multiply(this.parent);
    bone.quaternion.premultiply(this.local);
    bone.updateWorldMatrix(false, false);
  }

  // Puts the arm back exactly as the animation left it. Call before `mixer.update`.
  restore() {
    if (!this.dirty) return;
    this.upper.quaternion.copy(this.saved[0]);
    this.fore.quaternion.copy(this.saved[1]);
    this.dirty = false;
  }

  // `yaw`: world heading the avatar is currently facing (0 faces -Z).
  // World matrices must be current when this is called.
  apply(pose, yaw) {
    const {axis, right, up} = this;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    if (!this.dirty) {
      this.saved[0].copy(this.upper.quaternion);
      this.saved[1].copy(this.fore.quaternion);
      this.dirty = true;
    }
    // Forward line of the avatar: turning an arm about it lifts it sideways.
    right.set(cos, 0, -sin);
    axis.set(sin, 0, cos);
    this.turn(this.upper, pose.raise * LIFT);
    // Swing the raised arm toward the viewer about the vertical axis.
    axis.copy(up);
    this.turn(this.upper, pose.raise * FORWARD);
    // Roll the upper arm about its own length so the elbow hinge ends up
    // facing forward; bending it then folds the forearm straight up. Bending
    // about any other axis twists the forearm and wrist skin.
    this.upper.getWorldPosition(this.elbow);
    this.fore.getWorldPosition(this.along);
    axis.copy(this.along).sub(this.elbow).normalize();
    this.turn(this.upper, pose.raise * ROLL);
    axis.set(sin, 0, cos);
    this.turn(this.fore, pose.raise * BEND + pose.wave * WAGGLE);
  }
}
