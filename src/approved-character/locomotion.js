import {WALK_SPEED,RUN_SPEED} from '../player-speed-settings.js';

export const requiredClips = ['Idle','Walk','Run','Sprint','Start','Stop','Turn'];
export const transitionClips = new Set(['Start','Stop','Turn']);
export const strideSpeeds = {
  Walk:.215/(29/24*.62),
  Run:.255/(20/24*.50),
  Sprint:.31/(17/24*.44),
};

export function playbackRate(clip, actualSpeed) {
  const reference = clip==='Walk' ? WALK_SPEED : RUN_SPEED;
  const pace = clip==='Walk' ? 1.20 : clip==='Run' ? 1.34 : clip==='Sprint' ? 1.50 : 0;
  return pace ? Math.max(.24,Math.min(1.75,actualSpeed/reference*pace)) : 1;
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
