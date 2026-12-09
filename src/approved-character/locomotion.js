export const requiredClips = ['Idle','Walk','Run','Sprint','Start','Stop','Turn'];
export const transitionClips = new Set(['Start','Stop','Turn']);
export const strideSpeeds = {
  Walk:.215/(29/24*.62),
  Run:.255/(20/24*.50),
  Sprint:.31/(17/24*.44),
};

export function selectClip(active, elapsed, speed, sprinting, multiplier, yawDelta) {
  const moving = speed>.10;
  if (moving) {
    if (active==='Idle' || active==='Turn' || active==='Stop') return 'Start';
    if (active==='Start' && elapsed<.36/Math.min(multiplier,6)) return 'Start';
    if (!sprinting) return 'Walk';
    return multiplier>=1.5 && speed>6.5 ? 'Sprint' : 'Run';
  }
  if (active in strideSpeeds || active==='Start') return 'Stop';
  if (active==='Stop' && elapsed<.54) return 'Stop';
  if (active==='Turn' && elapsed<.55) return 'Turn';
  if (Math.abs(yawDelta)>.012) return 'Turn';
  return 'Idle';
}
