import {MathUtils, Quaternion, Vector3} from 'three';

// Turning on the spot, the way people do it: the feet stay planted while the
// body twists, and once a foot is twisted too far it lifts and lands under the
// body again. The legs are solved by IK to world-space foot targets (the same
// two-bone solve `FootIK` uses), on top of whatever the clip is playing.

// Twist (rad) a planted foot tolerates while the body is turning (~43°), the
// twist that still triggers a final step once the body has stopped, and the
// step's length in seconds and lift in metres.
export const STEP_LAG = .75;
export const STEP_SETTLE = .1;
export const STEP_SECONDS = .26;
export const STEP_LIFT = .07;
// How fast the IK takes over from (or hands back to) the clip, per second.
const ENGAGE_RATE = 14;
// Body yaw rate (rad/s) above which the body counts as "turning".
const TURNING_RATE = .25;

const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
export const stepEase = s => { const x = Math.min(1, Math.max(0, s)); return x * x * (3 - 2 * x); };

// Which foot (0 or 1) should step now, or -1. At most one foot is in the air,
// so the body is always carried by at least one planted foot. The foot with the
// larger twist goes first. `lags` are the feet's twists in radians.
export function chooseStep(lags, stepping, turning, {lag = STEP_LAG, settle = STEP_SETTLE} = {}) {
  if (stepping[0] || stepping[1]) return -1;
  const a = Math.abs(lags[0]), b = Math.abs(lags[1]);
  if (Math.max(a, b) <= (turning ? lag : settle)) return -1;
  return a >= b ? 0 : 1;
}

export class TurnSteps {
  constructor(footIK) {
    this.ik = footIK;
    this.legs = footIK.feet.map(() => ({
      planted: new Vector3(), yaw: 0, stepping: false, time: 0, from: new Vector3(), fromLag: 0,
    }));
    this.lags = [0, 0];
    this.stepping = [false, false];
    this.home = new Vector3();
    this.target = new Vector3();
    this.hip = new Vector3();
    this.knee = new Vector3();
    this.direction = new Vector3();
    this.pole = new Vector3();
    this.middle = new Vector3();
    this.ankle = new Vector3();
    this.toe = new Vector3();
    this.reset();
  }

  reset() {
    this.engaged = false;
    this.weight = 0;
    this.steps = 0;
    this.previousYaw = 0;
    for (const leg of this.legs) { leg.stepping = false; leg.time = 0; }
    this.stepping[0] = this.stepping[1] = false;
    this.lags[0] = this.lags[1] = 0;
  }

  // Call after the clip (and gesture) are posed, before springs. `want` is true
  // while the body should be turning on the spot; `bodyYaw` is the world yaw of
  // the body (the same value that rotates the visual group).
  update(dt, root, terrain, want, bodyYaw) {
    const {ik, legs, lags, stepping, home, target} = this;
    if (!this.engaged) {
      if (!want) return;
      this.engaged = true;
      this.previousYaw = bodyYaw;
      legs.forEach((leg, i) => {
        ik.feet[i].ankle.getWorldPosition(leg.planted);
        leg.yaw = bodyYaw; leg.stepping = false; lags[i] = 0; stepping[i] = false;
      });
    }
    this.weight = MathUtils.damp(this.weight, want ? 1 : 0, ENGAGE_RATE, dt);
    if (!want && this.weight < .01) { this.reset(); return; }
    const rate = dt > 0 ? Math.abs(wrap(bodyYaw - this.previousYaw)) / dt : 0;
    this.previousYaw = bodyYaw;
    legs.forEach((leg, i) => { lags[i] = leg.stepping ? lags[i] : wrap(leg.yaw - bodyYaw); stepping[i] = leg.stepping; });
    const start = chooseStep(lags, stepping, rate > TURNING_RATE);
    if (start >= 0) {
      const leg = legs[start];
      leg.stepping = true; leg.time = 0; leg.from.copy(leg.planted); leg.fromLag = lags[start];
      stepping[start] = true;
      this.steps++;
    }
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i], foot = ik.feet[i];
      foot.ankle.getWorldPosition(home); // where the clip puts this foot under the turned body
      const ground = (terrain?.at(home.x, home.z) ?? root.position.y) + .078 * ik.scale;
      let lag = lags[i], lift = 0;
      if (leg.stepping) {
        leg.time += dt;
        const s = Math.min(1, leg.time / STEP_SECONDS), e = stepEase(s);
        target.lerpVectors(leg.from, home, e);
        lag = leg.fromLag * (1 - e);
        lift = Math.sin(Math.PI * s) * STEP_LIFT;
        lags[i] = lag;
        if (s >= 1) {
          leg.stepping = false; stepping[i] = false;
          leg.planted.copy(home); leg.planted.y = ground; leg.yaw = bodyYaw; lags[i] = 0;
        }
      } else target.copy(leg.planted);
      target.y = ground + lift;
      this.solve(foot, target, lag, this.weight, lift);
    }
  }

  // Two-bone IK to `target`, then lay the foot flat, twisted `lag` about the vertical.
  solve(foot, target, lag, weight, lift) {
    const {ik, hip, knee, direction, pole, middle, ankle, toe} = this;
    const {thigh, shin, ankle: bone, toe: toeBone, first, second} = foot;
    thigh.getWorldPosition(hip);
    shin.getWorldPosition(knee);
    direction.copy(target).sub(hip);
    const reach = MathUtils.clamp(direction.length(), Math.abs(first - second) + .02 * ik.scale, first + second - .018 * ik.scale);
    direction.normalize();
    target.copy(hip).addScaledVector(direction, reach);
    const along = (first * first - second * second + reach * reach) / (2 * reach);
    pole.copy(knee).sub(hip);
    pole.addScaledVector(direction, -direction.dot(pole));
    if (pole.lengthSq() < 1e-8) pole.set(0, 0, 1);
    middle.copy(hip).addScaledVector(direction, along)
      .addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, first * first - along * along)));
    ik.pointBone(thigh, shin, middle, weight);
    ik.pointBone(shin, bone, target, weight);
    bone.getWorldPosition(ankle);
    toeBone.getWorldPosition(toe).sub(ankle);
    const cos = Math.cos(lag), sin = Math.sin(lag);
    middle.set(ankle.x + toe.x * cos + toe.z * sin, target.y - (.078 - .032) * ik.scale, ankle.z - toe.x * sin + toe.z * cos);
    ik.pointBone(bone, toeBone, middle, weight * .9);
  }
}
