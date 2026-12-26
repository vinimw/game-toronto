// Spec 0153: the game's clock. One source of truth for the time of day, the calendar day and the period of the day. The sky, the lights
// (src/day-night.js), the clock pill of the HUD and the save all read it. Pure logic: no DOM, no three.js.
//
// A game day is not even. The day half (DAY_START to DAY_END, 12 game hours) takes `dayMinutes` of real time and the night half (the other
// 12 game hours) takes `nightMinutes`, so the night is shorter than the day and passes faster. Change CLOCK_PACE to tune it.
export const CLOCK_PACE={dayMinutes:16,nightMinutes:8,DAY_START:7,DAY_END:19};
// A new journey starts at noon on this calendar day (Wednesday, December 23).
export const CLOCK_START={year:2026,month:11,day:23,hour:12};
// Periods of the day, as the HUD shows them. [name, first hour]. The sky does not use them: it moves gradually through dawn and dusk.
export const PERIODS=['Morning','Afternoon','Evening','Night']; // the names the HUD may show
const PERIOD_STARTS=[['Night',0],['Morning',6],['Afternoon',12],['Evening',17],['Night',21]];

export function periodAt(hour){
  const h=((hour%24)+24)%24;let name='Night';
  for(const [period,from] of PERIOD_STARTS)if(h>=from)name=period;
  return name;
}
const isDayHour=(hour,pace)=>hour>=pace.DAY_START&&hour<pace.DAY_END;
// Game hours that pass per real second at this hour.
export function hoursPerSecond(hour,pace=CLOCK_PACE){
  const dayHours=pace.DAY_END-pace.DAY_START;
  return isDayHour(hour,pace)?dayHours/(pace.dayMinutes*60):(24-dayHours)/(pace.nightMinutes*60);
}
// Game hours until the pace changes (the next DAY_START or DAY_END).
function untilPaceChange(hour,pace){
  if(isDayHour(hour,pace))return pace.DAY_END-hour;
  return hour>=pace.DAY_END?24-hour+pace.DAY_START:pace.DAY_START-hour;
}

// "21", "21:30" or "21.5" as hours, or null.
export function parseHour(text){
  const match=String(text??'').trim().match(/^(\d{1,2})(?::(\d{2})|\.(\d+))?$/);
  if(!match)return null;
  const hour=Number(match[1])+(match[2]?Number(match[2])/60:match[3]?Number('0.'+match[3]):0);
  return hour>=0&&hour<24?hour:null;
}

export function createGameClock({pace=CLOCK_PACE,start=CLOCK_START}={}){
  let day=0,hour=start.hour,held=false,cache=null;
  const base=()=>new Date(start.year,start.month,start.day);
  const norm=()=>{while(hour>=24){hour-=24;day++;}while(hour<0){hour+=24;day=Math.max(0,day-1);}};
  return {
    pace,
    // Called once a frame with the seconds of real time that passed (0 while the world is paused).
    advance(seconds){
      if(held||!(seconds>0))return;
      let left=Math.min(seconds,5); // a long stall (a hidden tab) never skips a whole night
      while(left>1e-9){
        const rate=hoursPerSecond(hour,pace),room=untilPaceChange(hour,pace),needed=room/rate;
        if(needed>left){hour+=rate*left;left=0;}else{hour+=room+1e-6;left-=needed;}
        norm();
      }
    },
    get hour(){return hour;},
    get day(){return day;},
    get held(){return held;},
    // For test links (`?hour=21:30`): jump to an hour of the same day; `hold` stops the clock there.
    setHour(next,{hold=false}={}){if(Number.isFinite(next)){hour=((next%24)+24)%24;held=hold;}},
    // The shape the HUD reads: whole hours and minutes, the period and the calendar date. Cheap: the same object until the minute changes.
    read(){
      const total=Math.floor(hour*60)%1440;
      if(!cache||cache.total!==total||cache.day!==day){
        const date=base();date.setDate(date.getDate()+day);date.setHours(Math.floor(total/60),total%60,0,0);
        cache={total,day,value:{hours:Math.floor(total/60),minutes:total%60,period:periodAt(total/60),date}};
      }
      return cache.value;
    },
    // What a save keeps. A journey continued on another device resumes at the game time it was saved at: the game's time belongs to
    // the journey, not to the device or to the real clock.
    save(){return {day,hour:Math.round(hour*100)/100};},
    restore(saved){
      if(!saved||typeof saved!=='object')return false;
      const d=Number(saved.day),h=Number(saved.hour);
      if(!Number.isFinite(h)||h<0||h>=24||!Number.isInteger(d)||d<0||d>36500)return false;
      day=d;hour=h;return true;
    },
  };
}
export const gameClock=createGameClock();
