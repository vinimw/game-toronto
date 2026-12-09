import {MathUtils, Quaternion, Vector3} from 'three';

const stance = {Idle:1, Walk:.62, Run:.50, Sprint:.44};

export class FootIK {
  constructor(bones, scale) {
    this.scale = scale;
    this.feet = ['L','R'].map((side,i) => ({
      thigh:bones.get('Thigh.'+side), shin:bones.get('Shin.'+side),
      ankle:bones.get('Foot.'+side), toe:bones.get('Toe.'+side),
      phase:i*.5, weight:0, locked:false, lock:new Vector3(),
    }));
    for (const foot of this.feet) {
      foot.first = foot.shin.position.length()*scale;
      foot.second = foot.ankle.position.length()*scale;
    }
    this.hip = new Vector3();
    this.knee = new Vector3();
    this.position = new Vector3();
    this.target = new Vector3();
    this.direction = new Vector3();
    this.pole = new Vector3();
    this.middle = new Vector3();
    this.origin = new Vector3();
    this.from = new Vector3();
    this.to = new Vector3();
    this.delta = new Quaternion();
    this.rotation = new Quaternion();
    this.local = new Quaternion();
    this.ankleWorld = new Vector3();
    this.toeWorld = new Vector3();
    this.locks = 0;
  }

  reset() {
    this.locks = 0;
    for (const foot of this.feet) {
      foot.locked = false;
      foot.weight = 0;
    }
  }

  pointBone(bone, child, target, weight) {
    const {origin, from, to, delta, rotation, local} = this;
    bone.getWorldPosition(origin);
    child.getWorldPosition(from).sub(origin).normalize();
    to.copy(target).sub(origin).normalize();
    if (from.lengthSq()<1e-8 || to.lengthSq()<1e-8) return;
    delta.setFromUnitVectors(from,to);
    bone.getWorldQuaternion(rotation);
    bone.parent.getWorldQuaternion(local);
    bone.quaternion.slerp(local.invert().multiply(delta.multiply(rotation)),weight);
    bone.updateWorldMatrix(false,false);
  }

  // Two-bone IK of one leg to `target` (the ankle's world position), then the
  // foot laid flat on the ground and twisted `lag` radians about the vertical.
  solveLeg(foot, target, weight, lag = 0) {
    const {hip, knee, direction, pole, middle, ankleWorld, toeWorld, scale} = this;
    const {thigh, shin, ankle, toe, first, second} = foot;
    thigh.getWorldPosition(hip);
    shin.getWorldPosition(knee);
    direction.copy(target).sub(hip);
    const reach = MathUtils.clamp(direction.length(), Math.abs(first - second) + .02 * scale, first + second - .018 * scale);
    direction.normalize();
    target.copy(hip).addScaledVector(direction, reach);
    const along = (first * first - second * second + reach * reach) / (2 * reach);
    pole.copy(knee).sub(hip);
    pole.addScaledVector(direction, -direction.dot(pole));
    if (pole.lengthSq() < 1e-8) pole.set(0, 0, 1);
    middle.copy(hip).addScaledVector(direction, along)
      .addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, first * first - along * along)));
    this.pointBone(thigh, shin, middle, weight);
    this.pointBone(shin, ankle, target, weight);
    ankle.getWorldPosition(ankleWorld);
    toe.getWorldPosition(toeWorld).sub(ankleWorld);
    const cos = Math.cos(lag), sin = Math.sin(lag);
    middle.set(ankleWorld.x + toeWorld.x * cos + toeWorld.z * sin, target.y - (.078 - .032) * scale,
      ankleWorld.z - toeWorld.x * sin + toeWorld.z * cos);
    this.pointBone(ankle, toe, middle, weight * .9);
  }

  update(dt, root, terrain, clip, phase, weight, lockStrength) {
    this.locks = 0;
    if (!(clip in stance) || weight === 0) { this.reset(); return; }
    const {hip,knee,position,target,direction,pole,middle,scale} = this;
    for (const foot of this.feet) {
      const {thigh,shin,ankle,toe,first,second,lock} = foot;
      const contact = (phase+foot.phase)%1 < stance[clip];
      foot.weight = MathUtils.damp(foot.weight,contact?weight:0,18,dt);
      if (!contact && foot.weight<.08) { foot.locked=false; continue; }
      ankle.getWorldPosition(position);
      if (contact && !foot.locked) { lock.copy(position); foot.locked=true; }
      if (!foot.locked) continue;
      target.copy(position).lerp(lock,lockStrength);
      target.y = (terrain?.at(target.x,target.z) ?? root.position.y)+.078*scale;
      if (position.distanceTo(target)>.108*scale) {
        lock.copy(position);
        target.x=position.x;
        target.z=position.z;
        target.y=(terrain?.at(target.x,target.z)??root.position.y)+.078*scale;
        foot.weight*=.75;
      }
      thigh.getWorldPosition(hip);
      shin.getWorldPosition(knee);
      direction.copy(target).sub(hip);
      const reach = MathUtils.clamp(direction.length(),Math.abs(first-second)+.02*scale,first+second-.018*scale);
      direction.normalize();
      target.copy(hip).addScaledVector(direction,reach);
      const along = (first*first-second*second+reach*reach)/(2*reach);
      pole.copy(knee).sub(hip).addScaledVector(direction,-direction.dot(pole));
      if (pole.lengthSq()<1e-8) pole.set(-Math.sin(root.rotation.y),0,-Math.cos(root.rotation.y));
      middle.copy(hip).addScaledVector(direction,along)
        .addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,first*first-along*along)));
      this.pointBone(thigh,shin,middle,foot.weight);
      this.pointBone(shin,ankle,target,foot.weight);
      toe.getWorldPosition(middle);
      middle.y=(terrain?.at(middle.x,middle.z)??root.position.y)+.032*scale;
      this.pointBone(ankle,toe,middle,foot.weight*.8);
      if (contact && foot.weight>.3) this.locks++;
    }
  }
}
