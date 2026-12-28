// Spec 0234: local discovery hours belong to the memory data and use the game's clock, never the device's time.
// Start is inclusive, end exclusive. A window crossing midnight covers both sides of the day boundary.
export function memoryAvailableAt(memory,hour){
  const window=memory.timeWindow;
  if(!window)return true;
  if(!Number.isFinite(hour))return false;
  const h=((hour%24)+24)%24;
  return window.start<window.end?h>=window.start&&h<window.end:h>=window.start||h<window.end;
}
const time=hour=>{
  const minutes=Math.round(hour*60);
  return `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
};
export function memoryHoursNotice(memory){
  const {start,end}=memory.timeWindow;
  return [`Hmm... there's a secret memory here, but it only unlocks between **${time(start)} and ${time(end)}**, by the game clock.`,
    "Come back during those hours, and let's discover it together!"];
}
