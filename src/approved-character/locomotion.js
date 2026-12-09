import {WALK_SPEED,RUN_SPEED} from '../player-speed-settings.js';

export const requiredClips = ['Idle','Walk','Run','Sprint','Start','Stop','Turn'];
export const transitionClips = new Set(['Start','Stop','Turn']);
export const strideSpeeds = {
  Walk:.215/(29/24*.62),
  Run:.255/(20/24*.50),
  Sprint:.31/(17/24*.44),
};

// Stride matching. The game moves far faster than the clips' own legs cover the
// ground (Walk is 5.1 m/s, a clip foot pushes back at ~0.5 m/s), so the feet slid.
// A planted foot can only travel as far as the leg reaches: `strideReach` is how
// far (metres) it can be ahead of, and behind, the body. The stance of one step
// is then at most 2*reach of ground travel, which fixes the cadence needed at
// each speed (`rateCap` bounds it). `stanceFraction` and `cycleSeconds` come from
// the clips (cycle at rate 1, loop seam trimmed).
export const strideReach = {Walk:.46, Run:.5, Sprint:.52};
export const rateCap = {Walk:2.0, Run:2.2, Sprint:2.4};
export const stanceFraction = {Walk:.62, Run:.50, Sprint:.44};
export const cycleSeconds = {Walk:29/24, Run:20/24, Sprint:17/24};
export const minimumRate = .24;

// The pace before stride matching, kept for comparing in the browser (?stride=off).
export function legacyPlaybackRate(clip, actualSpeed) {
  const reference = clip==='Walk' ? WALK_SPEED : RUN_SPEED;
  const pace = clip==='Walk' ? 1.20 : clip==='Run' ? 1.34 : clip==='Sprint' ? 1.50 : 0;
  return pace ? Math.max(.24,Math.min(1.75,actualSpeed/reference*pace)) : 1;
}

export function playbackRate(clip, actualSpeed) {
  if (!(clip in strideReach)) return 1;
  const reference = clip==='Walk' ? WALK_SPEED : RUN_SPEED;
  const pace = actualSpeed/reference*(clip==='Walk' ? 1.20 : clip==='Run' ? 1.34 : 1.50);
  const matched = actualSpeed*stanceFraction[clip]*cycleSeconds[clip]/(2*strideReach[clip]);
  return Math.max(minimumRate,Math.min(rateCap[clip],Math.max(pace,matched)));
}

export function selectClip(active, elapsed, speed, sprinting, multiplier, yawDelta) {
  const moving = speed>.10;
  if (moving) {
    // The controller already moves on the first frame at full keyboard speed.
    // Only use the anticipatory pose for a gentle analog start.
    const gentleStart = !sprinting && speed*multiplier<WALK_SPEED*.25;
    if (gentleStart && (active==='Idle' || active==='Turn' || active==='Stop')) return 'Start';
    if (gentleStart && active==='Start' && elapsed<.12) return 'Start';
    if (!sprinting) return 'Walk';
    return multiplier>=1.5 && speed>6.5 ? 'Sprint' : 'Run';
  }
  if (active in strideSpeeds || active==='Start') return 'Stop';
  if (active==='Stop' && elapsed<.54) return 'Stop';
  if (active==='Turn' && elapsed<.55) return 'Turn';
  if (Math.abs(yawDelta)>.012) return 'Turn';
  return 'Idle';
}
