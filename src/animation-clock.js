// Spec 0076 (V10): one shared clock (seconds) for the small vertex-shader animations (flags, fountains). A single requestAnimationFrame
// loop writes one uniform object that every animated material reads, so an animated thing costs no per-frame JavaScript of its own.
export const clock={value:0};
let started=false;
export function startClock(){
  if(started||typeof requestAnimationFrame==='undefined')return clock;
  started=true;
  const tick=now=>{clock.value=now/1000;requestAnimationFrame(tick);};
  requestAnimationFrame(tick);
  return clock;
}
