// Spec 0160: the on-screen HUD. The pure helpers (heading, compass and clock text) have no DOM so tests can run them.
const TAU=Math.PI*2;
export const COMPASS_POINTS=[['N',0],['NE',45],['E',90],['SE',135],['S',180],['SW',225],['W',270],['NW',315]];
export const COMPASS_SPAN=200; // degrees visible across the strip

// The camera yaw is 0 when looking north and grows towards the west (see main.js), so the bearing is its opposite.
export const headingDegrees=yaw=>((-yaw*180/Math.PI)%360+360)%360;
export const nearestPoint=heading=>COMPASS_POINTS.reduce((best,point)=>{
  const gap=Math.abs(angleGap(point[1],heading));return gap<best.gap?{label:point[0],gap}:best;
},{label:'N',gap:360}).label;
// Signed gap in degrees from the heading to a point, in [-180, 180).
export function angleGap(point,heading){return ((point-heading+540)%360)-180;}
// Where each point sits on the strip: 0 is the left edge, 1 the right edge; null when out of view.
export function compassSlots(heading){
  return COMPASS_POINTS.map(([label,degrees])=>{
    const gap=angleGap(degrees,heading),x=.5+gap/COMPASS_SPAN;
    return {label,x:Math.abs(gap)<=COMPASS_SPAN/2?x:null};
  });
}
export const PERIOD_ICONS={Morning:'sun',Afternoon:'sun',Evening:'sunset',Night:'moon'};
export const pad2=n=>String(n).padStart(2,'0');
export function clockText({hours,minutes,period,date}){
  const day=date.toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'}).replace(/\./g,'');
  return {period,time:`${pad2(hours)}:${pad2(minutes)}`,date:day,icon:PERIOD_ICONS[period]??'sun'};
}
export const formatMetres=n=>`${Math.round(n).toLocaleString('en-CA')} m`;

const SVG='http://www.w3.org/2000/svg';
const ICONS={
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  sunset:'<path d="M6.5 16.5a5.5 5.5 0 0 1 11 0M2.5 16.5h19M5 20h14M12 4.5v3.2M4.8 8.3l2 2M19.2 8.3l-2 2"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
};
export function setClockIcon(svg,name){svg.innerHTML=ICONS[name]??ICONS.sun;svg.dataset.icon=name;}

// Binds the HUD pieces that change while playing. Every update is a no-op when the text did not change.
export function createHud(doc=document){
  const $=id=>doc.getElementById(id);
  const clock={icon:$('clock-icon'),period:$('clock-period'),time:$('clock-time'),date:$('clock-date'),pill:$('clock-pill'),shown:''};
  const compass=$('compass'),slots=[...compass.querySelectorAll('[data-point]')];
  let headingShown=-1,pointShown='';
  const notes=[];let unread=0;const bell=$('btn-notifications'),dot=$('notification-dot');
  return {
    setClock(reading){
      const t=clockText(reading),key=`${t.period}|${t.time}|${t.date}`;
      if(key===clock.shown)return;clock.shown=key;
      clock.period.textContent=t.period;clock.time.textContent=t.time;clock.date.textContent=t.date;
      if(clock.icon.dataset.icon!==t.icon)setClockIcon(clock.icon,t.icon);
      clock.pill.dataset.period=t.period.toLowerCase();
      clock.pill.setAttribute('aria-label',`${t.period}, ${t.time}, ${t.date}`);
    },
    setHeading(yaw){
      const heading=Math.round(headingDegrees(yaw));
      if(heading===headingShown)return;headingShown=heading;
      for(const [i,slot] of compassSlots(heading).entries()){
        const el=slots[i];
        if(slot.x===null){el.style.visibility='hidden';continue;}
        el.style.visibility='visible';el.style.left=`${(slot.x*100).toFixed(2)}%`;
      }
      const point=nearestPoint(heading);
      if(point!==pointShown){
        pointShown=point;for(const el of slots)el.classList.toggle('current',el.dataset.point===point);
        compass.setAttribute('aria-label',`Facing ${point}`);
      }
    },
    notify(message){
      if(!message)return;notes.unshift({message,at:new Date()});notes.length=Math.min(notes.length,20);
      unread++;dot.hidden=false;
    },
    notifications(){return notes;},
    markRead(){unread=0;dot.hidden=true;bell.setAttribute('aria-label','Notifications');},
  };
}
