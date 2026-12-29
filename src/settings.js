// Game settings (spec 0019): switches the player turns on and off, and levels (spec 0120), in the Config panel, kept apart
// from the save (progress, memories) under their own key. Each flag has a default, a label and a
// note; unknown or missing values fall back to the default.
import {DEFAULT_LANGUAGE,LANGUAGES} from './memory-texts.js';

export const SETTINGS_KEY='toronto-live-settings-v1';
export const FLAGS={
  sounds:{default:true,label:'Sounds',note:'On: footsteps, birds outside, and the kitchen, coffee and doorbell at home. Off: none of these.'},
  music:{default:true,label:'Music',note:'On: quiet music while you explore, once its volume is above zero. Off: only the sounds.'}, // spec 0121
  snow:{default:false,adminOnly:true,label:'Snow',note:'On: snow falls and covers the city. Off: the city as it is without the snow theme. Takes effect right away, no reload needed.'}, // spec 0172
  admin:{default:false,label:'Admin mode',note:'On: travel from the map, manage memories, and use test controls for money, time, snow and speed. Only listed once the admin code has been typed.',hidden:true}, // spec 0224: shown in Config only after the code
};
// Spec 0238: unlocking the switch does not grant admin access until it is on.
export const adminEnabled=settings=>Boolean(settings.get('adminUnlocked')&&settings.get('admin'));
export const canEditSetting=(settings,key)=>key==='admin'?Boolean(settings.get('adminUnlocked')):!FLAGS[key]?.adminOnly||adminEnabled(settings);
export const visibleFlags=settings=>Object.entries(FLAGS).filter(([key,flag])=>(!flag.hidden||settings.get('adminUnlocked'))&&(!flag.adminOnly||adminEnabled(settings)));

// Settings that are an amount from 0 to 1, shown as sliders.
export const LEVELS={
  soundVolume:{default:.55,was:.7,label:'Sound volume',flag:'sounds'}, // `flag`: the switch that turns it off; `was`: its default in version 1
  musicVolume:{default:.4,was:.5,label:'Music volume',flag:'music'},
};
// Settings that are one of a list. Most are not in Config: each is chosen where it matters (`config: true` puts it in Config).
export const CHOICES={
  musicTrack:{default:'rotate',options:['rotate','piano','pads','bells'],label:'Calm music',config:true}, // spec 0197, 0217 ('rotate' changes loop every 5 minutes): which calm loop plays (shown in Config; names in MUSIC_TRACKS)
  memoryLanguage:{default:DEFAULT_LANGUAGE,options:Object.keys(LANGUAGES)}, // spec 0123: chosen on a memory
};
// Saved like the others but never listed in Config: the typed admin code sets it (spec 0224).
export const HIDDEN={adminUnlocked:{default:false}};
const ALL={...FLAGS,...LEVELS,...CHOICES,...HIDDEN};
const valid=(key,value)=>key in CHOICES?CHOICES[key].options.includes(value):key in LEVELS?Number.isFinite(value)&&value>=0&&value<=1:typeof value==='boolean';

// Version 1 saved every value on any change, defaults included, so an old default there was not a choice: it takes the new one.
// Version 2 (spec 0121) saves only what the player set.
const VERSION=2;
export function createSettings(storage=globalThis.localStorage){
  let saved={};
  try{const parsed=JSON.parse(storage?.getItem(SETTINGS_KEY)||'null');if(parsed&&typeof parsed==='object')saved=parsed;}catch{saved={};}
  const chosen=Object.fromEntries(Object.entries(ALL).filter(([key,item])=>valid(key,saved[key])&&(saved.version>=VERSION||saved[key]!==(item.was??item.default))).map(([key])=>[key,saved[key]]));
  const values={...Object.fromEntries(Object.entries(ALL).map(([key,item])=>[key,item.default])),...chosen};
  return {
    get:key=>values[key],
    set(key,value){
      if(!(key in ALL)||!valid(key,value)||!canEditSetting({get:key=>values[key]},key))return false;
      values[key]=chosen[key]=value;
      try{storage?.setItem(SETTINGS_KEY,JSON.stringify({version:VERSION,...chosen}));}catch{/* private mode: kept for this visit */}
      return true;
    },
    all:()=>({...values}),
  };
}
