// Spec 0160: the one game clock. The day and night cycle owns this module; the HUD only reads it.
// Shape agreed between both changes: read() -> {hours 0-23, minutes 0-59, period, date}.
// Until the cycle lands this is a fixed afternoon on today's date, so the HUD stands on its own.
export const PERIODS=['Morning','Afternoon','Evening','Night'];
export const gameClock={
  read(){return {hours:14,minutes:35,period:'Afternoon',date:new Date()};},
};
