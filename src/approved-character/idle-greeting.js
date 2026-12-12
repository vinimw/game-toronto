// Schedule character actions while the player is idle.
// The caller supplies elapsed time and reports when the ground pose is ready.

// Seconds of stillness before the first greeting, and between later ones
// (counted from the moment the previous greeting finished).
export const IDLE_FIRST_DELAY = 5;
export const IDLE_REPEAT_DELAY = IDLE_FIRST_DELAY;
// Length of one greeting, and how long an interrupted one takes to ease out.
export const GREETING_DURATION = 4.9;
export const GREETING_CANCEL_SECONDS = .35;
// Seconds the body takes to turn to the camera (and to turn back).
export const TURN_SECONDS = 1.3;
// When the hand starts to go up.
export const GREETING_RAISE_AT = .8;
// Wave oscillation, in cycles per second, while the hand is up.
export const WAVE_FREQUENCY = 1.6;

const smooth = (from, to, t) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

// Fills `out` with channel values in [0,1] (wave in [-1,1]) for a point in the
// greeting. Every channel is 0 at both ends, so the pose joins the idle clip
// without a pop. `out` is reused: no allocation per frame.
export function greetingPose(time, out = {}) {
  // The body turns over ~1.3 s, long enough for the feet to take real steps.
  out.turn = smooth(0, TURN_SECONDS, time) * (1 - smooth(3.6, 3.6 + TURN_SECONDS, time));
  out.raise = smooth(GREETING_RAISE_AT, 1.5, time) * (1 - smooth(3.3, 4, time));
  const hand = smooth(1.5, 1.8, time) * (1 - smooth(3, 3.3, time));
  out.wave = Math.sin(Math.PI * 2 * WAVE_FREQUENCY * Math.max(0, time - 1.5)) * hand;
  // The smile only lives while she squarely faces the camera: it fades in once
  // the turn has landed and is gone before the body starts turning back.
  out.smile = smooth(TURN_SECONDS, 1.8, time) * (1 - smooth(3, 3.5, time));
  return out;
}

// phase: 'waiting' (counting stillness), 'greeting' (playing) or
// 'cancelling' (the player acted; easing the pose out).
export class IdleGreeting {
  constructor({firstDelay = IDLE_FIRST_DELAY, repeatDelay = IDLE_REPEAT_DELAY,
    duration = GREETING_DURATION, cancelSeconds = GREETING_CANCEL_SECONDS,
    random = Math.random, actions = ['greet','sit','thumbs-up','sleepy']} = {}) {
    this.firstDelay = firstDelay;
    this.repeatDelay = repeatDelay;
    this.duration = duration;
    this.cancelSeconds = cancelSeconds;
    this.random = random;
    this.actions = actions;
    this.lastAction = null;
    this.pose = greetingPose(0);
    this.reset();
  }

  reset() {
    this.phase = 'waiting';
    this.wait = this.firstDelay; // seconds of stillness still needed
    this.next = null;
    this.time = 0;               // seconds into the current greeting
    this.fade = 0;               // 1 while playing, easing to 0 when cancelled
    this.count = 0;              // greetings completed since the last reset
    greetingPose(0, this.pose);
  }

  get active() { return this.phase === 'greeting' || this.phase === 'cancelling'; }
  get wantsSeated() { return this.phase === 'sitting' || (this.phase === 'waiting' && this.next === 'stand'); }

  finish(next) {
    this.phase = 'waiting';
    this.next = next;
    this.time = 0;
    this.fade = 0;
    this.wait = this.repeatDelay;
  }

  start(action) {
    this.lastAction = action;
    this.finish(null);
    if(action==='greet'){
      this.phase='greeting';
      this.fade=1;
    }else if(action==='sit'){
      this.phase='sitting';
    }
  }

  // `still` is true while the player is doing nothing at all.
  update(dt, still, sitPhase = 'standing', busy = false, startExternal) {
    if (!(dt > 0)) dt = 0;
    if (!still) {
      if (this.phase === 'greeting') this.phase = 'cancelling';
      if (this.phase === 'sitting' || this.phase === 'rising') this.phase = 'waiting';
      if(!busy)this.wait = this.firstDelay;
      this.next = null;
      this.count = 0;
    }
    if (this.phase === 'waiting') {
      const ready = this.next === 'stand' ? sitPhase === 'seated' : sitPhase === 'standing';
      if (still && !busy && ready) {
        this.wait -= dt;
        if (this.wait <= 1e-9) {
          if(this.next==='stand'){
            this.phase='rising';
          }else{
            const options=this.actions.filter(action=>action!==this.lastAction
              && (startExternal||action==='greet'||action==='sit'));
            if(options.length){
              const action=options[Math.floor(this.random()*options.length)];
              this.start(action);
              if(action!=='greet'&&action!=='sit')startExternal(action);
            }else{
              this.wait=this.repeatDelay;
            }
          }
        }
      }
    } else if (this.phase === 'greeting') {
      this.time += dt;
      if (this.time >= this.duration) {
        this.finish(null);
        this.count++;
      }
    } else if (this.phase === 'cancelling') {
      this.fade -= dt / this.cancelSeconds;
      if (this.fade <= 0) {
        this.phase = 'waiting';
        this.time = 0;
        this.fade = 0;
      }
    } else if (this.phase === 'sitting' && sitPhase === 'seated') {
      this.finish('stand');
    } else if (this.phase === 'rising' && sitPhase === 'standing') {
      this.finish(null);
    }
    if (!this.active) greetingPose(0, this.pose);
    else {
      const pose = greetingPose(this.time, this.pose);
      const fade = this.fade;
      pose.turn *= fade; pose.raise *= fade; pose.wave *= fade; pose.smile *= fade;
    }
    return this.pose;
  }
}
