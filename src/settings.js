// Game settings (spec 0019): switches the player turns on and off, and levels (spec 0120), in the Config panel, kept apart
// from the save (progress, memories) under their own key. Each flag has a default, a label and a
// note; unknown or missing values fall back to the default.
import {DEFAULT_LANGUAGE,LANGUAGES} from './memory-texts.js';

export const SETTINGS_KEY='toronto-live-settings-v1';
export const FLAGS={
  metroAllStations:{default:true,label:'Subway to every station',
    note:'On: the subway goes to any built station, even one you have not walked to. Off: only to stations already discovered on foot.'},
  sounds:{default:true,label:'Sounds',note:'On: footsteps, kitchen, coffee and doorbell at home. Off: silence.'},
};
// Settings that are an amount from 0 to 1, shown as sliders.
export const LEVELS={
  soundVolume:{default:.7,label:'Volume'},
};
// Settings that are one of a list. Not in Config: each is chosen where it matters.
export const CHOICES={
  memoryLanguage:{default:DEFAULT_LANGUAGE,options:Object.keys(LANGUAGES)}, // spec 0123: chosen on a memory
};
const ALL={...FLAGS,...LEVELS,...CHOICES};
const valid=(key,value)=>key in CHOICES?CHOICES[key].options.includes(value):key in LEVELS?Number.isFinite(value)&&value>=0&&value<=1:typeof value==='boolean';

export function createSettings(storage=globalThis.localStorage){
  let saved={};
  try{const parsed=JSON.parse(storage?.getItem(SETTINGS_KEY)||'null');if(parsed&&typeof parsed==='object')saved=parsed;}catch{saved={};}
  const values=Object.fromEntries(Object.entries(ALL).map(([key,item])=>[key,valid(key,saved[key])?saved[key]:item.default]));
  return {
    get:key=>values[key],
    set(key,value){
      if(!(key in ALL)||!valid(key,value))return false;
      values[key]=value;
      try{storage?.setItem(SETTINGS_KEY,JSON.stringify(values));}catch{/* private mode: kept for this visit */}
      return true;
    },
    all:()=>({...values}),
  };
}
