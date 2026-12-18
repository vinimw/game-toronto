import {Quaternion, Vector3} from 'three';

const up = new Vector3(0, 1, 0);

export class Springs {
  constructor(bones, config, scale) {
    this.scale = scale;
    this.groups = ['hair', 'cloth'].map(category => {
      const settings = config[category];
      return settings.chains.flatMap(chain => chain.map((name, i) => {
        const bone = bones.get(name);
        const length = bones.get(chain[i + 1])?.position.length() ?? (category === 'hair' ? .105 : .06);
        return {bone, rest:bone.quaternion.clone(), length:length*scale,
          tip:new Vector3(), velocity:new Vector3(), ready:false, settings, limit:settings.limits?.[i]??settings.limit};
      }));
    });
    this.colliders = config.colliders.map(({bone, offset, radius}) => ({
      bone:bones.get(bone), offset:new Vector3(...offset), center:new Vector3(), radius:radius*scale,
    }));
    this.lastPosition = null;
    this.translation = new Vector3();
    this.origin = new Vector3();
    this.axis = new Vector3();
    this.target = new Vector3();
    this.previous = new Vector3();
    this.force = new Vector3();
    this.direction = new Vector3();
    this.rotation = new Quaternion();
    this.delta = new Quaternion();
    this.local = new Quaternion();
  }

  reset() {
    this.lastPosition = null;
    for (const nodes of this.groups) for (const node of nodes) this.resetNode(node);
  }

  resetNode(node) {
    node.ready = false;
    node.velocity.set(0, 0, 0);
    node.bone.quaternion.copy(node.rest);
  }

  update(dt, time, quality, position) {
    if (!(dt > 0)) return;
    // Remove horizontal scene translation from the hair simulation. Head bob,
    // footstep height and turns still move the bones relative to their tips.
    if (this.lastPosition) {
      this.translation.subVectors(position,this.lastPosition);
      this.translation.y=0;
      for (const node of this.groups[0]) if (node.ready) node.tip.add(this.translation);
      this.lastPosition.copy(position);
    } else {
      this.lastPosition=position.clone();
    }
    const high = quality === 'high';
    const low = quality === 'low';
    const substeps = Math.ceil(dt*(high?120:60));
    const h = dt/substeps;
    const {origin, axis, target, previous, force, direction, rotation, delta, local} = this;
    // The colliders are on animated bones outside the spring chains.
    if (!low) for (const collider of this.colliders) {
      collider.bone.localToWorld(collider.center.copy(collider.offset));
    }
    for (let step = 0; step < substeps; step++) {
      for (let group = 0; group < this.groups.length; group++) {
        for (const node of this.groups[group]) {
          const {bone, rest, length, tip, velocity, settings, limit} = node;
          if (low && group === 1) {
            this.resetNode(node);
            continue;
          }
          bone.quaternion.copy(rest);
          bone.updateWorldMatrix(true, false);
          bone.getWorldPosition(origin);
          bone.getWorldQuaternion(rotation);
          axis.copy(up).applyQuaternion(rotation);
          target.copy(origin).addScaledVector(axis, length);
          if (!node.ready) tip.copy(target);
          node.ready = true;
          previous.copy(tip);
          force.copy(target).sub(tip).multiplyScalar(settings.stiffness);
          force.y -= settings.gravity*this.scale;
          if (group === 1) {
            const wind = .20*this.scale;
            force.x += wind*(.85+.45*Math.sin(time*2.2+origin.y*4/this.scale));
            force.z += wind*.28*Math.sin(time*1.5);
          }
          velocity.addScaledVector(force,h).multiplyScalar(Math.exp(-settings.damping*h));
          tip.addScaledVector(velocity,h);
          for (let pass = 0; pass < (high?3:1); pass++) {
            if (!low && group === 0) for (const collider of this.colliders) {
              direction.copy(tip).sub(collider.center);
              const radius = collider.radius + settings.radius*this.scale;
              if (direction.lengthSq() < radius*radius) {
                if (direction.lengthSq() < 1e-10) direction.copy(axis);
                tip.copy(collider.center).addScaledVector(direction.normalize(),radius);
              }
            }
            direction.copy(tip).sub(origin).normalize();
            if (direction.lengthSq() < 1e-10) direction.copy(axis);
            const angle = axis.angleTo(direction);
            if (angle > limit) {
              delta.setFromUnitVectors(axis,direction);
              local.identity().slerp(delta,limit/angle);
              direction.copy(axis).applyQuaternion(local);
            }
            tip.copy(origin).addScaledVector(direction,length);
          }
          velocity.copy(tip).sub(previous).multiplyScalar(1/h).clampLength(0,3*this.scale);
          delta.setFromUnitVectors(axis,direction.copy(tip).sub(origin).normalize());
          bone.parent.getWorldQuaternion(local);
          bone.quaternion.copy(local.invert().multiply(delta.multiply(rotation)));
          bone.updateWorldMatrix(false,false);
        }
      }
    }
  }
}
