import {MathUtils, Vector3} from 'three';
import {strideReach, stanceFraction} from './locomotion.js';

// Locomotion foot planting that matches the ground speed. A planted foot stays
// fixed in the world for the whole stance; it is planted ahead of the body, so
// mid-stance it is under the body and at the end it is behind, and the swing foot
// travels to where the body will have carried the next plant. Where the stance
// would need more reach than a leg has, the foot gives up and drags along the
// ground (a smaller slide than the clip's own, which barely moves the foot).

const smooth = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
// How fast the IK takes over from (or hands back to) the clip, per second.
const ENGAGE_RATE = 14;

export class StrideFeet {
  constructor(footIK) {
    this.ik = footIK;
    this.legs = footIK.feet.map(() => ({contact: false, planted: new Vector3(), from: new Vector3()}));
    this.animated = new Vector3();
    this.target = new Vector3();
    this.reset();
  }

  reset() {
    this.weight = 0;
    this.engaged = false;
    this.sliding = 0;
    this.legs.forEach(leg => { leg.contact = false; });
  }

  // `want`: a locomotion clip is playing. `cycle`: seconds one full cycle takes
  // at the current rate. `dir`: unit travel direction on the ground.
  update(dt, root, terrain, want, clip, phase, cycle, speed, dir) {
    const {ik, legs, animated, target} = this;
    if (!want || !(clip in strideReach) || !(cycle > 0)) {
      if (this.engaged) {
        this.weight = MathUtils.damp(this.weight, 0, ENGAGE_RATE, dt);
        if (this.weight < .01) { this.reset(); return; }
      } else return;
    } else this.weight = MathUtils.damp(this.weight, 1, ENGAGE_RATE, dt);
    const stance = stanceFraction[clip] ?? .5, reach = strideReach[clip] ?? .45;
    const stanceSeconds = stance * cycle, swingSeconds = (1 - stance) * cycle;
    // Plant this far ahead of the body so the stance is centred under it.
    const ahead = Math.min(reach, speed * stanceSeconds / 2);
    const ground = .078 * ik.scale;
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i], foot = ik.feet[i];
      foot.ankle.getWorldPosition(animated);
      const rx = animated.x - root.position.x, rz = animated.z - root.position.z;
      const forward = rx * dir.x + rz * dir.z;
      const sideX = rx - forward * dir.x, sideZ = rz - forward * dir.z;
      const y = (terrain?.at(animated.x, animated.z) ?? root.position.y) + ground;
      if (!this.engaged) { leg.planted.copy(animated); leg.from.copy(animated); }
      const position = (phase + foot.phase) % 1;
      if (position < stance) {
        if (!leg.contact) {
          leg.contact = true;
          leg.planted.set(root.position.x + dir.x * ahead + sideX, y, root.position.z + dir.z * ahead + sideZ);
        }
        // Out of reach behind the body the foot has to drag along the ground.
        const behind = (leg.planted.x - root.position.x) * dir.x + (leg.planted.z - root.position.z) * dir.z + reach;
        if (behind < 0) {
          leg.planted.x -= behind * dir.x; leg.planted.z -= behind * dir.z;
          this.sliding++;
        }
        target.copy(leg.planted);
        target.y = y;
      } else {
        if (leg.contact) { leg.contact = false; leg.from.copy(leg.planted); }
        const s = (position - stance) / (1 - stance), remaining = (1 - s) * swingSeconds;
        const landX = root.position.x + dir.x * speed * remaining + dir.x * ahead + sideX;
        const landZ = root.position.z + dir.z * speed * remaining + dir.z * ahead + sideZ;
        const e = smooth(s);
        target.set(leg.from.x + (landX - leg.from.x) * e, Math.max(animated.y, y), leg.from.z + (landZ - leg.from.z) * e);
      }
      ik.solveLeg(foot, target, this.weight, 0);
    }
    this.engaged = true;
  }
}
